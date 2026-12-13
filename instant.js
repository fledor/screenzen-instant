// Asks the ScreenZen app about a URL before the page loads, instead of after.
// ScreenZen's own background.js still runs next to this and handles the rest.

const SZ_URL = "ws://localhost:53412/websocket";
const SZ_TIMEOUT_MS = 400; // ScreenZen normally answers in 1-5 ms
const BLOCK_PAGE = browser.runtime.getURL("block.html");
const OWN_ORIGIN = browser.runtime.getURL("");

let szSocket = null;
const pending = []; // { url, host, resolve, timer }

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
}

function settle(entry, value) {
  clearTimeout(entry.timer);
  const i = pending.indexOf(entry);
  if (i >= 0) pending.splice(i, 1);
  entry.resolve(value);
}

function onSzMessage(event) {
  let resp;
  try { resp = JSON.parse(event.data); } catch (e) { return; }
  if (resp.shouldRefreshConfig) return; // unsolicited push, not an answer
  // Allowed answers include the url, blocked ones the matched pattern.
  // If neither matches, take the oldest open question.
  let entry = null;
  if (resp.url) entry = pending.find((p) => p.url === resp.url);
  if (!entry && resp.patternURL) {
    const pat = String(resp.patternURL).replace(/^www\./, "");
    entry = pending.find((p) => p.host === pat || p.host.endsWith("." + pat) || p.url.includes(pat));
  }
  if (!entry) entry = pending[0];
  if (entry) settle(entry, resp);
}

function failAll() {
  while (pending.length) settle(pending[0], null);
  szSocket = null;
}

function getSocket() {
  if (szSocket && (szSocket.readyState === WebSocket.OPEN || szSocket.readyState === WebSocket.CONNECTING)) {
    return szSocket;
  }
  try {
    szSocket = new WebSocket(SZ_URL);
    szSocket.addEventListener("message", onSzMessage);
    szSocket.addEventListener("close", failAll);
    szSocket.addEventListener("error", failAll);
  } catch (e) {
    szSocket = null;
  }
  return szSocket;
}

// Returns ScreenZen's answer, or null if the app isn't reachable.
function askScreenZen(url) {
  return new Promise((resolve) => {
    const sock = getSocket();
    if (!sock) return resolve(null);
    const entry = { url, host: hostOf(url), resolve, timer: null };
    entry.timer = setTimeout(() => settle(entry, null), SZ_TIMEOUT_MS);
    pending.push(entry);
    const send = () => {
      try { sock.send(JSON.stringify({ type: "getConfig", url })); } catch (e) { settle(entry, null); }
    };
    if (sock.readyState === WebSocket.OPEN) send();
    else sock.addEventListener("open", send, { once: true });
  });
}

const isBlocked = (resp) => !!resp && resp.activePause !== undefined;
const blockUrlFor = (url) => BLOCK_PAGE + "?targetURL=" + encodeURIComponent(url);
const checkable = (url) => /^https?:\/\//.test(url || "");

// Page loads: wait for ScreenZen's answer before the request goes out.
browser.webRequest.onBeforeRequest.addListener(
  async (details) => {
    if (details.type !== "main_frame" || !checkable(details.url)) return {};
    // The block page only navigates after ScreenZen confirmed the unlock.
    if ((details.originUrl || "").startsWith(OWN_ORIGIN)) return {};
    const resp = await askScreenZen(details.url);
    if (isBlocked(resp)) return { redirectUrl: blockUrlFor(details.url) };
    return {}; // allowed, or ScreenZen not running: open normally
  },
  { urls: ["http://*/*", "https://*/*"], types: ["main_frame"] },
  ["blocking"]
);

// Sites like YouTube change the URL without reloading the page.
browser.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (!changeInfo.url || !checkable(changeInfo.url)) return;
  const resp = await askScreenZen(changeInfo.url);
  if (isBlocked(resp)) {
    try {
      const tab = await browser.tabs.get(tabId);
      if (tab.url === changeInfo.url) await browser.tabs.update(tabId, { url: blockUrlFor(changeInfo.url) });
    } catch (e) { /* tab closed */ }
  }
});

getSocket(); // connect early so the first check is fast
