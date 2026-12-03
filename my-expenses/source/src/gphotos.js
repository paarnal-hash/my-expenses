// Pick up to 3 receipt photos from Google Photos (Google Photos Picker API).
// The person chooses the photos in Google's own window; Spendo only ever sees the ones they pick.
const CLIENT_ID = "62437049251-361o9i82hp2upptmj826q9mhtt9li8ac.apps.googleusercontent.com";
const SCOPE = "https://www.googleapis.com/auth/photospicker.mediaitems.readonly";
const API = "https://photospicker.googleapis.com/v1";
let token = null, exp = 0, gisP = null;

function loadGis() {
  return gisP ||= new Promise((ok, no) => {
    if (window.google?.accounts?.oauth2) return ok();
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => ok(); s.onerror = () => { gisP = null; no(new Error("offline")) }; document.head.append(s);
  });
}
export const photosReady = () => token && Date.now() < exp - 60000;
export function preloadPhotos() { loadGis().catch(() => {}) }

// Step 1 (from a tap): Google sign-in / permission for picking photos.
export async function photosSignIn() {
  await loadGis();
  return new Promise((ok, no) => {
    google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPE, include_granted_scopes: true,
      callback: r => { if (r.error || !r.access_token) return no(new Error(r.error || "denied")); token = r.access_token; exp = Date.now() + (+r.expires_in || 3600) * 1000; ok() },
      error_callback: e => no(new Error(e?.type || "popup"))
    }).requestAccessToken({ prompt: "" });
  });
}

const api = async (url, opt = {}) => { const r = await fetch(url, { ...opt, headers: { Authorization: "Bearer " + token, ...(opt.headers || {}) } }); if (r.status === 401) { token = null; throw new Error("expired") } if (!r.ok) throw new Error("photos " + r.status); return r };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Step 2 (from a tap, with a token): opens Google Photos, waits for the choice, returns the photos as Blobs.
export async function pickFromPhotos(onStatus, max = 3) {
  const win = window.open("about:blank", "gphotos", "popup,width=1000,height=760");  // opened during the tap so it isn't blocked
  try {
    const s = await (await api(`${API}/sessions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pickingConfig: { maxItemCount: String(max) } }) })).json();
    const url = s.pickerUri + (/Android|iPhone|iPad/i.test(navigator.userAgent) ? "/autoclose" : "");
    if (win && !win.closed) win.location.href = url; else if (!window.open(url, "gphotos")) location.assign(url);
    onStatus?.("Choose up to " + max + " photos in Google Photos, then tap Done there.");
    const end = Date.now() + 15 * 60 * 1000; let sess = s, wait = 2000;
    while (Date.now() < end) {
      await sleep(wait);
      sess = await (await api(`${API}/sessions/${s.id}`)).json();
      if (sess.mediaItemsSet) break;
      if (sess.pollingConfig?.pollInterval) wait = Math.max(1000, parseFloat(sess.pollingConfig.pollInterval) * 1000);
    }
    if (!sess.mediaItemsSet) throw new Error("timeout");
    try { if (win && !win.closed) win.close() } catch {}
    onStatus?.("Bringing in your photos…");
    const list = await (await api(`${API}/mediaItems?sessionId=${encodeURIComponent(s.id)}&pageSize=${max}`)).json();
    const out = [];
    for (const m of (list.mediaItems || []).slice(0, max)) {
      if (m.type && m.type !== "PHOTO") continue;
      const r = await api(`${m.mediaFile.baseUrl}=w2400-h2400`);
      out.push(await r.blob());
    }
    api(`${API}/sessions/${s.id}`, { method: "DELETE" }).catch(() => {});
    return out;
  } catch (e) { try { if (win && !win.closed) win.close() } catch {} throw e }
}
