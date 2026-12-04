let activeSessionId = null;

function showIdvOutput(obj) {
  const pre = document.getElementById("idv-output");
  pre.style.display = "block";
  pre.textContent = JSON.stringify(obj, null, 2);
}

async function startIdv() {
  const res = await fetch("/api/idv/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: document.getElementById("fullName").value,
      nationalId: document.getElementById("nationalId").value,
      dateOfBirth: document.getElementById("dateOfBirth").value,
      email: document.getElementById("email").value,
      phoneNumber: document.getElementById("phoneNumber").value,
    }),
  });
  const data = await res.json();
  activeSessionId = data.sessionId || data.id || activeSessionId;
  showIdvOutput(data);
  await loadMonitorCases();
  await refreshDebug();
}

async function runOcr() {
  if (!activeSessionId) return alert("Start an IDV session first!");
  const res = await fetch("/api/idv/ocr-extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: activeSessionId }),
  });
  showIdvOutput(await res.json());
}

async function createShareLink() {
  if (!activeSessionId) return alert("Start an IDV session first!");
  const res = await fetch("/api/idv/share-link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: activeSessionId }),
  });
  showIdvOutput(await res.json());
}

async function retryIdv() {
  if (!activeSessionId) return alert("Start an IDV session first!");
  const res = await fetch("/api/idv/retry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: activeSessionId }),
  });
  const data = await res.json();
  activeSessionId = data.sessionId || data.id || activeSessionId;
  showIdvOutput(data);
}

async function loadMonitorCases() {
  const res = await fetch("/api/monitor/cases");
  const data = await res.json();
  const list = Array.isArray(data.cases) ? data.cases : data.cases?.cases || [];
  const tbody = document.getElementById("monitor-body");
  tbody.innerHTML = "";
  for (const c of list) {
    const sid = c.sessionId || c.id;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><code>${sid}</code></td>
      <td>${c.status || "OPEN"}</td>
      <td>${c.riskLevel || c.hitsCount || "—"}</td>
      <td><button class="sec" onclick="reviewCase('${sid}')">Mark No Action</button></td>
    `;
    tbody.appendChild(tr);
  }
}

async function reviewCase(sessionId) {
  await fetch("/api/monitor/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, decision: "NO_ACTION_REQUIRED" }),
  });
  await loadMonitorCases();
}

async function rescanMonitor() {
  showIdvOutput(await (await fetch("/api/monitor/rescan", { method: "POST" })).json());
  await loadMonitorCases();
}

loadMonitorCases();
