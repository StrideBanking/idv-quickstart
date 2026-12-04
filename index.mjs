import { randomUUID } from "node:crypto";

const baseUrl = (process.env.STRIDEBANKING_BASE_URL ?? "http://localhost:5080").replace(/\/+$/, "");

async function api(path, options = {}, token = undefined) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-fapi-interaction-id": randomUUID(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

const { accessToken } = await api("/v1/oauth/token", {
  method: "POST",
  body: JSON.stringify({
    clientId: process.env.STRIDEBANKING_CLIENT_ID ?? "ob_sbx_demo",
    clientSecret: process.env.STRIDEBANKING_CLIENT_SECRET ?? "sbx_secret_01",
    grantType: "client_credentials",
  }),
});

const idv = await api("/v1/identity/verifications", {
  method: "POST",
  body: JSON.stringify({
    fullName: "Ahmed Mohamed Hassan",
    nationalId: "29501011234567",
    dateOfBirth: "1995-01-01",
    email: "ahmed@fintech.eg",
    phoneNumber: "+201001234567",
  }),
}, accessToken);

const ocr = await api("/v1/identity/ocr-extract", {
  method: "POST",
  body: JSON.stringify({
    sessionId: idv.sessionId || idv.id,
    documentType: "EGY_NATIONAL_ID",
    frontImageBase64: "U0FOREJPWF9FR1lfSURfRlJPTlQ=",
  }),
}, accessToken).catch((e) => ({ skipped: true, reason: e.message }));

const monitorCases = await api("/v1/identity/monitor-cases", {}, accessToken);
console.log(JSON.stringify({ idv, ocr, monitorCasesCount: Array.isArray(monitorCases) ? monitorCases.length : 0 }, null, 2));
