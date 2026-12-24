// The reserved filename subscribes this function to Netlify's signed form events.
import enquiries from "../../free/enquiries.mjs";

export async function handler(event) {
  const body = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;
  const { payload } = JSON.parse(body);
  if (!payload?.data || (payload.form_name && payload.form_name !== "project"))
    return { statusCode: 204, body: "" };
  await enquiries.formSubmitted({ data: payload.data });
  return { statusCode: 200, body: "OK" };
}
