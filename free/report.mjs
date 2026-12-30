// Run from a private temporary directory. Never commit generated files.
import { generateKeyPairSync, sign, randomBytes } from "node:crypto";
import { writeFileSync, readFileSync, unlinkSync } from "node:fs";
const [, , cmd, feed] = process.argv;
if (!["jobs", "clients"].includes(feed))
  throw Error("Expected clients or jobs");
const key = feed + ".private";
if (cmd === "key") {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  writeFileSync(key, privateKey.export({ format: "pem", type: "pkcs8" }), {
    flag: "wx",
    mode: 0o600,
  });
  process.stdout.write(publicKey.export({ format: "pem", type: "spki" }));
} else if (cmd === "send") {
  const { rows } = JSON.parse(readFileSync(feed + ".json", "utf8"));
  const raw = JSON.stringify({
    action: "sync",
    feed,
    nonce: randomBytes(32).toString("hex"),
    time: Date.now(),
    rows,
  });
  const signature = sign(null, Buffer.from(raw), readFileSync(key)).toString(
    "base64url",
  );
  writeFileSync(feed + ".body", raw, { mode: 0o600 });
  writeFileSync(feed + ".header", "X-MK-Signature: " + signature, {
    mode: 0o600,
  });
  const { execFileSync } = await import("node:child_process");
  try {
    const result = JSON.parse(
      execFileSync(
        "curl",
        [
          "--max-time",
          "30",
          "-sS",
          "-H",
          "Content-Type: application/json",
          "-H",
          "@" + feed + ".header",
          "--data-binary",
          "@" + feed + ".body",
          "https://mk-digital-labs.netlify.app/.netlify/functions/office",
        ],
        { encoding: "utf8" },
      ),
    );
    if (!result.ok || result.count !== rows.length)
      throw Error(result.error || "Import failed");
    console.log({ accepted: result.count, stored: result.stored });
    unlinkSync(key);
  } finally {
    unlinkSync(feed + ".body");
    unlinkSync(feed + ".header");
  }
} else throw Error("Expected key or send");
