import http from "node:http";

const WEBHOOK_PORT = Number(process.env.WEBHOOK_PORT || 8003);
const SERVER_PORT = Number(process.env.SERVER_PORT || 8002);

http
  .createServer(async (req, res) => {
    if (req.method === "POST" && req.url === "/server/receive_webhook") {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString("utf8");

      fetch(`http://127.0.0.1:${SERVER_PORT}/api/internal/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: raw || "{}",
      }).catch(() => {});

      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ received: true }));
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
  })
  .listen(WEBHOOK_PORT, () => {
    console.log(`IDV Webhook Receiver listening on http://localhost:${WEBHOOK_PORT}/server/receive_webhook`);
  });
