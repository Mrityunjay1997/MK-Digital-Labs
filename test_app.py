import os, uuid, unittest
from unittest.mock import patch, MagicMock
from concurrent.futures import ThreadPoolExecutor
import psycopg, httpx
from fastapi.testclient import TestClient
import main


class Studio(unittest.TestCase):
    def test_full_flow(self):
        url = os.environ["TEST_DATABASE_URL"]
        schema = "test_" + uuid.uuid4().hex
        with psycopg.connect(url, autocommit=True) as conn:
            conn.execute("create schema " + schema)
            try:
                with patch.dict(
                    os.environ,
                    {
                        "DATABASE_URL": url,
                        "PGOPTIONS": "-c search_path=" + schema,
                        "ADMIN_TOKEN": "X" * 40,
                        "PUBLIC_URL": "https://studio.example",
                        "LP_PASSWORD": "",
                        "SMTP_PASSWORD": "",
                        "OPENAI_API_KEY": "",
                    },
                    clear=True,
                ), TestClient(main.app) as c:
                    self.assertEqual(c.get("/healthz").status_code, 200)
                    self.assertIn("https://studio.example/", c.get("/sitemap.xml").text)
                    self.assertIn("application/ld+json", c.get("/").text)
                    self.assertNotEqual(c.get("/api/admin").status_code, 200)
                    headers = {"Authorization": "Bearer " + "X" * 40}
                    self.assertEqual(
                        c.get(
                            "/api/admin", headers={"Authorization": "Bearer wrong"}
                        ).status_code,
                        401,
                    )
                    slot = c.get("/api/slots").json()[0]
                    payload = dict(
                        name="Alex",
                        service="Online store",
                        email="alex@example.com",
                        notes="A small store",
                        slot=slot,
                    )
                    self.assertEqual(
                        c.post(
                            "/api/leads", json={**payload, "email": "bad"}
                        ).status_code,
                        422,
                    )
                    with ThreadPoolExecutor(2) as pool:
                        results = list(
                            pool.map(
                                lambda _: c.post(
                                    "/api/leads", json=payload
                                ).status_code,
                                range(2),
                            )
                        )
                    self.assertEqual(sorted(results), [201, 409])
                    self.assertNotIn(slot, c.get("/api/slots").json())
                    row = c.get("/api/admin", headers=headers).json()["leads"][0]
                    self.assertEqual(
                        c.patch(
                            "/api/admin/" + str(row["id"]),
                            headers=headers,
                            json=dict(stage="Won", memo="signed", cancel=True),
                        ).status_code,
                        200,
                    )
                    self.assertEqual(
                        c.get("/api/admin", headers=headers).json()["leads"][0][
                            "stage"
                        ],
                        "Won",
                    )
                    self.assertIn(slot, c.get("/api/slots").json())
                    self.assertIn(
                        "$1,500",
                        c.post("/api/chat", json={"question": "store"}).json()[
                            "answer"
                        ],
                    )
                    with patch.dict(os.environ, OPENAI_API_KEY="test"), patch(
                        "main.httpx.post"
                    ) as api:
                        api.return_value.raise_for_status.return_value.json.return_value = {
                            "output": [
                                {
                                    "content": [
                                        {"type": "output_text", "text": "Welcome"}
                                    ]
                                }
                            ]
                        }
                        self.assertEqual(
                            c.post("/api/chat", json={"question": "hello"}).json()[
                                "answer"
                            ],
                            "Welcome",
                        )
                    with patch.dict(
                        os.environ,
                        SMTP_FROM="owner@example.com",
                        NOTIFY_TO="test@example.com",
                        LP_EMAIL="owner@example.com",
                        LP_URL="https://crm.example",
                        LP_PASSWORD="test",
                        LP_SPACE="demo",
                    ), patch("main.smtplib.SMTP") as smtp, patch(
                        "main.httpx.Client"
                    ) as client:
                        row["created"] = main.datetime.now(main.utc)
                        row["slot"] = None
                        main.deliver(dict(row, kind="email"))
                        smtp.return_value.__enter__.return_value.send_message.assert_called_once()
                        post = client.return_value.__enter__.return_value.post
                        post.return_value.raise_for_status.return_value.json.return_value = {
                            "id": 123
                        }
                        self.assertEqual(main.deliver(dict(row, kind="pilot")), "123")
                        self.assertEqual(
                            post.call_args_list[1].kwargs["json"]["property"],
                            "Online store",
                        )
            finally:
                conn.execute("drop schema " + schema + " cascade")
