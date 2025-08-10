const endpoint = "http://localhost:4000/api/usage/summary/weekly";

function renderSummary(data) {
  const list = document.getElementById("list");
  const summary = document.getElementById("summary");
  list.innerHTML = "";
  if (!data || !data.byDomain || data.byDomain.length === 0) {
    summary.textContent = "No data for last 7 days.";
    return;
  }
  const totalMs = data.totalMs || data.byDomain.reduce((s,a)=>s+(a.totalMs||0),0);
  summary.textContent = `Total time last 7 days: ${Math.round(totalMs/60000)} min`;
  data.byDomain.forEach(item => {
    const row = document.createElement("div");
    const mins = Math.round((item.totalMs || 0) / 60000);
    row.textContent = `${item._id || "(unknown)"} — ${mins} min`;
    list.appendChild(row);
  });
}

document.getElementById("refresh").addEventListener("click", () => {
  chrome.storage.local.get(["clientUserId", "authToken"], async (res) => {
    let url = endpoint;
    if (!res.authToken) {
      // use clientUserId as query param for dev
      url += `?userId=${encodeURIComponent(res.clientUserId)}`;
    }
    try {
      const headers = {};
      if (res.authToken) headers["Authorization"] = `Bearer ${res.authToken}`;
      const r = await fetch(url, { headers });
      const json = await r.json();
      renderSummary(json);
    } catch (err) {
      document.getElementById("summary").textContent = "Error fetching summary";
      console.error(err);
    }
  });
});
