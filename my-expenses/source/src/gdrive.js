// Google Drive sync: one shared file (spendosaurus-data.json) in the family's "Spendosaurus App" folder.
// Every device downloads it, merges it with its own data (newest edit wins, same rules as file sharing),
// and uploads the merged result. Data on the device stays the working copy, so the app still works offline.
const CLIENT_ID = "62437049251-361o9i82hp2upptmj826q9mhtt9li8ac.apps.googleusercontent.com";
const FOLDER = "1uskPn-wxPciIH2XkMmrFRlPNOY8uW7uF";      // Mancheguitos Apps › Spendosaurus App
const FILE = "spendosaurus-data.json";
const ACCOUNT = "paarnal@gmail.com";
const S_FILE = "https://www.googleapis.com/auth/drive.file";
const S_DRIVE = "https://www.googleapis.com/auth/drive";
const API = "https://www.googleapis.com/drive/v3", UP = "https://www.googleapis.com/upload/drive/v3";

let H = null, token = null, tokenExp = 0, scope = S_FILE, client = null, gisP = null;
let busy = false, again = false, dirty = false, timer = 0, st = { on: false, last: "", err: "", fileId: "", scope: S_FILE };
const now = () => Date.now();
const save = () => H.setMeta("gsync", st);
const status = (s, extra = {}) => H.onStatus({ state: s, last: st.last, on: st.on, err: st.err, ...extra });

function loadGis() {
  return gisP ||= new Promise((ok, no) => {
    if (window.google?.accounts?.oauth2) return ok();
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => ok(); s.onerror = () => { gisP = null; no(new Error("offline")) }; document.head.append(s);
  });
}
const tokenOk = () => token && now() < tokenExp - 60000;

// Must be called from a tap (Google opens a small sign-in window).
async function getToken(sc = scope, prompt = "") {
  await loadGis();
  return new Promise((ok, no) => {
    client = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: sc, hint: ACCOUNT, include_granted_scopes: true,
      callback: r => { if (r.error || !r.access_token) return no(new Error(r.error || "denied")); token = r.access_token; tokenExp = now() + (+r.expires_in || 3600) * 1000; ok() },
      error_callback: e => no(new Error(e?.type === "popup_closed" ? "closed" : e?.type || "popup"))
    });
    client.requestAccessToken({ prompt });
  });
}

async function api(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: "Bearer " + token, ...(opt.headers || {}) } });
  if (r.status === 401) { token = null; throw Object.assign(new Error("expired"), { code: 401 }) }
  if (!r.ok) throw Object.assign(new Error("drive " + r.status), { code: r.status });
  return r;
}
async function findFile() {
  const q = encodeURIComponent(`'${FOLDER}' in parents and name='${FILE}' and trashed=false`);
  const r = await (await api(`${API}/files?q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc&pageSize=5`)).json();
  return r.files?.[0] || null;
}
const meta = async id => (await api(`${API}/files/${id}?fields=id,modifiedTime,trashed`)).json();

async function runSync() {
  // 1. latest copy from Drive (if there is one) → merge into this device
  let f = null;
  if (st.fileId) { try { f = await meta(st.fileId); if (f.trashed) f = null } catch (e) { if (e.code !== 404) throw e } }
  if (!f) f = await findFile();
  let remoteTime = "";
  if (f) {
    const p = await (await api(`${API}/files/${f.id}?alt=media`)).json();
    if (p && p.app === "misgastos" && Array.isArray(p.items)) await H.merge(p);
    remoteTime = f.modifiedTime; st.fileId = f.id;
  }
  // 2. upload the merged result (unless Drive changed meanwhile — then start over)
  dirty = false;
  const body = JSON.stringify(await H.build());
  if (f) {
    const m = await meta(f.id); if (m.modifiedTime !== remoteTime) { again = true; return }
    await api(`${UP}/files/${f.id}?uploadType=media&fields=id,modifiedTime`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body });
  } else {
    const b = "spendo" + Math.random().toString(36).slice(2);
    const mp = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: FILE, parents: [FOLDER], mimeType: "application/json" })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
    const r = await (await api(`${UP}/files?uploadType=multipart&fields=id,modifiedTime`, { method: "POST", headers: { "Content-Type": "multipart/related; boundary=" + b }, body: mp })).json();
    st.fileId = r.id;
  }
  st.last = new Date().toISOString(); st.err = "";
}

// Sync now. fromTap = true when the person tapped something (allowed to open Google's sign-in window).
export async function syncNow(fromTap = false) {
  if (!H || !st.on) return;
  if (busy) { again = true; return }
  if (!navigator.onLine) { status("offline"); return }
  if (!tokenOk()) { if (!fromTap) { status("needtap"); return } try { await getToken(st.scope || S_FILE) } catch (e) { status(e.message === "closed" ? "needtap" : "error", { msg: "Couldn't sign in to Google." }); return } }
  busy = true; status("syncing");
  try {
    let n = 0; do { again = false; await runSync() } while (again && ++n < 3);
    await save(); status("ok");
  } catch (e) {
    if (e.code === 404 && st.scope !== S_DRIVE && fromTap) {
      // The narrow permission can't see the family folder: ask once for Drive access, then retry.
      busy = false; st.scope = S_DRIVE; await save();
      try { await getToken(S_DRIVE, "consent"); return syncNow(true) } catch { status("error", { msg: "Spendo needs permission to use your Drive folder." }); return }
    }
    if (e.code === 401) status("needtap");
    else { st.err = e.message; await save(); status("error", { msg: e.code === 404 ? "The Spendosaurus App folder wasn't found in Google Drive." : "Sync didn't finish. It will try again." }) }
  } finally { busy = false }
  if (dirty) schedule();
}

// Something changed on this device: upload soon.
export function changed() { if (!st.on) return; dirty = true; if (!busy) schedule() }
function schedule() { clearTimeout(timer); timer = setTimeout(() => syncNow(false), 2500) }

export async function connect() { st.on = true; st.err = ""; await save(); return syncNow(true) }
export async function disconnect() {
  st.on = false; await save();
  try { if (token) google.accounts.oauth2.revoke(token, () => {}) } catch {}
  token = null; status("off");
}

export async function initSync(hooks) {
  H = hooks; st = { ...st, ...((await H.getMeta("gsync")) || {}) };
  addEventListener("online", () => syncNow(false));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncNow(false) });
  setInterval(() => { if (document.visibilityState === "visible") syncNow(false) }, 3 * 60 * 1000);
  if (!st.on) { status("off"); return }
  loadGis().catch(() => {});
  status("needtap");
}
export const syncState = () => ({ ...st, tokenOk: tokenOk() });
