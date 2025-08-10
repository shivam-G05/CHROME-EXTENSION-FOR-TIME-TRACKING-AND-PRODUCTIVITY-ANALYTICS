// MV3 service worker
const SEND_ENDPOINT = "http://localhost:4000/api/usage/batch";
const BATCH_UPLOAD_INTERVAL_MIN = 1;

let current = { tabId: null, windowId: null, url: null, domain: null, startTs: null };
let eventsBatch = [];

function getDomainFromUrl(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch (e) {
    return null;
  }
}

function generateClientId() {
  // simple client id: timestamp + random
  return `client_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

function saveClientIdIfMissing() {
  chrome.storage.local.get(["clientUserId"], (res) => {
    if (!res.clientUserId) {
      const id = generateClientId();
      chrome.storage.local.set({ clientUserId: id });
      console.log("Generated clientUserId:", id);
    }
  });
}

async function setActiveTab(tab) {
  const now = Date.now();
  if (current.startTs && current.domain) {
    const duration = now - current.startTs;
    eventsBatch.push({
      domain: current.domain,
      url: current.url,
      start: current.startTs,
      end: now,
      durationMs: duration
    });
  }

  if (!tab || !tab.url || tab.url.startsWith("chrome://")) {
    current = { tabId: null, windowId: null, url: null, domain: null, startTs: null };
    return;
  }

  current = {
    tabId: tab.id,
    windowId: tab.windowId,
    url: tab.url,
    domain: getDomainFromUrl(tab.url),
    startTs: now
  };
}

async function refreshActiveTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const active = tabs && tabs[0];
    if (active && active.url) await setActiveTab(active);
    else await setActiveTab(null);
  } catch (err) {
    console.error("refreshActiveTab error", err);
  }
}

async function uploadBatch() {
  if (eventsBatch.length === 0) return;
  chrome.storage.local.get(["clientUserId", "authToken"], async (res) => {
    const payload = {
      userId: res.authToken ? null : (res.clientUserId || null),
      events: eventsBatch.splice(0, eventsBatch.length)
    };

    try {
      const headers = { "Content-Type": "application/json" };
      if (res.authToken) headers["Authorization"] = `Bearer ${res.authToken}`;

      const response = await fetch(SEND_ENDPOINT, {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        console.warn("Upload failed, requeueing. status:", response.status);
        // put back events
        eventsBatch = payload.events.concat(eventsBatch);
      } else {
        console.log("Uploaded batch:", payload.events.length);
      }
    } catch (err) {
      console.warn("Upload error, requeueing:", err);
      eventsBatch = payload.events.concat(eventsBatch);
    }
  });
}

chrome.runtime.onInstalled.addListener(() => {
  saveClientIdIfMissing();
  chrome.alarms.create("uploadBatch", { periodInMinutes: BATCH_UPLOAD_INTERVAL_MIN });
  refreshActiveTab();
});

chrome.tabs.onActivated.addListener(async (info) => {
  try {
    const tab = await chrome.tabs.get(info.tabId);
    await setActiveTab(tab);
  } catch (e) {
    refreshActiveTab();
  }
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    setActiveTab(null);
  } else {
    refreshActiveTab();
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && changeInfo.url) setActiveTab(tab);
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "uploadBatch") {
    const now = Date.now();
    if (current.startTs && current.domain) {
      const duration = now - current.startTs;
      eventsBatch.push({
        domain: current.domain,
        url: current.url,
        start: current.startTs,
        end: now,
        durationMs: duration
      });
      current.startTs = now;
    }
    uploadBatch();
  }
});

// content script can send idle/active messages
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "user-idle") {
    setActiveTab(null);
  } else if (msg.type === "user-active") {
    refreshActiveTab();
  }
});
