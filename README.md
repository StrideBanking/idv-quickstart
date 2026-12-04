# StrideBanking — Identity Verification & Monitor Quickstart

Full-stack **IDV & Watchlist Monitor** reference application inspired by `plaid/idv-quickstart` and powered by StrideBanking (`/v1/identity/*`).

## Architecture
- **`public/`**: Interactive HTML/JS UI (`index.html`, `js/client.js`, `js/debuginfo.js`)
- **`server.js`**: Zero-dependency Node.js HTTP server (port `8002`)
- **`webhookServer.js`**: Dedicated Webhook Receiver (port `8003` at `/server/receive_webhook`)

## Key Capabilities
1. **Egyptian National ID Verification & TrustIndex**: `POST /v1/identity/verifications`
2. **Documentary OCR Step-Up**: `POST /v1/identity/ocr-extract`
3. **Shareable Link & Retry**: `POST /v1/identity/verifications/{id}/share-link` & `/retry`
4. **AML / PEP Watchlist Monitor**: `GET /v1/identity/monitor-cases`, `POST /v1/identity/monitor-cases/{id}/review`, `POST /v1/identity/monitor/rescan`

## Run
```bash
cd StrideBanking/idv-quickstart
cp .env.example .env
npm run server    # Terminal 1 (http://localhost:8002)
npm run webhook   # Terminal 2 (http://localhost:8003/server/receive_webhook)
```

### CLI Smoke Test (Optional)
```bash
npm start
```
