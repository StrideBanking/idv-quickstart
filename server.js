import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const PORT = Number(process.env.SERVER_PORT || 8002);
const BASE_URL = (process.env.STRIDEBANKING_BASE_URL || "http://localhost:5080").replace(/\/+$/, "");
const CLIENT_ID = process.env.STRIDEBANKING_CLIENT_ID || "ob_sbx_demo";
const CLIENT_SECRET = process.env.STRIDEBANKING_CLIENT_SECRET || "sbx_secret_01";
const TEMPLATE_ID = process.env.IDV_TEMPLATE_ID || "eg_national_id_kyc";

let oauthToken = null;
let currentSession = null;
const webhookEvents = [];

async function obRequest(apiPath, { method = "GET", body, token } = {}) {
  const res = await fetch(`${BASE_URL}${apiPath}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-fapi-interaction-id": randomUUID(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(json?.detail || json?.title || json?.message || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

async function ensureToken() {
  if (oauthToken) return oauthToken;
  const res = await obRequest("/v1/oauth/token", {
    method: "POST",
    body: { clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, grantType: "client_credentials" },
  });
  oauthToken = res.accessToken;
  return oauthToken;
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  res.end(JSON.stringify(payload));
}

async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function serveStatic(res, filePath) {
  if (!fs.existsSync(filePath)) return false;
  const ext = path.extname(filePath);
  const types = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
  res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
  res.end(fs.readFileSync(filePath));
  return true;
}

http
  .createServer(async (req, res) => {
    if (req.method === "OPTIONS") return sendJson(res, 204, {});
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const route = url.pathname;

    try {
      if (req.method === "GET" && !route.startsWith("/api/")) {
        const target = route === "/" ? "index.html" : route.replace(/^\/+/, "");
        if (serveStatic(res, path.join(PUBLIC_DIR, target))) return;
      }

      if (req.method === "POST" && route === "/api/idv/start") {
        const body = await readJson(req);
        const token = await ensureToken();
        const session = await obRequest("/v1/identity/verifications", {
          method: "POST",
          token,
          body: {
            templateId: TEMPLATE_ID,
            fullName: body.fullName || "Ahmed Mohamed Hassan",
            nationalId: body.nationalId || "29501011234567",
            dateOfBirth: body.dateOfBirth || "1995-01-01",
            email: body.email || "ahmed@fintech.eg",
            phoneNumber: body.phoneNumber || "+201001234567",
          },
        });
        currentSession = session;
        return sendJson(res, 200, session);
      }

      if (req.method === "GET" && route.startsWith("/api/idv/session/")) {
        const id = route.split("/")[4];
        const token = await ensureToken();
        const session = await obRequest(`/v1/identity/verifications/${id}`, { token });
        currentSession = session;
        return sendJson(res, 200, session);
      }

      if (req.method === "POST" && route === "/api/idv/share-link") {
        const { sessionId } = await readJson(req);
        const token = await ensureToken();
        return sendJson(
          res,
          200,
          await obRequest(`/v1/identity/verifications/${sessionId}/share-link`, { method: "POST", token, body: {} })
        );
      }

      if (req.method === "POST" && route === "/api/idv/retry") {
        const { sessionId } = await readJson(req);
        const token = await ensureToken();
        const retried = await obRequest(`/v1/identity/verifications/${sessionId}/retry`, { method: "POST", token, body: {} });
        currentSession = retried;
        return sendJson(res, 200, retried);
      }

      if (req.method === "POST" && route === "/api/idv/ocr-extract") {
        const { sessionId } = await readJson(req);
        const token = await ensureToken();
        return sendJson(
          res,
          200,
          await obRequest("/v1/identity/ocr-extract", {
            method: "POST",
            token,
            body: {
              sessionId,
              documentType: "EGY_NATIONAL_ID",
              frontImageBase64: "U0FOREJPWF9FR1lfSURfRlJPTlQ=",
            },
          })
        );
      }

      if (req.method === "GET" && route === "/api/monitor/cases") {
        const token = await ensureToken();
        const cases = await obRequest("/v1/identity/monitor-cases", { token });
        return sendJson(res, 200, { cases });
      }

      if (req.method === "POST" && route === "/api/monitor/review") {
        const { sessionId, decision = "NO_ACTION_REQUIRED" } = await readJson(req);
        const token = await ensureToken();
        return sendJson(
          res,
          200,
          await obRequest(`/v1/identity/monitor-cases/${sessionId}/review`, {
            method: "POST",
            token,
            body: { decision, note: "Reviewed via IDV Quickstart UI" },
          })
        );
      }

      if (req.method === "POST" && route === "/api/monitor/rescan") {
        const token = await ensureToken();
        return sendJson(res, 200, await obRequest("/v1/identity/monitor/rescan", { method: "POST", token, body: {} }));
      }

      if (req.method === "POST" && route === "/api/internal/webhook") {
        const body = await readJson(req);
        webhookEvents.unshift({ id: randomUUID(), receivedAt: new Date().toISOString(), payload: body });
        return sendJson(res, 200, { recorded: true });
      }

      if (req.method === "GET" && route === "/api/debug") {
        return sendJson(res, 200, { currentSession, webhookEvents: webhookEvents.slice(0, 15), baseUrl: BASE_URL });
      }

      sendJson(res, 404, { error: `Unknown route: ${route}` });
    } catch (err) {
      sendJson(res, err.status || 500, { error: err.message || "Server error" });
    }
  })
  .listen(PORT, () => {
    console.log(`StrideBanking IDV Quickstart server listening on http://localhost:${PORT}`);
    console.log(`Target StrideBanking API: ${BASE_URL}`);
  });
