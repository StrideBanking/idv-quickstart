async function refreshDebug() {
  try {
    const res = await fetch("/api/debug");
    const data = await res.json();
    document.getElementById("debug-output").textContent = JSON.stringify(data, null, 2);
  } catch (err) {
    document.getElementById("debug-output").textContent = String(err);
  }
}

refreshDebug();
