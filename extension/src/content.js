// lightweight activity detector — sends idle/active status to background
let idleTimeout = 1000 * 60 * 2; // 2 minutes
let lastActivity = Date.now();

function userActive() {
  lastActivity = Date.now();
  chrome.runtime.sendMessage({ type: "user-active" });
}

["mousemove", "keydown", "scroll", "click"].forEach(evt => {
  window.addEventListener(evt, userActive, { passive: true });
});

setInterval(() => {
  if (Date.now() - lastActivity > idleTimeout) {
    chrome.runtime.sendMessage({ type: "user-idle" });
  }
}, 30 * 1000);
