// Google Drive sync: one shared file (spendosaurus-data.json) in the family's "Spendosaurus App" folder.
// Every device downloads it, merges it with its own data (newest edit wins, same rules as file sharing),
// and uploads the merged result. Data on the device stays the working copy, so the app still works offline.
const CLIENT_ID = "62437049251-361o9i82hp2upptmj826q9mhtt9li8ac.apps.googleusercontent.com";
const FOLDER = "1uskPn-wxPciIH2XkMmrFRlPNOY8uW7uF";      // Mancheguitos Apps › Spendosaurus App
const FILE = "spendosaurus-data.json";
const ACCOUNT = "paarnal@gmail.com";
const S_FILE = "https://www.googleapis.com/auth/drive.file";
const S_DRIVE = "https://www.googleapis.com/auth/drive";
const S_RO = "https://www.googleapis.com/auth/drive.readonly";   // to read the bank CSVs you drop in the folder
const CSV_FOLDER = "1D365ImMSeMgOjy1Ob-xUz_JMrh1D8Wfq";            // Spendosaurus App › Banking CSV Files
const API = "https://www.googleapis.com/drive/v3", UP = "https://www.googleapis.com/upload/drive/v3";

let H = null, granted = "", token = null, tokenExp = 0, scope = S_FILE, client = null, gisP = null;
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
      callback: r => { if (r.error || !r.access_token) return no(new Error(r.error || "denied")); token = r.access_token; granted = r.scope || ""; tokenExp = now() + (+r.expires_in || 3600) * 1000; ok() },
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
  // 1a. CSVs uploaded in the app while offline → copy to the folder
  try { const n = await flushOutbox(); if (n.length) H.onCsv?.({ copied: n }) } catch (e) { if (e.code === 401) throw e }
  // 1b. new bank CSVs in the "Banking CSV Files" folder → import them
  try { await watchCsv() } catch (e) { if (e.code === 401) throw e; console.warn("csv folder", e) }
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

async function watchCsv() {
  if (!H.importCsv) return;
  if (!/drive\.readonly|auth\/drive( |$)/.test(granted)) { H.onCsv?.({ needAccess: true }); return }
  const q = encodeURIComponent(`'${CSV_FOLDER}' in parents and trashed=false`);
  let r; try { r = await (await api(`${API}/files?q=${q}&fields=files(id,name,mimeType,modifiedTime)&orderBy=createdTime&pageSize=100`)).json() } catch (e) { if (e.code === 403 || e.code === 404) { H.onCsv?.({ needAccess: true }); return } throw e }
  const seen = (await H.getMeta("csvSeen")) || {}, done = [];
  for (const f of r.files || []) {
    const isSheet = f.mimeType === "application/vnd.google-apps.spreadsheet";
    if (!isSheet && !/\.csv$/i.test(f.name) && !/csv|text\/plain|excel/.test(f.mimeType)) continue;
    if (seen[f.id] === f.modifiedTime) continue;
    const url = isSheet ? `${API}/files/${f.id}/export?mimeType=text/csv` : `${API}/files/${f.id}?alt=media`;
    const text = await (await api(url)).text();
    const res = await H.importCsv(f.name, text, f.id);
    if (res && !res.needsAcc) { seen[f.id] = f.modifiedTime; done.push({ name: f.name, ...res }) }
  }
  await H.setMeta("csvSeen", seen);
  if (done.length) H.onCsv?.({ done });
}
// A CSV chosen inside the app is also saved in the Banking CSV Files folder (same name gets the date and time added).
async function uploadCsv(name, text) {
  const q = encodeURIComponent(`'${CSV_FOLDER}' in parents and trashed=false`);
  const r = await (await api(`${API}/files?q=${q}&fields=files(name)&pageSize=1000`)).json();
  const names = new Set((r.files || []).map(f => f.name.toLowerCase()));
  let out = name.replace(/[\\/:*?"<>|]/g, "_");
  if (names.has(out.toLowerCase())) { const d = new Date(), p = n => String(n).padStart(2, "0"), stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`, dot = out.lastIndexOf("."); out = dot > 0 ? `${out.slice(0, dot)} ${stamp}${out.slice(dot)}` : `${out} ${stamp}` }
  const b = "spendo" + Math.random().toString(36).slice(2);
  const mp = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: out, parents: [CSV_FOLDER], mimeType: "text/csv" })}\r\n--${b}\r\nContent-Type: text/csv\r\n\r\n${text}\r\n--${b}--`;
  const f = await (await api(`${UP}/files?uploadType=multipart&fields=id,name,modifiedTime`, { method: "POST", headers: { "Content-Type": "multipart/related; boundary=" + b }, body: mp })).json();
  const seen = (await H.getMeta("csvSeen")) || {}; seen[f.id] = f.modifiedTime; await H.setMeta("csvSeen", seen);   // already imported in the app
  return f.name;
}
async function flushOutbox() {
  const box = (await H.getMeta("csvOutbox")) || []; if (!box.length) return [];
  const done = [], left = [];
  for (const x of box) { try { done.push(await uploadCsv(x.name, x.text)) } catch (e) { if (e.code === 401) { left.push(x); break } left.push(x) } }
  await H.setMeta("csvOutbox", left.concat(box.slice(done.length + left.length))); return done;
}
// From the app's "upload a CSV": save it to Drive now, or as soon as Drive is reachable.
export async function keepCsvInDrive(name, text) {
  const box = (await H.getMeta("csvOutbox")) || []; box.push({ name, text: text.slice(0, 3e6) }); await H.setMeta("csvOutbox", box);
  if (!st.on) return { queued: true, off: true };
  if (!tokenOk() || !navigator.onLine) { schedule(); return { queued: true } }
  try { const names = await flushOutbox(); return { saved: names } } catch { return { queued: true } }
}
// Bring in a file that was waiting for its account.
export async function importPendingCsv(id, name, acc) {
  if (!tokenOk()) await getToken((st.scope || S_FILE) + " " + S_RO);
  const isSheet = /spreadsheet/.test(name);
  const text = await (await api(`${API}/files/${id}?alt=media`)).text();
  const res = await H.importCsv(name, text, id, acc);
  const seen = (await H.getMeta("csvSeen")) || {}; const m = await meta(id).catch(() => null); if (m) seen[id] = m.modifiedTime; await H.setMeta("csvSeen", seen);
  changed(); return res;
}
// Sync now. fromTap = true when the person tapped something (allowed to open Google's sign-in window).
export async function syncNow(fromTap = false) {
  if (!H || !st.on) return;
  if (busy) { again = true; return }
  if (!navigator.onLine) { status("offline"); return }
  const hasRO = /drive\.readonly|auth\/drive( |$)/.test(granted);
  if (!tokenOk() || (fromTap && !hasRO)) { if (!fromTap) { status("needtap"); return } try { await getToken((st.scope || S_FILE) + " " + S_RO) } catch (e) { status(e.message === "closed" ? "needtap" : "error", { msg: "Couldn't sign in to Google." }); return } }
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
