// Spendosaurus — main app
import { store } from "./store.js";
import { ocr, parseReceiptText } from "./receipt.js";
import { prepForOcr } from "./ocrprep.js";
import { readPdf } from "./pdfreceipt.js";
import { photosReady, photosSignIn, pickFromPhotos, preloadPhotos } from "./gphotos.js";
import { sfDefault, sfRows } from "./simplifi.js";
import { readBankCSV, niceMerchant, mkey } from "./csvimport.js";
import { initSync, syncNow, changed as syncChanged, connect as syncConnect, disconnect as syncDisconnect, importPendingCsv, keepCsvInDrive } from "./gdrive.js";
// Any change saved on this device is also sent to Google Drive (when Drive sync is on).
for (const k of ["putItem", "putItems"]) { const f = store[k]; store[k] = async (...a) => { const r = await f(...a); syncChanged(); return r } }
{ const f = store.setMeta; store.setMeta = async (k, v) => { const r = await f(k, v); if (["settings", "budget", "balances", "invest", "ledger"].includes(k)) syncChanged(); return r } }

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = c => fmt.format((c || 0) / 100);
const pad = n => String(n).padStart(2, "0");
const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) };
const MES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MESL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const OLD_COLORS = ["#2f8580", "#e07a5f", "#7a9e7e", "#c9a24b", "#8b7fb8", "#d48aa4", "#5b8db8", "#b07a4f", "#6fa8a0", "#a3b35b", "#c46b6b", "#7c8a99", "#d9a066", "#4f7d6b", "#9a6fa0", "#8c8c7a"];
const SOFT1 = ["#6fae9f", "#e6a991", "#9dbb8e", "#d9bc7a", "#a99bcb", "#dda3b8", "#89afd0", "#c49e83", "#8cc3ba", "#b9c48a", "#d69a9a", "#9aa8b6", "#e4b98c", "#7fa595", "#b79bc0", "#a6a699"];
const COLORS = ["#4da3ff", "#a78bfa", "#38bdf8", "#ffc75f", "#5eead4", "#7dd3fc", "#c4b5fd", "#93c5fd", "#fcd34d", "#fde68a", "#818cf8", "#94a3b8", "#67e8f9", "#c084fc", "#a5b4fc", "#cbd5e1"];
const NIGHT1 = ["#4da3ff", "#a78bfa", "#4cf0a6", "#ffc75f", "#5eead4", "#7dd3fc", "#c4b5fd", "#93c5fd", "#34d399", "#fde68a", "#818cf8", "#94a3b8", "#67e8f9", "#86efac", "#a5b4fc", "#cbd5e1"];
const SOFT3 = ["#86a39c", "#8aa6c1", "#a7b79d", "#d3bb85", "#a99bcb", "#7fb0c2", "#93adc8", "#c4a984", "#9db6b1", "#bdbf9c", "#a3b0a8", "#9aa8b6", "#c8b88a", "#8f9f98", "#b0a6cf", "#a6a699"];
const SOFT2 = ["#6fae9f", "#8aa6c1", "#9dbb8e", "#d9bc7a", "#a99bcb", "#7fb5c9", "#89afd0", "#c4a984", "#8cc3ba", "#b9c48a", "#9fb7a6", "#9aa8b6", "#c8b88a", "#7fa595", "#b0a6cf", "#a6a699"];
const softColor = c => { const v = String(c).toLowerCase(); let i = OLD_COLORS.indexOf(v); if (i < 0) i = SOFT1.indexOf(v); if (i < 0) i = SOFT2.indexOf(v); if (i < 0) i = SOFT3.indexOf(v); if (i < 0) i = NIGHT1.indexOf(v); return i >= 0 ? COLORS[i] : c };
const mk = list => list.map((c, i) => ({ id: c[0], name: c[1], hint: c[2], color: COLORS[i % COLORS.length] }));
const DEF = {
  g: mk([
    ["vivienda", "Housing (rent, mortgage, HOA)", "rent, Avalon, mortgage, HOA, deposit, renta, hipoteca"], ["casa", "Home & repairs", "Home Depot, furniture, cleaning, kitchen, plumber, repair, muebles"],
    ["servicios", "Utilities (power, water, gas)", "Eversource, National Grid, electric, electricity, water bill, gas bill, luz, agua"], ["internet", "Internet, phone & TV", "Verizon, Comcast, Xfinity, AT&T, cell phone, cable, celular"],
    ["super", "Groceries", "Whole Foods, Trader Joe's, Market Basket, Wegmans, Costco, groceries, bakery, coffee beans, chocolate, supermercado"], ["vino", "Wine & spirits", "wine, scotch, whisky, liquor, Total Wine, vino"],
    ["restaurantes", "Restaurants & coffee", "restaurant, Cava, ice cream, fast food, bar, lunch, dinner, Starbucks, coffee, restaurante, cena"], ["carro", "Car wash, rides & other", "car wash, Uber, Lyft, taxi, car rental, car service, oil change, registration, lavado"],
    ["salud", "Health", "doctor, CVS, Walgreens, pharmacy, medicine, vitamins, glasses, therapy, farmacia"], ["personal", "Personal care", "hair salon, haircut, hair color, perfume, cream, peluquería"],
    ["compras", "Clothes & shopping", "clothes, shoes, Amazon, Target, electronics, ropa, zapatos"], ["regalos", "Gifts for others", "gift, birthday, Christmas, regalo, cumpleaños"],
    ["mami", "Mami", "Mami's insurance, Mami's pharmacy, gifts for Mami"], ["viajes", "Travel", "flight, airfare, hotel, rental car, travel food, vuelo, viaje"],
    ["suscripciones", "Subscriptions", "Claude, Google One, Amazon Prime, Costco membership, Netflix, Spotify, music"], ["seguros", "Insurance", "car insurance, home insurance, seguro"],
    ["educacion", "Education", "course, books, tuition, Udemy, class"], ["deporte", "Sports", "tennis, golf, gym, lessons, tenis"],
    ["impuestos", "Taxes & fees", "IRS, taxes, accountant, tax prep, impuestos"], ["mudanza", "Move to Boston", "moving, movers, Armstrong, boxes, car shipping, mudanza"],
    ["otros", "Other", ""]]),
  i: mk([["salario", "Salary", "paycheck, salary, payroll, sueldo"], ["bonos", "Bonus & commission", "bonus, commission, bono"], ["severance", "Severance", "severance"],
    ["mami", "Mami", "Mami gave us, Mami's $500, Zelle from Mami, Mami nos dio"], ["intereses", "Interest & cash back", "interest, cash back, rewards, intereses"], ["home-sale", "Home sale", "house sale, home sale, venta de la casa"], ["otros", "Other income", "refund, reimbursement, deposit, sale, reembolso"]])
};
const KN = { g: "Expense", i: "Income" };
const ACC_DEF = ["Citi Checking (closed)", "Citi Accelerate Savings", "Fidelity Cash Management", "X Money", "DCU Free Checking", "DCU Primary Savings", "Fidelity Visa 8903", "Costco Visa (Citi)", "Citi Double Cash · Ana 7592", "Citi Double Cash · Pete 2865", "Amazon Chase Visa", "Cash"];
const ACC_MAP = { "costco anywhere visa card by citi": "Costco Visa (Citi)", "ana citi double cash card 7592": "Citi Double Cash · Ana 7592", "pete citi double cash card 2865": "Citi Double Cash · Pete 2865", "amazon chase": "Amazon Chase Visa", "fidelity rewards visa signature card 8903": "Fidelity Visa 8903", "fidelity visa 8903": "Fidelity Visa 8903", "citi accelerate savings": "Citi Accelerate Savings", "fidelity cash management": "Fidelity Cash Management", "checking": "Citi Checking (closed)", "citi checking": "Citi Checking (closed)", "x money": "X Money", "dcu": "DCU Free Checking", "dcu checking": "DCU Free Checking", "dcu savings": "DCU Primary Savings", "cash": "Cash" };
const accMemo = new Map();
const accName = raw => { if (!raw) return ""; let v = accMemo.get(raw); if (v === undefined) { const t = String(raw).replace(/[\u00a0®]/g, " ").replace(/\s+/g, " ").trim(); v = t ? (ACC_MAP[t.toLowerCase()] || t) : ""; if (accMemo.size > 5000) accMemo.clear(); accMemo.set(raw, v) } return v };
let accounts = ACC_DEF.slice(), lastAcc = "";
function allAccounts() { const set = new Set(accounts); for (const x of allItems.values()) { const a = accName(x.account); if (a && !x.deleted) set.add(a) } return [...set] }
const accOptions = sel => `<option value="">No account</option>` + allAccounts().filter(a => !accInfo(a).closed || a === sel).map(a => `<option ${a === sel ? "selected" : ""}>${esc(a)}</option>`).join("");

let me = null, deviceId = null, allItems = new Map(), settingsUpdated = "", syncMeta = {};
let cats = { g: DEF.g.map(c => ({ ...c })), i: DEF.i.map(c => ({ ...c })) }, data = { g: [], i: [] }, year = new Date().getFullYear();
let pending = [], pendingReceipt = null, fKind = "g";
const catOf = (k, id) => cats[k].find(c => c.id === id) || cats[k].find(c => c.id === "otros") || { id: "otros", name: "Other", color: "#cbd5e1" };
const note = t => { const n = $("#note"); n.textContent = t || ""; n.classList.toggle("show", !!t) };
const status = t => { const s = $("#status"); s.textContent = t || ""; s.classList.toggle("show", !!t) };
const sum = a => a.reduce((s, e) => s + (e.cents || 0), 0);
const byDate = (a, b) => b.date.localeCompare(a.date) || String(b.created).localeCompare(String(a.created));

/* ---------- views ---------- */
const VIEWS = ["add", "summary", "versus", "budget", "accounts", "invested", "activity", "share", "settings"];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "add";
  VIEWS.forEach(x => $("#v-" + x).hidden = x !== v); document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.dataset.v === v)); render();
}
addEventListener("hashchange", route);
const GROUPS = [
  { id: "home", name: "Home", color: "#4da3ff", cats: ["vivienda", "servicios", "internet", "casa", "kitchen-utensils", "mudanza"] },
  { id: "food", name: "Food & drink", color: "#4cf0a6", cats: ["super", "restaurantes", "vino", "hallacas-2026"] },
  { id: "car", name: "Car & transport", color: "#a78bfa", cats: ["fuel", "parking", "tolls", "car-payment", "carro"] },
  { id: "mami", name: "Mami", color: "#fb923c", cats: ["mami"] },
  { id: "health", name: "Health & personal care", color: "#f472b6", cats: ["salud", "rx", "personal"] },
  { id: "shop", name: "Shopping & gifts", color: "#67e8f9", cats: ["compras", "regalos"] },
  { id: "fun", name: "Travel & fun", color: "#ffc75f", cats: ["viajes", "deporte"] },
  { id: "bills", name: "Subscriptions & insurance", color: "#a3e635", cats: ["suscripciones", "seguros"] },
  { id: "edu", name: "Education", color: "#c084fc", cats: ["educacion"] },
  { id: "tax", name: "Taxes & fees", color: "#94a3b8", cats: ["impuestos"] },
  { id: "other", name: "Other", color: "#64748b", cats: ["otros"] }];
const groupOf = (k, id) => { if (k !== "g") { const c = catOf(k, id); return { id: "c-" + c.id, name: c.name, color: c.color, cats: [c.id], solo: 1 } } const c = catOf("g", id), g = GROUPS.find(g => g.cats.includes(c.id)) || (c.group && GROUPS.find(g => g.id === c.group)); return g || { id: "c-" + c.id, name: c.name, color: c.color, cats: [c.id], solo: 1 } };
const groupList = () => { const out = GROUPS.map(g => ({ ...g, cats: g.cats.filter(id => cats.g.some(c => c.id === id)).concat(cats.g.filter(c => c.group === g.id && !g.cats.includes(c.id)).map(c => c.id)) })).filter(g => g.cats.length); for (const c of cats.g) if (!GROUPS.some(g => g.cats.includes(c.id)) && !(c.group && GROUPS.some(g => g.id === c.group))) out.splice(out.length - 1, 0, { id: "c-" + c.id, name: c.name, color: c.color, cats: [c.id], solo: 1 }); return out };
const subName = (g, c) => g.cats.length > 1 ? c.name : "";
const chipName = (e, multi) => multi ? (["casa"].includes(e.cat) && subOf(e) ? subOf(e) : catOf("g", e.cat).name) : subOf(e);
const catLabel = e => { const g = groupOf(e.kind, e.cat), c = catOf(e.kind, e.cat), d = typeof subOf === "function" ? subOf(e) : ""; return e.kind !== "g" ? c.name + (d ? " › " + d : "") : g.cats.length > 1 ? g.name + " › " + c.name + (d && !d.toLowerCase().includes(c.name.toLowerCase()) ? " · " + d : "") : g.name + (d ? " › " + d : "") };
const catOptions = (k, sel, withNew) => (withNew && k === "g" ? `<option value="__new">＋ New category…</option>` : "") + catOptions0(k, sel);
const catOptions0 = (k, sel) => k !== "g" ? cats[k].map(c => `<option value="${esc(c.id)}" ${c.id === sel ? "selected" : ""}>${esc(c.name)}</option>`).join("") : groupList().map(g => `<optgroup label="${esc(g.name)}">${g.cats.map(id => catOf("g", id)).map(c => `<option value="${esc(c.id)}" ${c.id === sel ? "selected" : ""}>${esc(g.cats.length > 1 ? c.name : g.name)}</option>`).join("")}</optgroup>`).join("");
const grpFilterOpts = pre => groupList().filter(g => g.cats.length > 1).map(g => `<option value="${pre}grp~${g.id}">All of ${esc(g.name)}</option>`).join("");
const LISTS = {}; let listSeq = 0;
function reg(title, items) { const k = "L" + (++listSeq); LISTS[k] = { title, items }; return k }
const tap = (k, inner) => `<span class="tapn" data-list="${k}" role="button" tabindex="0">${inner}</span>`;
function showList(k) {
  const L = LISTS[k]; if (!L) return; const items = L.items.slice().sort(byDate), gi = items.filter(e => e.kind === "i"), gg = items.filter(e => e.kind === "g");
  const tot = gi.length && gg.length ? `in ${money(sum(gi))} · out ${money(sum(gg))}` : money(sum(items));
  $("#dlgBody").innerHTML = `<div class="row" style="margin:0;justify-content:space-between;align-items:flex-start"><h2 style="margin:0">${esc(L.title)}</h2><button class="btn" id="lX" type="button">Close</button></div><p class="muted" style="margin:4px 0 8px">${items.length} ${items.length === 1 ? "entry" : "entries"} · <b style="color:var(--ink)">${tot}</b></p><ul class="list" id="lList">${joinSplits(items).slice(0, 400).map(row).join("") || '<li class="empty">Nothing here.</li>'}${items.length > 400 ? `<li class="empty">Showing 400 of ${items.length}.</li>` : ""}</ul>`;
  $("#lX").onclick = () => $("#dlg").close();
  $("#lList").onclick = e => { const li = e.target.closest("li[data-id]"); if (li) openEdit(li.dataset.k, li.dataset.id) };
  if (!$("#dlg").open) $("#dlg").showModal();
}
$("#verNow").textContent = typeof __BUILD__ !== "undefined" ? __BUILD__ : "dev";
$("#verUpd").onclick = async () => { const b = $("#verUpd"); b.disabled = true; b.textContent = "Updating…"; try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k) } catch { } try { sessionStorage.setItem("updated", "1") } catch { } location.reload() };
{ const MORE = ["accounts", "invested", "versus", "share", "settings"], sheet = $("#moreSheet");
  $("#sheetLinks").innerHTML = MORE.map(v => { const a = document.querySelector(`nav a[data-v="${v}"]`); return a ? `<a href="#${v}" data-v="${v}">${a.innerHTML}</a>` : "" }).join("");
  const close = () => { sheet.hidden = true };
  document.querySelector("nav a.morebtn").addEventListener("click", e => { e.preventDefault(); sheet.hidden = !sheet.hidden });
  sheet.addEventListener("click", e => { if (e.target === sheet || e.target.closest("a")) close() });
  document.addEventListener("keydown", e => { if (e.key === "Escape") close() });
  const mark = () => { const v = (location.hash || "#add").slice(1); document.querySelector("nav a.morebtn").classList.toggle("on", MORE.includes(v)); document.querySelectorAll("#sheetLinks a").forEach(a => a.classList.toggle("on", a.dataset.v === v)) };
  addEventListener("hashchange", () => setTimeout(mark, 0)); setTimeout(mark, 0) }
$("#sLeft").addEventListener("click", () => { location.hash = "budget"; scrollTo(0, 0) });
$("#hBar").addEventListener("click", () => { location.hash = "budget"; scrollTo(0, 0) });
document.addEventListener("click", e => { const t = e.target.closest("[data-list]"); if (t && !e.target.closest("button,input,select")) { e.preventDefault(); e.stopPropagation(); showList(t.dataset.list) } }, true);
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.list) showList(e.target.dataset.list) });
const KEEP_CAP = /^(Ollie|Avalon|Mami|Pete|Ana|Costco|Nest|Amazon|Boston|BOS|MA|FL|TV|AC|ID|USPS|P\.O\.|BMW|Mini|Cooper|Trumbull|Uber|Lyft|Real)$/;
const niceSub = t => t.replace(/[-_]/g, m => m).split(/\s+/).map((w, i) => i === 0 || KEEP_CAP.test(w) || /[A-Z].*[A-Z]/.test(w) ? w : w.toLowerCase()).join(" ");
function subOf(e) { if (e.sub) return e.sub; if (e.cat === "mami" && e.kind === "g") { const m = mamiSub(e); return m === "Other" ? "" : m }
  if (!e.sfCat) return ""; const p = e.sfCat.split(":").map(x => x.trim()).filter(Boolean); if (p.length < 2) return ""; return niceSub(p[p.length - 1].replace(/^Mami('s)?\s+/i, "")) }
const subs = cat => { const m = new Map(); for (const e of [...allItems.values()].flatMap(parts)) if (!e.deleted && e.cat === cat) { const s = subOf(e); if (s) m.set(s.toLowerCase(), s) } return [...m.values()].sort() };
// A split purchase is ONE transaction with split lines: { cents: total, splits: [{ cat, sub, cents }] }.
// For category totals (pie, budget, bars, filters) it counts as its lines; lists show it as one line.
const parts = x => Array.isArray(x.splits) && x.splits.length > 1 ? x.splits.map((s, i) => ({ ...x, id: x.id + "#" + i, _p: x.id, _i: i, cat: s.cat, sub: s.sub || "", cents: s.cents, splits: undefined })) : [x];
const baseId = id => String(id).split("#")[0];
// Parts of a split purchase shown together: one line with the total and each part underneath.
function joinSplits(list) {
  { const seen = new Set(), out0 = []; for (const e of list) { if (!e._p) { out0.push(e); continue } if (seen.has(e._p)) continue; const n = list.filter(y => y._p === e._p).length, x = allItems.get(e._p); if (!x || n < x.splits.length) { out0.push(e); continue } seen.add(e._p); out0.push({ ...x, parts: parts(x).sort((a, b) => b.cents - a.cents) }) } list = out0 }
  const by = {}; for (const e of list) if (e.grp && e.kind === "g") (by[e.grp] ||= []).push(e);
  const done = new Set(), out = [];
  for (const e of list) {
    if (!(e.grp && e.kind === "g")) { out.push(e); continue }
    if (done.has(e.grp)) continue; done.add(e.grp);
    const all = [...allItems.values()].filter(x => !x.deleted && x.grp === e.grp), mine = by[e.grp];
    if (all.length < 2 || mine.length < all.length) { out.push(...mine.filter(x => x === e)); done.delete(e.grp); continue }
    out.push({ ...all[0], parts: all.sort((a, b) => b.cents - a.cents), cents: all.reduce((a, x) => a + x.cents, 0) });
  }
  return out;
}
function row(e) {
  if (e.parts) { const [, m, d] = e.date.split("-");
    return `<li data-id="${esc(e.parts[0]._p || e.parts[0].id)}" data-k="g" class="splitrow"><span class="dot" style="background:${esc(groupOf("g", e.parts[0].cat).color)}"></span><span class="t"><b>${esc(e.merchant || "Split purchase")}</b><span class="muted"><span class="splitb">split ${e.parts.length}</span> · ${MES[+m - 1]} ${+d}${e.account ? " · " + esc(accName(e.account)) : ""}${e.receipt ? " · with receipt" : ""}</span><span class="parts">${e.parts.map(p => `<span><i style="background:${esc(groupOf("g", p.cat).color)}"></i>${esc(catLabel(p).replace(/^[^›]*› /, groupOf("g", p.cat).cats.length > 1 ? "" : "$&"))}<b>${money(p.cents)}</b></span>`).join("")}</span></span><span class="amt">${money(e.cents)}</span></li>` }
  const c = catOf(e.kind, e.cat); const [, m, d] = e.date.split("-"); const inc = e.kind === "i", sub = subOf(e);
  return `<li data-id="${esc(e._p || e.id)}" data-k="${e.kind}"><span class="dot" style="background:${esc(inc ? c.color : groupOf("g", e.cat).color)}"></span><span class="t"><b>${esc(e.merchant || c.name)}</b><span class="muted">${inc ? "Income · " : ""}${esc(catLabel(e))}${(e.grp || e._p) && !inc ? ` <span class="splitb">split</span>` : ""}${e.pending ? ` <span class="pendb">processing</span>` : ""} · ${MES[+m - 1]} ${+d}${(() => { const an = accName(e.account), nt = (e.note || "").split(" · ").filter(t => t && t !== an && t !== e.account).join(" · "); return nt && !(sub && nt.toLowerCase().replace(/[^a-z]/g, "") === sub.toLowerCase().replace(/[^a-z]/g, "")) ? " · " + esc(nt) : "" })()}${e.account ? " · " + esc(accName(e.account)) : ""}${e.receipt ? " · with receipt" : ""}</span></span><span class="amt${inc ? " inc" : ""}">${inc ? "+" : ""}${money(e.cents)}</span></li>`;
}
function gbars(list, label) {
  const by = {}; list.forEach(e => { const g = groupOf("g", e.cat); (by[g.id] ||= { g, t: 0, ents: [], sub: {} }); by[g.id].t += e.cents; by[g.id].ents.push(e); const sn = chipName(e, g.cats.length > 1); if (sn) by[g.id].sub[sn] = (by[g.id].sub[sn] || 0) + e.cents });
  const s = Object.values(by).sort((a, b) => b.t - a.t), max = Math.max(...s.map(x => x.t), 1);
  return s.map(x => { const subs = Object.entries(x.sub).sort((a, b) => b[1] - a[1]); return `<div class="gbar" data-list="${reg(x.g.name + " · " + label, x.ents.sort(byDate))}" role="button" tabindex="0"><span class="nm"><span class="dot" style="background:${x.g.color}"></span><b>${esc(x.g.name)}</b></span><span class="track"><span class="fill" style="display:block;width:${Math.max(2, Math.max(0, x.t) / max * 100)}%;background:${x.g.color}"></span></span><span class="amt">${money(x.t)}</span>${subs.length > 1 || (subs.length && x.g.cats.length > 1) ? `<span class="gsub small">${subs.slice(0, 4).map(([n, v]) => `${esc(n)} ${money(v)}`).join(" · ")}${subs.length > 4 ? ` · +${subs.length - 4} more` : ""}</span>` : ""}</div>` }).join("") || '<p class="muted">Nothing yet this year.</p>';
}
function bars(k, list) {
  const by = {}; list.forEach(e => { const id = catOf(k, e.cat).id; by[id] = (by[id] || 0) + e.cents });
  const s = Object.entries(by).sort((a, b) => b[1] - a[1]); const max = Math.max(...s.map(x => x[1]), 1);
  return s.map(([id, v]) => { const c = catOf(k, id); return `<button class="bar" data-cat="${esc(id)}" data-k="${k}" type="button"><span class="nm"><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}</span><span class="track"><span class="fill" style="display:block;width:${Math.max(2, Math.max(0, v) / max * 100)}%;background:${esc(c.color)}"></span></span><span class="amt">${money(v)}</span></button>` }).join("") || '<p class="muted">Nothing yet this year.</p>';
}
let balances = {}, ledger = {}, balEdit = "", invest = { items: [], updated: "" }, invEdit = "";
const CAPITAL = new Set(["home-sale"]); // money that was invested, not spendable income
const mmCash = () => balances["Fidelity Cash Management"];
const BAL_NOTE = { "Fidelity Cash Management": "Only the cash held in the money market (core). CDs and other invested money don't count." };
const fmtAsOf = d => d ? `${MES[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}` : "";
function cashNow() { let c = 0, sv = 0, last = ""; for (const [a, b] of Object.entries(balances)) { const f = accInfo(a); if (f.closed || f.t === "card") continue; const ex = expectedBal(a), v = ex ? ex.cents : b.cents; if (f.t === "save") sv += v; else c += v; if (b.asOf > last) last = b.asOf } return { c, sv, last } }
const ACC_INFO = {
  "Fidelity Cash Management": { t: "bank", own: "Joint", note: "Paychecks, rent, utilities" },
  "DCU Free Checking": { t: "bank", own: "Pete", note: "Mami's transfers arrive here" },
  "X Money": { t: "bank", own: "Pete", note: "Pete's paycheck goes here" },
  "Citi Checking (closed)": { t: "bank", closed: true, note: "Closed · history until Nov 2026" },
  "Citi Accelerate Savings": { t: "save", closed: true, note: "Closed Dec 2, 2026 · $0 balance" }, "DCU Primary Savings": { t: "save", own: "Pete" },
  "Fidelity Visa 8903": { t: "card", own: "Pete" }, "Costco Visa (Citi)": { t: "card" },
  "Citi Double Cash · Ana 7592": { t: "card", own: "Ana" }, "Citi Double Cash · Pete 2865": { t: "card", own: "Pete" },
  "Amazon Chase Visa": { t: "card" }, "Cash": { t: "cash" }
};
const accInfo = a => ACC_INFO[a] || { t: /visa|card|amex|master|discover|double cash/i.test(a) ? "card" : /saving/i.test(a) ? "save" : /^cash$/i.test(a) ? "cash" : "bank", closed: /closed|cerrad/i.test(a) };
const ACC_GROUPS = [["bank", "Bank accounts"], ["save", "Savings"], ["card", "Credit cards"], ["cash", "Cash"]];
const ACC_ICON = { bank: '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>', save: '<path d="M5 11a7 6 0 0 1 13-1h2v4h-2a7 6 0 0 1-3 3v3h-3v-2h-2v2H7v-3a6 6 0 0 1-2-6z"/><circle cx="15" cy="10" r=".8"/>', card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>', cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>' };
function renderAccounts(G, I) {
  const st = {}; for (const a of allAccounts()) st[a] = { i: 0, g: 0, n: 0, last: "" };
  for (const x of allItems.values()) { if (x.deleted) continue; const a = accName(x.account); if (!a) continue; const r = (st[a] = st[a] || { i: 0, g: 0, n: 0, last: "" }); r.n++; if (x.date > r.last) r.last = x.date }
  const yr = {}; for (const e of [...G, ...I]) { const a = accName(e.account); if (!a) continue; const r = (yr[a] = yr[a] || { i: 0, g: 0 }); r[e.kind] += e.cents }
  const names = Object.keys(st), open = names.filter(a => !accInfo(a).closed), closed = names.filter(a => accInfo(a).closed);
  const nCards = open.filter(a => accInfo(a).t === "card").length;
  $("#aSub").textContent = `${open.length - nCards} accounts and ${nCards} cards${closed.length ? `, plus ${closed.length} closed` : ""}. Amounts are what came in and went out in ${year}. Tap one to see its entries.`;
  const fmtD = d => d ? MES[+d.slice(5, 7) - 1] + " " + +d.slice(8, 10) + (d.slice(0, 4) != String(new Date().getFullYear()) ? ", " + d.slice(0, 4) : "") : "";
  const li = a => { const f = accInfo(a), r = st[a], y = yr[a] || { i: 0, g: 0 };
    const sub = [f.own, f.note, r.n ? `${r.n} ${r.n === 1 ? "entry" : "entries"} · last ${fmtD(r.last)}` : "No entries yet"].filter(Boolean).join(" · ");
    const bal = balances[a], canBal = f.t !== "card" && !f.closed;
    const balTxt = canBal ? `<span class="bal">${bal ? (() => { const ex = expectedBal(a); return ex ? `Balance <b>${money(ex.cents)}</b> now · last posted ${money(bal.cents)} · ${fmtAsOf(bal.asOf)} + ${ex.n} newer (incl. transfers, payments & processing)` : `Balance <b>${money(bal.cents)}</b> · ${fmtAsOf(bal.asOf)}` })() : "No balance yet"} <button class="linkbtn" data-bal="${esc(a)}" type="button">${bal ? "update" : "add"}</button></span>${BAL_NOTE[a] && bal ? `<span class="muted small">${esc(BAL_NOTE[a])}</span>` : ""}` : "";
    const balEd = balEdit === a ? `<span class="bedit" style="width:100%"><input type="number" step="0.01" inputmode="decimal" value="${bal ? (bal.cents / 100).toFixed(2) : ""}" placeholder="Balance today" aria-label="Balance"><button class="btn main" data-balsave="${esc(a)}" type="button">Save</button></span>` : "";
    return `<li class="acc t-${f.t}${f.closed ? " closed" : ""}" data-acc="${esc(a)}"><span class="ai"><svg viewBox="0 0 24 24" aria-hidden="true">${ACC_ICON[f.t]}</svg></span><span class="t"><b>${esc(a)}</b><span class="muted">${esc(sub)}</span>${balTxt}${balEd}</span><span class="aa">${y.i ? `<b class="inc">${tap(reg(a + " · came in " + year, I.filter(e => accName(e.account) === a)), "+" + money(y.i))}</b>` : ""}${y.g ? `<b class="${y.g < 0 ? "inc" : ""}">${tap(reg(a + " · went out " + year, G.filter(e => accName(e.account) === a)), y.g > 0 ? "−" + money(y.g) : "+" + money(-y.g) + " back")}</b>` : ""}${!y.i && !y.g ? '<span class="muted">–</span>' : ""}</span></li>` };
  let h = ""; for (const [t, label] of ACC_GROUPS) { const L = open.filter(a => accInfo(a).t === t).sort((a, b) => st[b].n - st[a].n); if (L.length) h += `<h3 class="ag">${label}</h3><ul class="list accs">${L.map(li).join("")}</ul>` }
  if (closed.length) h += `<h3 class="ag">Closed</h3><ul class="list accs">${closed.map(li).join("")}</ul>`;
  const mm = mmCash(); $("#accCash").innerHTML = mm ? `<div class="big"><div><span class="muted">Cash in Fidelity money market</span><b class="inc">${money(mm.cents)}</b><span class="muted small">${fmtAsOf(mm.asOf)} · invested money is in the Invested tab</span></div></div>` : "";
  $("#accGroups").innerHTML = h || '<p class="muted">No accounts yet.</p>';
}
const MAMI_LBL = [[/insur|seguro|commonwealth/i, "Health insurance"], [/pharm|medic/i, "Pharmacy & medicines"], [/co-?pay|doctor/i, "Doctor co-payments"], [/furnit|bedroom/i, "Furniture & bedroom"], [/gift/i, "Gifts"], [/cloth|shoe/i, "Clothes & shoes"], [/air|flight|jetblue|pasaje/i, "Travel"], [/real id|ship|mail/i, "Errands & paperwork"]];
function mamiSub(e) { const t = (e.sfCat || "") + " " + (e.note || "") + " " + (e.merchant || ""); for (const [r, l] of MAMI_LBL) if (r.test(t)) return l; return "Other" }
function mamiSubOld(e) { if (e.sfCat) { const p = e.sfCat.split(":"); if (p[0] === "Mami") return p.slice(1).join(" › ") || "Other"; return p[p.length - 1] }
  const t = (e.note || "") + " " + (e.merchant || ""); return /insur|seguro/i.test(t) ? "Mami Health Insurance" : /pasaje|flight|jetblue|vuelo/i.test(t) ? "Travel" : "Other" }
function renderMami(G, I) {
  const g = G.filter(e => e.cat === "mami"), i = I.filter(e => e.cat === "mami"), gi = sum(i), go = sum(g), net = gi - go;
  $("#mIn").innerHTML = tap(reg("Mami gave us · " + year, i), money(gi)); $("#mOut").innerHTML = tap(reg("We spent on Mami · " + year, g), money(go)); $("#mNet").textContent = money(Math.abs(net)); $("#mNet").className = net >= 0 ? "inc" : "";
  $("#mNetL").textContent = net >= 0 ? "Left from Mami's money" : "We put in";
  $("#mamiSub").textContent = `In ${year}: everything Mami gave us and everything we spent on her. Her reimbursements are counted against what we spent.`;
  const by = {}; g.forEach(e => { const k = mamiSub(e); by[k] = (by[k] || 0) + e.cents });
  const ent = Object.entries(by).sort((a, b) => b[1] - a[1]), max = Math.max(...ent.map(x => x[1]), 1), col = catOf("g", "mami").color;
  $("#mBars").innerHTML = ent.length ? '<h3 style="margin:14px 0 4px">What we spent on her</h3>' + ent.map(([n, v]) => `<div class="bar" data-list="${reg("Mami · " + n, g.filter(e => mamiSub(e) === n))}"><span class="nm">${esc(n)}</span><span class="track"><span class="fill" style="display:block;width:${Math.max(2, Math.max(0, v) / max * 100)}%;background:${esc(col)}"></span></span><span class="amt">${money(v)}</span></div>`).join("") : "";
}
function renderVersus(G, I) {
  const cy = new Date().getFullYear(), cm = new Date().getMonth(); let yh = ""; for (let y = cy; y >= cy - 6; y--) yh += `<option value="${y}" ${y === year ? "selected" : ""}>${y}</option>`; $("#vYear").innerHTML = yh;
  const inn = sum(I), out = sum(G), diff = inn - out, rate = inn > 0 ? diff / inn : 0;
  const mi = new Array(12).fill(0), mo = new Array(12).fill(0); I.forEach(e => mi[+e.date.slice(5, 7) - 1] += e.cents); G.forEach(e => mo[+e.date.slice(5, 7) - 1] += e.cents);
  const last = year === cy ? cm : 11, months = [...Array(last + 1).keys()], full = months.filter(m => year !== cy || m < cm);
  const avgI = full.length ? Math.round(full.reduce((s, m) => s + mi[m], 0) / full.length) : 0, avgO = full.length ? Math.round(full.reduce((s, m) => s + mo[m], 0) / full.length) : 0;
  $("#vTitle").textContent = "Income vs Spend · " + year;
  $("#vTop").innerHTML = `<div class="bstat ${diff >= 0 ? "ok" : "bad"}">${diff >= 0 ? `You kept ${money(diff)} of what came in (${Math.round(rate * 100)}%).` : `You spent ${money(-diff)} more than what came in.`}</div>
  <div class="big"><div><span class="muted">Came in</span><b class="inc">${tap(reg("Came in · " + year, I), money(inn))}</b>${full.length ? `<span class="muted small">avg ${money(avgI)}/month</span>` : ""}</div><div><span class="muted">Went out</span><b>${tap(reg("Went out · " + year, G), money(out))}</b>${full.length ? `<span class="muted small">avg ${money(avgO)}/month</span>` : ""}</div><div><span class="muted">${diff >= 0 ? "Kept" : "Overspent"}</span><b class="${diff >= 0 ? "inc" : "neg"}">${money(Math.abs(diff))}</b>${full.length ? `<span class="muted small">avg ${money(avgI - avgO)}/month</span>` : ""}</div></div>`;
  const mx = Math.max(1, ...months.map(m => Math.max(mi[m], mo[m])));
  $("#vMonths").innerHTML = `<table class="acct vs"><thead><tr><th>Month</th><th>Came in</th><th>Went out</th><th>Difference</th></tr></thead><tbody>` + months.slice().reverse().map(m => { const d = mi[m] - mo[m]; return `<tr><td><b>${MESL[m]}</b>${year === cy && m === cm ? ' <span class="pill">Now</span>' : ""}<span class="vbar"><i class="in" style="width:${Math.max(0, mi[m]) / mx * 100}%"></i><i class="out" style="width:${Math.max(0, mo[m]) / mx * 100}%"></i></span></td><td class="inc">${tap(reg("Came in · " + MESL[m] + " " + year, I.filter(e => +e.date.slice(5, 7) === m + 1)), money(mi[m]))}</td><td>${tap(reg("Went out · " + MESL[m] + " " + year, G.filter(e => +e.date.slice(5, 7) === m + 1)), money(mo[m]))}</td><td class="${d >= 0 ? "inc" : "neg"}">${tap(reg(MESL[m] + " " + year, [...I, ...G].filter(e => +e.date.slice(5, 7) === m + 1)), (d >= 0 ? "+" : "−") + money(Math.abs(d)))}</td></tr>` }).join("") + `</tbody></table>`;
}
function render() {
  if (!me) return;
  const now = new Date(), cm = now.getMonth(), cy = now.getFullYear(), G = data.g, I = data.i;
  const out = sum(G), inn = sum(I), net = inn - out;
  for (const k in LISTS) delete LISTS[k]; { const L = year === cy ? G.filter(e => +e.date.slice(5, 7) === cm + 1) : []; $("#sMonth").textContent = money(sum(L)); $("#sMonth").dataset.list = reg("Spent so far in " + MESL[cm], L); $("#sMonth").classList.add("tapn");
    const capM = budget.cap || 1076826, lft = capM - sum(L); $("#sLeft").textContent = lft >= 0 ? money(lft) : "−" + money(-lft); $("#sLeft").className = "tapn " + (lft < 0 ? "neg" : lft < capM * 0.15 ? "warnc" : "incc"); { const spentM = capM - lft, pc = spentM / capM, last = new Date(cy, cm + 1, 0).getDate(), dn = now.getDate(), pace = dn / last, tone = spentM > capM ? "bad" : pc > Math.max(pace + 0.1, 0.85) ? "warn" : "ok";
      $("#hFill").className = "fill " + tone; $("#hFill").style.width = Math.min(100, Math.max(0, pc * 100)) + "%"; $("#hFill").style.backgroundSize = (100 / Math.min(1, Math.max(pc, 0.02))) + "% 100%"; $("#hPace").style.left = (pace * 100) + "%";
      $("#hTxt").innerHTML = `<b>${Math.round(pc * 100)}%</b> of the ${MESL[cm]} limit used`; $("#hDay").textContent = `Day ${dn} of ${last} (${Math.round(pace * 100)}% of the month)`; $("#hBar").hidden = year !== cy }
    $("#sLeftL").textContent = lft >= 0 ? `Left to spend in ${MESL[cm]} · of ${money(capM)}` : `Over the ${MESL[cm]} limit of ${money(capM)}` } $("#sMonthL").textContent = "Spent so far in " + MESL[cm];
  $("#sOut").textContent = money(out); $("#sOutL").textContent = "spent " + (year === cy ? "this year" : "in " + year);
  $("#sIn").textContent = money(inn); $("#sInL").textContent = "came in " + (year === cy ? "this year" : "in " + year);
  { const mm = mmCash(), ex = expectedBal("Fidelity Cash Management"); $("#sNet").textContent = mm ? money(ex ? ex.cents : mm.cents) : "–"; $("#sNet").dataset.list = reg("Fidelity Cash Management · " + year, [...G, ...I].filter(e => accName(e.account) === "Fidelity Cash Management")); $("#sNet").classList.add("tapn"); $("#sNetL").textContent = "Cash in Fidelity money market" + (mm ? (ex ? ` · now (last posted ${money(mm.cents)} ${fmtAsOf(mm.asOf).replace(/ update$/, "")})` : " · " + fmtAsOf(mm.asOf)) : ""); $("#sNetW").className = "pos" }
  $("#recent").innerHTML = joinSplits([...G, ...I].sort(byDate)).slice(0, 6).map(row).join("") || `<li class="empty">Nothing here yet. Add your first one above!</li>`;
  renderMonthPie();
  let yh = ""; for (let y = cy; y >= cy - 6; y--) yh += `<option value="${y}" ${y === year ? "selected" : ""}>${y}</option>`; $("#yearSel").innerHTML = yh;
  $("#rTitle").textContent = "Your " + year; $("#rIn").innerHTML = tap(reg("Came in · " + year, I), money(inn)); $("#rOut").innerHTML = tap(reg("Went out · " + year, G), money(out)); $("#rNet").innerHTML = tap(reg("Everything · " + year, [...G, ...I]), money(net)); $("#rNet").className = net >= 0 ? "inc" : "";
  const mo = new Array(12).fill(0), mi = new Array(12).fill(0); G.forEach(e => mo[+e.date.slice(5, 7) - 1] += e.cents); I.forEach(e => mi[+e.date.slice(5, 7) - 1] += e.cents);
  const active = mo.filter(x => x > 0).length || 1;
  $("#rSub").textContent = G.length ? `${G.length} expenses. Monthly average: ${money(Math.round(out / active))}. Tap a category to see the details.` : "";
  $("#bars").innerHTML = gbars(G, String(year)); $("#ibars").innerHTML = bars("i", I);
  const mm = Math.max(...mo, ...mi, 1);
  $("#months").innerHTML = mo.map((v, i) => `<div title="${MESL[i]}: in ${money(mi[i])}, out ${money(v)}"><span class="mb"><i class="in" style="height:${Math.max(0, mi[i]) / mm * 100}%"></i><i class="out" style="height:${Math.max(0, v) / mm * 100}%"></i></span>${MES[i]}</div>`).join("");
  document.querySelectorAll("#fKind button").forEach(b => b.classList.toggle("on", b.dataset.k === fKind));
  const fc = $("#fCat").value, fm = $("#fMonth").value;
  $("#fCat").innerHTML = '<option value="">All categories</option>' + (fKind ? (fKind === "g" ? grpFilterOpts("") : "") + catOptions(fKind, "") : grpFilterOpts("g:") + '<option value="any:mami">Mami (gave us + spent on her)</option>' + groupList().map(g => `<optgroup label="${esc(g.name)}">${g.cats.map(id => catOf("g", id)).map(c => `<option value="g:${esc(c.id)}">${esc(g.cats.length > 1 ? c.name : g.name)}</option>`).join("")}</optgroup>`).join("") + `<optgroup label="Income">${cats.i.map(c => `<option value="i:${esc(c.id)}">${esc(c.name)}</option>`).join("")}</optgroup>`); $("#fCat").value = fc;
  $("#fMonth").innerHTML = '<option value="">All of ' + year + "</option>" + MESL.map((m, i) => `<option value="${i + 1}">${m}</option>`).join(""); $("#fMonth").value = fm;
  const fa = $("#fAcc").value; $("#fAcc").innerHTML = '<option value="">All accounts</option>' + allAccounts().map(a => `<option>${esc(a)}</option>`).join("") + '<option value="__none">No account</option>'; $("#fAcc").value = fa;
  const byAcc = {}; for (const e of [...G, ...I]) { const a = accName(e.account) || "No account"; const r = (byAcc[a] = byAcc[a] || { i: 0, g: 0, n: 0 }); r[e.kind] += e.cents; r.n++ }
  $("#accTable").innerHTML = Object.keys(byAcc).length ? `<table class="acct"><thead><tr><th>Account</th><th>Came in</th><th>Went out</th></tr></thead><tbody>` + Object.entries(byAcc).sort((a, b) => (b[1].g + b[1].i) - (a[1].g + a[1].i)).map(([a, r]) => `<tr><td>${esc(a)} <span class="muted">· ${r.n}</span></td><td class="inc">${r.i ? money(r.i) : "–"}</td><td>${r.g ? money(r.g) : "–"}</td></tr>`).join("") + `</tbody></table>` : '<p class="muted">Nothing yet this year.</p>';
  renderAccounts(G, I); renderMami(G, I); renderVersus(G, I); if (location.hash === "#budget") renderBudget(); if (location.hash === "#invested") renderInvest();
  const cnt = {}; for (const x of allItems.values()) if (!x.deleted) { const a = accName(x.account); if (a) cnt[a] = (cnt[a] || 0) + 1 }
  $("#accList").innerHTML = allAccounts().filter(a => !cnt[a]).map(a => `<li style="cursor:default"><span class="t"><b>${esc(a)}</b><span class="muted">${cnt[a] ? cnt[a] + " entries" : "No entries yet"}</span></span>${cnt[a] ? "" : `<button class="btn warn" type="button" data-delacc="${esc(a)}">Delete</button>`}</li>`).join("");
  renderActivity();
  for (const k of ["g", "i"]) {
    const used = {}; data[k].forEach(e => used[e.cat] = 1);
    $("#catList-" + k).innerHTML = cats[k].map((c, i) => `<div class="cr" data-i="${i}" data-k="${k}"><button class="sw" type="button" data-act="color" style="background:${esc(c.color)}" aria-label="Change color"></button><input data-f="name" value="${esc(c.name)}" aria-label="Name"><input class="hint" data-f="hint" value="${esc(c.hint)}" placeholder="Hints: words or places" aria-label="Hints">${c.id === "otros" || used[c.id] ? "<span></span>" : '<button class="btn warn" type="button" data-act="del">Delete</button>'}</div>`).join("");
  }
  $("#meName").textContent = me; document.querySelectorAll(".otherName").forEach(x => x.textContent = other());
  $("#who").textContent = me;
  const nAll = [...allItems.values()].filter(x => !x.deleted).length;
  $("#storeInfo").textContent = `${nAll} entries saved on this phone. Nothing is sent to the internet.`;
  $("#syncInfo").textContent = [syncMeta.sent ? `Last sent: ${fmtDate(syncMeta.sent)}` : "You haven't sent your data yet", syncMeta.recv ? `Last received: ${fmtDate(syncMeta.recv)}` : ""].filter(Boolean).join(" · ");
  const last = [syncMeta.sent, syncMeta.recv].filter(Boolean).sort().pop();
  const nag = nAll > 0 && (!last || Date.now() - new Date(last) > 7 * 864e5);
  $("#syncNag").hidden = !nag; if (nag) $("#syncNag").textContent = last ? `It's been over a week since you shared data with ${other()}. Go to Share to sync up and keep a backup.` : `Tip: go to Share to send your data to ${other()} and keep a backup.`;

}
const other = () => me === "Pete" ? "Ana" : me === "Ana" ? "Pete" : "the other person";
const fmtDate = iso => new Date(iso).toLocaleString("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
function renderActivity() {
  const list = filtered(), lg = list.filter(e => e.kind === "g"), li = list.filter(e => e.kind === "i");
  $("#lTotal").textContent = `${list.length} entries · ` + (fKind === "g" ? "expenses " + money(sum(lg)) : fKind === "i" ? "income " + money(sum(li)) : `in ${money(sum(li))} · out ${money(sum(lg))}`);
  $("#all").innerHTML = (joinSplits(list).slice(0, 500).map(row).join("") + (list.length > 500 ? `<li class="empty">Showing 500 of ${list.length}. Use the filters to see the rest.</li>` : "")) || `<li class="empty">No entries match that filter.</li>`;
}
function filtered() {
  let fc = $("#fCat").value; const fm = $("#fMonth").value, q = $("#q").value.trim().toLowerCase(), fa = $("#fAcc").value;
  let fk = fKind; if (!fKind && fc) [fk, fc] = fc.split(":");
  const pool = fKind ? data[fKind] : (fc && fk !== "any" ? data[fk] : [...data.g, ...data.i]);
  return pool.filter(e => (!fc || (fc.startsWith("grp~") ? e.kind === "g" && groupOf("g", e.cat).id === fc.slice(4) : catOf(e.kind, e.cat).id === fc)) && (!fm || +e.date.slice(5, 7) === +fm) && (!fa || (fa === "__none" ? !accName(e.account) : accName(e.account) === fa)) && (!q || ((e.merchant || "") + " " + (e.note || "") + " " + catOf(e.kind, e.cat).name + " " + catLabel(e)).toLowerCase().includes(q))).sort(byDate);
}

/* ---------- parsing ---------- */
function clean(items) {
  return (Array.isArray(items) ? items : []).map(it => {
    const k = /ingreso|income/i.test(it.kind || "") ? "i" : "g";
    return { kind: k, amount: Math.abs(parseFloat(String(it.amount).replace(/[^0-9.\-]/g, ""))) || 0, merchant: String(it.merchant || "").slice(0, 80), cat: cats[k].some(c => c.id === it.category) ? it.category : "otros", date: /^\d{4}-\d{2}-\d{2}$/.test(it.date || "") ? it.date : todayStr(), note: String(it.note || "").slice(0, 140), ...(it.sub ? { sub: String(it.sub).slice(0, 60) } : {}) };
  }).filter(it => it.amount > 0);
}
function dayShift(t) {
  const low = t.toLowerCase(); const d = new Date();
  if (/antier|anteayer|antes de ayer|day before yesterday/.test(low)) d.setDate(d.getDate() - 2); else if (/\bayer\b|\byesterday\b/.test(low)) d.setDate(d.getDate() - 1); else return null;
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
// Finds a category (or a detail like "Pillows") the person named in what they typed or said.
let detailMap = null;
function typedCat(low, k) {
  const norm = x => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[&,()/]/g, " ").replace(/\s+/g, " ").trim();
  const t = " " + norm(low) + " ", has = w => w.length > 2 && t.includes(" " + w + " ");
  const marker = (t.match(/ (?:for|on|category|cat|para|categoria|en la categoria|como) ([a-z0-9 ]{3,40})/) || [])[1] || "";
  const stem = w => w.replace(/(es|s)$/, "");
  let best = null, score = 0;
  for (const c of cats[k]) {
    const n = norm(c.name), first = n.split(" ")[0];
    let sc = has(n) ? 4 : 0;
    const oneWord = !n.includes(" ");
    if (!sc && marker && (marker.startsWith(n) || (oneWord && stem(marker.split(" ")[0]) === stem(first)))) sc = 3.5;
    if (!sc && first.length > 3 && has(first) && (oneWord || !["home", "the", "and", "kitchen", "car", "gas", "rent", "health", "personal", "move"].includes(first))) sc = 2.5;
    if (sc > score) { score = sc; best = { cat: c.id } }
  }
  if (k === "g") { // details used before (Kitchen supplies, Pillows, Parking…)
    const m = detailMap ||= (() => { const m = new Map(); for (const x of [...allItems.values()].flatMap(parts)) { if (x.deleted || x.kind !== "g") continue; const d = subOf(x); if (d && d.length > 3) { const key = norm(d), e = m.get(key) || { d, cats: {} }; e.cats[x.cat] = (e.cats[x.cat] || 0) + 1; m.set(key, e) } } return m })();
    for (const [key, e] of m) if (has(key) || (marker && marker.startsWith(key))) { const sc = 3 + key.length / 100; if (sc > score || (best && best.cat && sc >= 3 && !best.sub && score < 4)) { const cat = Object.entries(e.cats).sort((a, b) => b[1] - a[1])[0][0]; if (sc > score) { score = sc; best = { cat, sub: e.d } } else if (best.cat === cat) best.sub = e.d } }
    if (!best) { const g = GROUPS.find(g => has(norm(g.name)) || (marker && marker.startsWith(norm(g.name)))); if (g) best = { cat: g.cats.includes("casa") ? "casa" : g.cats[0] } }
  }
  return best;
}
function localParse(t) {
  const out = []; const when = dayShift(t) || todayStr();
  for (const p of t.split(/\s+(?:y|and)\s+|,(?!\d{3})|;|\n/i)) {
    const m = p.match(/\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?)/); if (!m) continue; const low = p.toLowerCase();
    const kind = /me pagaron|nos dio|me dio|nos dieron|recib[ií]|sueldo|salario|bono|ingreso|me entr[óo]|nos entr[óo]|dep[óo]sito|cobr[ée]|gave (us|me)|paid (us|me)|got paid|received|paycheck|salary|bonus|income|deposit|came in|refund/.test(low) ? "ingreso" : "gasto"; const k = kind === "ingreso" ? "i" : "g";
    const padded = " " + low.replace(/[^\p{L}\p{N}]+/gu, " ") + " ";   // word boundaries without building a RegExp per hint
    const has = h => { h = h.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); return h.length > 1 && padded.includes(" " + h + " ") };
    // Category you name ("for bedding", "category groceries", "para hallacas") wins; then a detail you've used before; then the usual hints.
    const said = typedCat(low, k), hinted = cats[k].map(c => ({ c, L: Math.max(0, ...[c.name, ...(c.hint || "").split(",")].filter(has).map(h => h.trim().length)) })).filter(x => x.L).sort((a, b) => b.L - a.L)[0]?.c;
    const c = said?.cat ? catOf(k, said.cat) : hinted;
    let merchant = ((p.match(/\b(?:en|at|from)\s+(.+?)(?:\s+(?:ayer|hoy|antier|anteayer|yesterday|today|the day before yesterday))?$/i) || [])[1] || "");
    merchant = merchant.replace(/\s+(?:for|on|in|en|category|cat\.?|para|categor[ií]a|como|de)\s+.*$/i, "").replace(/\s+(?:ayer|hoy|yesterday|today)$/i, "").trim();
    if (c && merchant) { const words = [said?.sub, c.name, c.name.split(/[ &,]/)[0]].filter(w => w && w.length > 3).map(w => w.toLowerCase()); for (const w of words) { const i = merchant.toLowerCase().lastIndexOf(" " + w); if (i > 0 && i + w.length + 1 >= merchant.length - 1) { merchant = merchant.slice(0, i).trim(); break } } }
    if (!merchant && kind === "ingreso" && c) merchant = c.name;
    let cat = c ? c.id : "otros";
    if (!said?.cat && !hinted && merchant && k === "g") { const g = csvGuess({ desc: merchant, cents: -1 }, true, learnedCats()).slice(2); if (g !== "otros") cat = g }
    out.push({ kind, amount: parseFloat(/,\d{3}/.test(m[1]) ? m[1].replace(/,/g, "") : m[1].replace(",", ".")), merchant, category: cat, sub: said?.sub || "", date: when, note: "" });
  }
  return clean(out);
}
async function parseText(t) { return localParse(t) }
async function shrink(file, max = 1400, q = .8) {
  const img = await createImageBitmap(file); let s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  for (let i = 0; i < 5; i++) {
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", q); if (url.length < 750000) return url; s *= .75; q = Math.max(.5, q - .1);
  }
  return c.toDataURL("image/jpeg", .5);
}
// Turns the receipt's text into expense(s): total, store, date, and a category learned from your past entries.
function receiptItems(text) {
  const r = parseReceiptText(text, todayStr());
  const learned = learnedCats();
  let g = csvGuess({ desc: r.merchant || "", cents: -1 }, true, learned).slice(2);
  if (g === "otros") { const g2 = csvGuess({ desc: text.split(/\n/).slice(0, 8).join(" "), cents: -1 }, true, {}).slice(2); if (g2 !== "otros") g = g2 }
  if (g === "vino") g = "super";
  const lines = r.items || [], note = lines.length ? `${lines.length} items: ` + lines.map(x => `${x.name} ${x.price.toFixed(2)}`).join("; ") : "";
  if (!r.total) return { items: [], merchant: r.merchant, date: r.date, cat: g, lines };
  let acc = allAccounts().filter(a => !accInfo(a).closed).find(a => { const d = (a.match(/\b(\d{4})\b/) || [])[1]; return d && new RegExp(`(?<![\\d.,])${d}(?![\\d.,])`).test(text) }) || "";
  if (!acc) { const l4 = (text.match(/(?:[x*#]{3,}|ending\s+(?:in\s+)?)\s*[a-z]*\s*(\d{4})\b/i) || [])[1]; if (l4) { acc = guessAcc(l4, ""); if (acc && accInfo(acc).closed) acc = "" } }
  const base = { kind: "g", merchant: r.merchant, date: r.date, note: note.slice(0, 600), ...(acc ? { account: acc } : {}) };
  const items = [];
  if (r.wine && r.wine < r.total - 0.01) { base.grp = "s" + newId(); items.push({ ...base, amount: +(r.total - r.wine).toFixed(2), cat: g === "otros" ? "super" : g }); items.push({ ...base, amount: r.wine, cat: "vino", note: "wine/spirits: " + lines.filter(x => /wine|vino|pinot|cab|merlot|chard|sauv|malbec|prosecco|champagne|ros|riesling|beer|ipa|vodka|tequila|gin|rum|whisk|bourbon/i.test(x.name)).map(x => `${x.name} ${x.price.toFixed(2)}`).join("; ") }) }
  else items.push({ ...base, amount: r.total, cat: r.wine ? "vino" : g });
  return { items, lines, sub: r.subtotal };
}

/* ---------- review & save ---------- */
function showReview(items, receipt) { pending = items.map(i => ({ account: lastAcc, ...i })); pendingReceipt = receipt || null; drawReview(); setTimeout(() => $("#review").scrollIntoView({ behavior: "smooth", block: "start" }), 60) }
function splitSumText(grp) { const g = pending.filter(q => q.grp === grp), t = g.reduce((a, q) => a + (+q.amount || 0), 0), tot = g[0]?.splitTotal; return `Split into ${g.length} categories · together ${money(Math.round(t * 100))}${tot ? (Math.abs(t - tot) < .005 ? " ✓ matches the original" : ` · the charge was ${money(Math.round(tot * 100))}, ${t < tot ? money(Math.round((tot - t) * 100)) + " still to assign" : money(Math.round((t - tot) * 100)) + " too much"}`) : ""}` }
function drawReview() {
  if (!pending.length) { $("#review").innerHTML = ""; return }
  $("#review").innerHTML = `<p style="margin:16px 0 0;font-weight:800">Does this look right? You can change anything.</p>` +
    (pendingReceipt ? `<img class="thumb" style="margin-top:10px" src="${esc(pendingReceipt)}" alt="Receipt">` : "") +
    (pendingReceipt && receiptLines.length ? `<details class="rlines" open><summary>${receiptLines.length} items read from the receipt · ${money(Math.round(receiptLines.reduce((a, x) => a + x.price, 0) * 100))}</summary><ul>${receiptLines.map(x => `<li><span>${esc(x.name)}</span><b>${x.price.toFixed(2)}</b></li>`).join("")}</ul>${(() => { const t = receiptLines.reduce((a, x) => a + x.price, 0); return receiptSub && Math.abs(t - receiptSub) > .02 ? `<p class="warnline">These add up to ${money(Math.round(t * 100))}, but the receipt's subtotal is ${money(Math.round(receiptSub * 100))}. A price was probably misread; the total above comes from the receipt's TOTAL line.</p>` : receiptSub ? `<p class="okline">✓ Items match the receipt's subtotal.</p>` : "" })()}<p class="muted small">The items are saved in the note.</p></details>` : "") +
    pending.map((p, i) => `<div class="item" data-i="${i}"><label class="full">Type<span class="seg" data-kind="${i}"><button type="button" data-v="g" class="${p.kind === "g" ? "on" : ""}">I spent</button><button type="button" data-v="i" class="${p.kind === "i" ? "on" : ""}">Came in</button></span></label>
 <label>Amount ($)<input type="number" inputmode="decimal" step="0.01" min="0" data-f="amount" value="${esc(p.amount)}"></label>
 <label>Category<select data-f="cat">${catOptions(p.kind, p.cat, true)}</select></label>${p.kind === "g" ? `<label>Detail <span class="muted small">(optional)</span><input data-f="sub" value="${esc(p.sub || "")}" placeholder="e.g. Pillows"></label>` : ""}<label>${p.kind === "i" ? "From where / from whom" : "Where / to whom"}<input data-f="merchant" value="${esc(p.merchant)}"></label>
 <label>Date<input type="date" data-f="date" value="${esc(p.date)}"></label><label>Account<select data-f="account">${accOptions(p.account ?? lastAcc)}</select></label><label>Note<input data-f="note" value="${esc(p.note)}" placeholder="Optional"></label>
 ${(() => { const d = dupOf(p); return d ? `<p class="duphint full">Already in Spendo? <b>${esc(d.merchant || catOf(d.kind, d.cat).name)} ${money(Math.abs(d.cents))}</b> on ${esc(d.date)}${d.account ? " · " + esc(accName(d.account)) : ""}${d.by ? " · added by " + esc(d.by) : ""}. <button class="linkbtn" type="button" data-rm="${i}">Don't add this one</button></p>` : "" })()}<div class="full itemlinks">${p.kind === "g" ? `<button class="linkbtn" type="button" data-split="${i}">＋ Split into another category</button>` : ""}${pending.length > 1 ? `<button class="linkbtn" type="button" data-rm="${i}" style="color:var(--warn)">Remove this one</button>` : ""}</div>${p.grp && pending[i + 1]?.grp !== p.grp ? `<p class="splitsum full" data-g="${esc(p.grp)}">${splitSumText(p.grp)}</p>` : ""}</div>`).join("") +
    `<div class="row savebar"><button class="btn main" id="saveAll" type="button">Save${pending.length > 1 ? " all " + pending.length : ""}</button><button class="btn" id="cancel" type="button">Cancel</button></div>`;
}
$("#review").addEventListener("input", e => { const it = e.target.closest(".item"); if (!it || !e.target.dataset.f) return; const p = pending[+it.dataset.i]; const f = e.target.dataset.f; p[f] = f === "amount" ? parseFloat(e.target.value) || 0 : e.target.value; if (p.grp && ["merchant", "date", "account"].includes(f)) pending.forEach(q => { if (q.grp === p.grp) q[f] = p[f] }) });
$("#review").addEventListener("input", e => { const it = e.target.closest(".item"); const p = it && pending[+it.dataset.i]; if (p?.grp) document.querySelectorAll(`#review .splitsum[data-g="${CSS.escape(p.grp)}"]`).forEach(el => el.textContent = splitSumText(p.grp)) });
$("#review").addEventListener("click", async e => {
  const sg = e.target.closest("[data-kind]");
  if (sg && e.target.dataset.v) { const p = pending[+sg.dataset.kind]; if (p.kind !== e.target.dataset.v) { p.kind = e.target.dataset.v; p.cat = "otros" } drawReview(); return }
  if (e.target.dataset.rm) { pending.splice(+e.target.dataset.rm, 1); drawReview() }
  if (e.target.dataset.split) { const i = +e.target.dataset.split, p = pending[i]; if (!p.grp) { p.grp = "s" + newId(); pending.forEach(q => { if (q.grp === p.grp) q.splitTotal = +p.amount || 0 }); p.splitTotal = +p.amount || 0 } const g = pending.filter(q => q.grp === p.grp), last = pending.lastIndexOf(g[g.length - 1]); const left = Math.max(0, (p.splitTotal || 0) - g.reduce((a, q) => a + (+q.amount || 0), 0)); pending.splice(last + 1, 0, { kind: "g", amount: left ? +left.toFixed(2) : "", merchant: p.merchant, cat: "otros", date: p.date, account: p.account, note: "", src: p.src, grp: p.grp, splitTotal: p.splitTotal }); drawReview(); setTimeout(() => { const el = document.querySelector(`#review .item[data-i="${last + 1}"] [data-f=cat]`); el && el.focus() }, 30); status("Pick the category for each part and how much of the total goes to it.") }
  if (e.target.id === "cancel") { pending = []; pendingReceipt = null; receiptLines = []; drawReview(); status("") }
  if (e.target.id === "saveAll") {
    const ok = pending.filter(p => p.amount > 0); if (!ok.length) { status("Enter the amount."); return }
    e.target.disabled = true; let receiptId = null;
    if (pendingReceipt && ok.some(p => p.kind === "g")) { try { receiptId = "r" + newId(); await store.putReceipt(receiptId, pendingReceipt) } catch (err) { console.warn(err) } }
    let n = 0;
    { const groups = {}; for (const p of ok) if (p.grp && p.kind === "g") (groups[p.grp] ||= []).push(p);
      for (const [g, ps] of Object.entries(groups)) if (ps.length > 1) { const first = ps[0], tot = ps.reduce((a, q) => a + Math.round(q.amount * 100), 0); const big = ps.slice().sort((a, b) => b.amount - a.amount)[0]; first._splits = ps.map(q => ({ cat: q.cat, cents: Math.round(q.amount * 100), ...(q.sub ? { sub: String(q.sub).trim() } : {}) })); first._tot = tot; first._cat = big.cat; ps.slice(1).forEach(q => q._skip = 1) } }
    for (const p of ok) { if (p._skip) continue; if (p._splits) { await saveItem("g", { cents: p._tot, merchant: p.merchant.trim(), cat: p._cat, date: p.date || todayStr(), note: (p.note || "").trim(), account: p.account || "", receipt: receiptId, src: p.src || "texto", splits: p._splits }); n++; continue }
      await saveItem(p.kind, { cents: Math.round(p.amount * 100), merchant: p.merchant.trim(), cat: p.cat, date: p.date || todayStr(), note: (p.note || "").trim(), account: p.account || "", receipt: p.kind === "g" ? receiptId : null, src: p.src || "texto", ...(p.sub && p.kind === "g" ? { sub: String(p.sub).trim() } : {}) }); n++ }
    const la = ok[ok.length - 1].account || ""; if (la !== lastAcc) { lastAcc = la; store.setMeta("lastAcc", la).catch(() => { }) }
    pending = []; pendingReceipt = null; receiptLines = []; drawReview(); $("#txt").value = ""; status(n > 1 ? `Rawr! Saved ${n} entries.` : "Rawr! Saved."); syncNow(true); gulp(); setTimeout(() => status(""), 3500);
  }
});
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + (deviceId || "").slice(0, 4);
async function saveItem(k, d, id) {
  const e = { ...d, kind: k, y: +d.date.slice(0, 4), updated: new Date().toISOString(), by: me, deleted: false }; if (!e.created) e.created = e.updated; e.id = id || newId();
  try { await store.putItem(e); allItems.set(e.id, e); rebuild(); return true }
  catch (err) { console.warn(err); status("Couldn't save on this phone."); return false }
}
async function removeItem(k, id) {
  const x = allItems.get(id); if (!x) return;
  const t = { ...x, deleted: true, updated: new Date().toISOString(), by: me };
  try { await store.putItem(t); allItems.set(id, t); rebuild() } catch (e) { console.warn(e) }
}
function rebuild() { detailMap = null; setTimeout(() => { try { paintCsvNote() } catch { } }, 0);
  const g = [], i = [];
  const cap = [];
  for (const x of allItems.values()) if (!x.deleted && x.y === year) (x.kind === "i" ? (CAPITAL.has(x.cat) ? cap : i) : g).push(...parts(x));
  data.g = g.sort(byDate); data.i = i.sort(byDate); data.cap = cap.sort(byDate); render();
}

/* ---------- capture buttons ---------- */
let usedVoice = false;
// Moving your own money is not spending: transfers, card payments and investments are never expenses.
function notExpense(t) {
  const d = t.toLowerCase();
  if (/\bi ?-?bonds?\b|savings bond|treasury ?direct|\bcds?\b|certificate of deposit|money market|brokerage|bought (stock|shares|etf)|invest(ed|ment)?\b/.test(d)) return "That's an investment, not an expense, so I didn't add it here. Add it in the Invested tab so it shows with your CDs.";
  if (/(\bpaid|\bpay|\bpayment|pagu[eé]|\bpago|\babono)[^.]*\b(credit ?card|card|tarjeta|visa|citi|chase|amex|discover|double cash)\b|\b(credit ?card|tarjeta) (payment|pago)|autopay/.test(d)) return "Paying a credit card isn't an expense: the purchases on the card already count, one by one. I didn't add it, so nothing is counted twice.";
  if (/\btransfer(red|ring)?\b|transferí|transferencia|moved? (money|\$?\d)|pas[eé] (dinero|plata)|\bfrom (my )?(checking|savings|dcu|fidelity|x money)\b.*\bto\b|\bto (my )?(savings|checking)\b/.test(d)) return "That's a transfer between your own accounts, not an expense, so I didn't add it. Your money just changed places.";
  return "";
}
async function go() {
  const t = $("#txt").value.trim(); if (!t) { $("#txt").focus(); status("Type or say what you spent or what came in."); return }
  const nx = notExpense(t);
  if (nx) { status(nx); return }
  const items = await parseText(t);
  if (!items.length) { status('I couldn\'t find an amount. Try: "Spent $50 at Whole Foods".'); return }
  status(""); showReview(items.map(i => ({ ...i, src: "texto" })));
}
$("#go").onclick = go;
$("#txt").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go() } });
$("#manual").onclick = () => { status(""); showReview([{ kind: "g", amount: "", merchant: "", cat: "otros", date: todayStr(), note: "", src: "manual" }]) };
/* ---------- Speak: talk and Spendo writes it down ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, listening = false, micLang = "en-US";
store.getMeta("micLang").then(v => { if (v) micLang = v; paintLang() });
function paintLang() { const es = micLang.startsWith("es"); $("#micLangL").textContent = es ? "Español" : "English"; $("#micLang").textContent = es ? "switch to English" : "cambiar a Español" }
$("#micLang").onclick = () => { micLang = micLang.startsWith("es") ? "en-US" : "es-US"; store.setMeta("micLang", micLang); paintLang() };
function micUI(on) { listening = on; $("#mic").classList.toggle("rec", on); $("#micL").textContent = on ? "Listening… tap to stop" : "Speak" }
$("#mic").onclick = () => {
  if (!SR) { $("#micLangRow").hidden = true; $("#micHint").hidden = false; $("#txt").focus(); return }
  if (listening && rec) { rec.stop(); return }
  rec = new SR(); rec.lang = micLang; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  const before = $("#txt").value.trim(); let finalTxt = "", gotSomething = false, failed = false;
  rec.onstart = () => { micUI(true); status(micLang.startsWith("es") ? "Te escucho… di por ejemplo \"Gasté 50 dólares en Whole Foods\"." : "Listening… say, for example, \"Spent 50 dollars at Whole Foods\".") };
  rec.onresult = e => { let interim = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) finalTxt += t; else interim += t } gotSomething = true; $("#txt").value = [before, (finalTxt + " " + interim).trim()].filter(Boolean).join(" ") };
  rec.onerror = e => { micUI(false); failed = true; const m = { "not-allowed": "Spendo isn't allowed to use the microphone. Tap the lock or ⓘ next to the address (or in the app: long-press the Spendo icon › App info › Permissions) and allow the Microphone.", "service-not-allowed": "Spendo isn't allowed to use the microphone. Allow it in the phone's settings for Chrome.", "no-speech": "I didn't hear anything. Tap Speak and try again.", "audio-capture": "No microphone found.", "network": "Speaking needs internet. You can type it instead." }[e.error]; if (m) status(m) };
  rec.onend = () => { micUI(false); if (gotSomething && finalTxt.trim()) go(); else if (!gotSomething && !failed) status("I didn't hear anything. Tap Speak and try again.") };
  try { rec.start() } catch (err) { micUI(false); status("Couldn't start the microphone. Try again.") }
};
/* ---------- receipt photos: one or several parts, joined into one picture ---------- */
let shots = [], receiptLines = [], receiptSub = 0;
const drawShots = () => {
  $("#shots").hidden = !shots.length;
  $("#shotRow").innerHTML = shots.map((u, i) => `<figure class="shot"><img src="${esc(u.view)}" alt="Part ${i + 1}"><figcaption>Part ${i + 1}</figcaption><button type="button" class="shotX" data-i="${i}" aria-label="Remove part ${i + 1}">×</button></figure>`).join("");
  $("#shotReadL").textContent = shots.length > 1 ? `Read receipt (${shots.length} parts)` : "Read receipt";
};
async function addShots(files) {
  for (const f of files) {
    try {
      if (f.type === "application/pdf" || /\.pdf$/i.test(f.name || "")) { status("Opening the PDF…"); for (const p of await readPdf(f)) shots.push({ view: p.view, ocr: null, text: p.text }); continue }
      if (f.type && !f.type.startsWith("image/")) { status("That file isn't a photo or a PDF."); continue }
      status("Getting the photo ready…"); shots.push({ view: await shrink(f, 1800, .85), ocr: await prepForOcr(f).catch(() => null) });
    } catch (e) { console.warn(e); status("Couldn't open that file.") }
  }
  drawShots(); if (shots.length) { status(""); $("#shots").scrollIntoView({ block: "nearest", behavior: "smooth" }) }
}
$("#cam").onclick = () => $("#file").click();
$("#shotAdd").onclick = () => $("#file").click();
$("#shotGal").onclick = () => $("#fileGal").click();
preloadPhotos();
$("#upFiles").onclick = () => $("#fileGal").click();
// On phones the Upload button already reaches Google Photos and Drive; the direct Google Photos window is for the computer.

let picking = false;
$("#pickPhotos").onclick = async () => {
  if (picking) return;
  if (!navigator.onLine) { status("Google Photos needs internet."); return }
  if (!photosReady()) {
    status("Connecting to Google Photos…");
    try { await photosSignIn() } catch (e) { status(e.message === "popup_closed" ? "" : "Couldn't connect to Google Photos. Try again."); return }
    $("#pickPhotosL").textContent = "Open Google Photos"; $("#pickPhotos").classList.add("ready");
    status("Connected. Tap \"Open Google Photos\" to choose up to 3 photos."); return;
  }
  picking = true;
  try {
    const blobs = await pickFromPhotos(m => status(m), 3);
    if (!blobs.length) status("No photos were chosen."); else await addShots(blobs);
  } catch (e) { console.warn(e); status(e.message === "timeout" ? "Google Photos closed without a choice. Try again." : e.message === "expired" ? "Tap again to reconnect to Google Photos." : "Couldn't bring the photos from Google Photos. Try again, or use the phone gallery.") }
  picking = false; $("#pickPhotosL").textContent = "Choose from Google Photos (up to 3)"; $("#pickPhotos").classList.remove("ready");
};
$("#shotCancel").onclick = () => { shots = []; drawShots(); status("") };
$("#shotRow").addEventListener("click", e => { const b = e.target.closest(".shotX"); if (b) { shots.splice(+b.dataset.i, 1); drawShots() } });
$("#file").onchange = e => { const f = [...e.target.files]; e.target.value = ""; if (f.length) addShots(f) };
$("#fileGal").onchange = e => { const f = [...e.target.files]; e.target.value = ""; if (f.length) addShots(f) };
// Join the parts top to bottom into one image (what gets saved with the expense).
async function stitch(urls) {
  const imgs = await Promise.all(urls.map(u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u })));
  let W = Math.min(1000, Math.max(...imgs.map(i => i.width))), H = imgs.reduce((h, i) => h + Math.round(i.height * W / i.width), 0);
  const MAXH = 9000; if (H > MAXH) { W = Math.round(W * MAXH / H); H = imgs.reduce((h, i) => h + Math.round(i.height * W / i.width), 0) }
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  let y = 0; for (const i of imgs) { const h = Math.round(i.height * W / i.width); g.drawImage(i, 0, y, W, h); y += h }
  for (let q = .8; q >= .4; q -= .1) { const u = c.toDataURL("image/jpeg", q); if (u.length < 900000) return u }
  const s = document.createElement("canvas"); s.width = Math.round(W * .7); s.height = Math.round(H * .7); s.getContext("2d").drawImage(c, 0, 0, s.width, s.height); return s.toDataURL("image/jpeg", .6);
}
// Drop lines repeated at the top of a part because the photos overlap.
function joinTexts(texts) {
  const norm = l => l.toLowerCase().replace(/[^a-z0-9.]/g, "");
  let out = [];
  for (const t of texts) {
    let lines = t.split(/\n/).filter(l => l.trim());
    if (out.length) { const tail = new Set(out.slice(-25).map(norm).filter(x => x.length > 3)); let k = 0; while (k < Math.min(lines.length, 25) && (tail.has(norm(lines[k])) || norm(lines[k]).length <= 3)) k++; lines = lines.slice(k) }
    out = out.concat(lines);
  }
  return out.join("\n");
}
$("#shotRead").onclick = async () => {
  if (!shots.length) return; const parts = shots.slice(), n = parts.length;
  $("#shotRead").disabled = true; let texts = [], url = null;
  try {
    const lbl = i => n > 1 ? `part ${i + 1} of ${n}` : "your receipt";
    for (let i = 0; i < n; i++) texts.push(parts[i].text && parts[i].text.length > 20 ? parts[i].text : await ocr(parts[i].ocr || parts[i].view, p => status(`Nom nom… reading ${lbl(i)} ${Math.round(p * 100)}%`)));
    // If the items don't add up to the subtotal (or no total was found), read the plain photos too and keep the better reading.
    const score = ts => { const r = parseReceiptText(joinTexts(ts), todayStr()), sum = (r.items || []).reduce((a, x) => a + x.price, 0), ref = r.subtotal || r.total; return !r.total ? 1e6 : Math.abs(sum - ref) - (r.date !== todayStr() ? .01 : 0) };
    const s1 = score(texts);
    if (s1 > .05 && parts.some(p => p.ocr && !p.text)) { const t2 = []; for (let i = 0; i < n; i++) t2.push(await ocr(parts[i].view, p => status(`Double-checking ${lbl(i)} ${Math.round(p * 100)}%`))); if (score(t2) < s1) texts = t2 }
  } catch (err) { console.warn(err) }
  try { url = n > 1 ? await stitch(parts.map(p => p.view)) : parts[0].view } catch { url = parts[0].view }
  try { if (localStorage.getItem("spendoDebug")) console.log("SPENDO_OCR " + JSON.stringify(texts)) } catch { }
  let r = { items: [] }; try { r = receiptItems(joinTexts(texts)) } catch (err) { console.warn(err) }
  receiptLines = r.lines || []; receiptSub = r.sub || 0;
  shots = []; drawShots(); $("#shotRead").disabled = false;
  let items = r.items;
  if (!items.length) { status(`I couldn't find the total. Type it below; the ${n > 1 ? "joined photo is" : "photo is"} saved anyway.`); items = [{ kind: "g", amount: "", merchant: r.merchant || "", cat: r.cat || "otros", date: r.date || todayStr(), note: "" }] }
  else status(`Check the total${items.length > 1 ? "s" : ""} and category before saving.${n > 1 ? ` ${n} photos joined into one.` : ""}`);
  showReview(items.map(i => ({ ...i, src: "foto" })), url);
};

/* ---------- lists, dialog, categories, family ---------- */
["#recent", "#all"].forEach(s => $(s).addEventListener("click", e => { const li = e.target.closest("li[data-id]"); if (li) openEdit(li.dataset.k, li.dataset.id) }));
document.querySelectorAll("#bars,#ibars").forEach(b => b.addEventListener("click", e => { const x = e.target.closest("[data-cat]"); if (!x) return; fKind = x.dataset.k; location.hash = "activity"; setTimeout(() => { render(); $("#fCat").value = x.dataset.cat; render() }, 0) }));
$("#fKind").addEventListener("click", e => { if (e.target.dataset.k == null) return; fKind = e.target.dataset.k; $("#fCat").value = ""; render() });
{ let t = 0; ["#q", "#fCat", "#fMonth", "#fAcc"].forEach(s => $(s).addEventListener("input", () => { clearTimeout(t); t = setTimeout(renderActivity, s === "#q" ? 160 : 0) })) }
$("#pMonth").addEventListener("change", e => { pieMonth = e.target.value; renderMonthPie() });
$("#yearSel").addEventListener("change", e => { year = +e.target.value; rebuild() });
$("#vYear").addEventListener("change", e => { year = +e.target.value; rebuild() });
function openEdit(k, id) {
  id = baseId(id);
  const x = (allItems.get(id) && !allItems.get(id).deleted && allItems.get(id).splits ? allItems.get(id) : null) || data[k].find(e => e.id === id) || (allItems.get(id) && !allItems.get(id).deleted ? allItems.get(id) : null); if (!x) return; let nk = k;
  const draw = () => {
    $("#dlgBody").innerHTML = `<h2>Edit</h2><div class="item" style="border:0;padding:0"><label class="full">Type<span class="seg" id="eK"><button type="button" data-v="g" class="${nk === "g" ? "on" : ""}">Expense</button><button type="button" data-v="i" class="${nk === "i" ? "on" : ""}">Income</button></span></label>
 <label>Amount ($)<input type="number" step="0.01" id="eA" value="${(x.cents / 100).toFixed(2)}"></label><label>Category<select id="eC">${catOptions(nk, nk === k ? catOf(k, x.cat).id : "otros", true)}</select></label><label>Detail <span class="muted small">(optional)</span><input id="eSub" list="eSubL" maxlength="60" placeholder="e.g. Kitchen supplies" value="${esc(subOf(x))}"><datalist id="eSubL"></datalist></label>
 <label>${nk === "i" ? "From where" : "Where / to whom"}<input id="eM" value="${esc(x.merchant)}"></label><label>Date<input type="date" id="eD" value="${esc(x.date)}"></label><label>Account<select id="eAcc">${accOptions(accName(x.account))}</select></label><label>Note<input id="eN" value="${esc(x.note)}"></label></div>
 <div id="eSplit" class="esplit"></div><div id="eR"></div>
 <div class="row"><button class="btn main" id="eS" type="button">Save</button><button class="btn" id="eX" type="button">Close</button><button class="btn warn" id="eDel" type="button" style="margin-left:auto">Delete</button></div>`;
    if (x.receipt) { $("#eR").innerHTML = '<p class="muted">Loading receipt…</p>'; store.getReceipt(x.receipt).then(u => { const r = $("#eR"); if (!r) return; r.innerHTML = ""; if (u && u.startsWith("data:image/")) { const im = new Image(); im.src = u; im.alt = "Recibo"; r.append(im) } }).catch(() => { }) }
    const fillSubs = () => { $("#eSubL").innerHTML = subs($("#eC").value).map(v => `<option value="${esc(v)}">`).join("") }; fillSubs(); $("#eC").onchange = fillSubs;
    $("#eK").onclick = ev => { if (ev.target.dataset.v && ev.target.dataset.v !== nk) { nk = ev.target.dataset.v; draw() } };
    $("#eX").onclick = () => $("#dlg").close();
    $("#eS").onclick = async () => {
      const a = parseFloat($("#eA").value); if (!a || !isFinite(a)) return; const { id: _, ...rest } = x;
      const d = { ...rest, cents: Math.round(a * 100), cat: $("#eC").value, merchant: $("#eM").value.trim(), date: $("#eD").value || x.date, note: $("#eN").value.trim(), account: $("#eAcc").value, sub: $("#eSub").value.trim() };
      if (x.splits?.length > 1 && nk === "g") { d.cat = x.cat; d.sub = ""; const diff = d.cents - x.cents; if (diff) { const sp = x.splits.map(t => ({ ...t })), big = sp.reduce((m, t) => t.cents > m.cents ? t : m, sp[0]); if (big.cents + diff > 0) { big.cents += diff; d.splits = sp; toast(`Split updated: ${catOf("g", big.cat).name} changed by ${money(diff)}.`) } else delete d.splits } }
      else if (nk !== "g") delete d.splits;
      if (nk === k) await saveItem(k, d, x.id); else if (await saveItem(nk, d, x.id)) await removeItem(k, x.id); $("#dlg").close();
    };
    if (nk === "g" && k === "g") {
      // legacy: parts saved as separate entries sharing a grp id
      const legacy = x.grp ? [...allItems.values()].filter(y => !y.deleted && y.grp === x.grp && y.kind === "g") : [];
      if (legacy.length > 1) { $("#eSplit").innerHTML = `<button class="btn" type="button" id="eSplitEd">Change the split</button>`; $("#eSplitEd").onclick = async () => { await mergeGroup(x.grp); openEdit("g", legacy.sort((a, b) => (a.created || "").localeCompare(b.created || ""))[0].id) } }
      else if (x.splits?.length > 1) {
        $("#eSplit").innerHTML = `<div class="splitbox"><b>Split into ${x.splits.length} categories · ${money(x.cents)}</b><ul>${parts(x).map(y => `<li><span>${esc(catLabel(y))}</span><b>${money(y.cents)}</b></li>`).join("")}</ul><div class="row"><button class="btn" type="button" id="eSplitEd">Change the split</button><button class="linkbtn" type="button" id="eUnsplit">Undo split</button></div></div>`;
        $("#eC").closest("label").hidden = true; $("#eSub").closest("label").hidden = true;
        $("#eSplitEd").onclick = () => splitEditor(x);
        $("#eUnsplit").onclick = async () => { const big = x.splits.reduce((m, t) => t.cents > m.cents ? t : m, x.splits[0]); const { id: _, splits: __, ...base } = x; await saveItem("g", { ...base, cat: big.cat, sub: big.sub || "" }, x.id); $("#dlg").close(); toast("Back to one category: " + catOf("g", big.cat).name) };
      } else { $("#eSplit").innerHTML = `<button class="btn" type="button" id="eSplitEd">Split into categories</button>`; $("#eSplitEd").onclick = () => splitEditor(x) }
    }
    $("#eDel").onclick = async () => { $("#dlg").close(); const { id: _, ...rest } = x; await removeItem(k, x.id); toast("Deleted", () => saveItem(k, rest, x.id)) };
  };
  draw(); $("#dlg").showModal();
}
// Split one purchase into several categories: it stays ONE transaction, with a line per category.
function splitEditor(x) {
  const tot = x.cents;
  let rows = x.splits?.length > 1 ? x.splits.map(t => ({ cat: t.cat, amt: (t.cents / 100).toFixed(2), sub: t.sub || "" })) : [{ cat: x.cat, amt: (x.cents / 100).toFixed(2), sub: subOf(x) || "" }];
  if (rows.length === 1) rows.push({ cat: "otros", amt: "", sub: "" });
  const left = () => tot - rows.reduce((a, r) => a + Math.round((parseFloat(r.amt) || 0) * 100), 0);
  const leftTxt = l => l === 0 ? "✓ Adds up to " + money(tot) : l > 0 ? money(l) + " still to assign" : money(-l) + " too much";
  const paint = () => {
    const l = left();
    $("#dlgBody").innerHTML = `<h2>Split ${esc(x.merchant || "this purchase")}</h2><p class="muted">One purchase of ${money(tot)} on ${esc(x.date)}. Put each part in its category; the parts must add up to ${money(tot)}.</p>
    <div class="splitrows">${rows.map((r, i) => `<div class="srow" data-i="${i}"><select data-s="cat" aria-label="Category">${catOptions("g", r.cat, true)}</select><input data-s="sub" value="${esc(r.sub)}" placeholder="Detail (optional)" maxlength="60"><input data-s="amt" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(r.amt)}" placeholder="0.00" aria-label="Amount"><button type="button" class="taxbtn" data-tax="${i}" title="Add Massachusetts sales tax (6.25%)">+ MA tax</button>${rows.length > 2 ? `<button type="button" class="srx" data-x="${i}" aria-label="Remove">×</button>` : ""}</div>`).join("")}</div>
    <button class="linkbtn" type="button" id="sAdd">＋ Add another category</button>
    <p class="splitleft ${l === 0 ? "ok" : "bad"}" id="splitLeft">${leftTxt(l)}</p>
    <div class="row"><button class="btn main" id="sSave" type="button" ${l === 0 ? "" : "disabled"}>Save split</button><button class="btn" id="sBack" type="button">Back</button></div>`;
    const body = $("#dlgBody");
    body.oninput = e => { const r = e.target.closest(".srow"); if (!r) return; rows[+r.dataset.i][e.target.dataset.s] = e.target.value; const l = left(), el = $("#splitLeft"); el.className = "splitleft " + (l === 0 ? "ok" : "bad"); el.textContent = leftTxt(l); $("#sSave").disabled = l !== 0 };
    body.onchange = e => { const r = e.target.closest(".srow"); if (r) rows[+r.dataset.i][e.target.dataset.s] = e.target.value };
    $("#sAdd").onclick = () => { const l = left(); rows.push({ cat: "otros", amt: l > 0 ? (l / 100).toFixed(2) : "", sub: "" }); paint() };
    body.querySelectorAll("[data-x]").forEach(b => b.onclick = () => { rows.splice(+b.dataset.x, 1); paint() });
    body.querySelectorAll("[data-tax]").forEach(b => b.onclick = () => { const r = rows[+b.dataset.tax], v = parseFloat(r.amt) || 0; if (!v) return; r.amt = (Math.round(v * 1.0625 * 100) / 100).toFixed(2); paint(); toast(`${money(Math.round(v * 100))} + 6.25% MA tax = ${money(Math.round(v * 106.25))}`) });
    $("#sBack").onclick = () => { body.oninput = body.onchange = null; openEdit("g", x.id) };
    $("#sSave").onclick = async () => {
      const ps = rows.filter(r => Math.round((parseFloat(r.amt) || 0) * 100) > 0).map(r => ({ cat: r.cat, cents: Math.round(parseFloat(r.amt) * 100), ...(r.sub.trim() ? { sub: r.sub.trim() } : {}) }));
      if (left() !== 0 || !ps.length) return;
      const { id: _, splits: __, grp: ___, ...base } = allItems.get(x.id) || x, big = ps.reduce((m, t) => t.cents > m.cents ? t : m, ps[0]);
      const d = ps.length > 1 ? { ...base, cat: big.cat, sub: "", splits: ps } : { ...base, cat: ps[0].cat, sub: ps[0].sub || "" };
      await saveItem("g", d, x.id); body.oninput = body.onchange = null; $("#dlg").close(); toast(ps.length > 1 ? `Split into ${ps.length} categories.` : "Saved.");
    };
  };
  paint();
}
// Older splits were separate entries sharing a grp id: join them into one transaction with split lines.
async function mergeGroup(g) {
  const ps = [...allItems.values()].filter(y => !y.deleted && y.grp === g && y.kind === "g").sort((a, b) => (a.created || "").localeCompare(b.created || ""));
  if (ps.length < 2) return; const now = new Date().toISOString(), first = ps[0], big = ps.reduce((m, t) => t.cents > m.cents ? t : m, ps[0]);
  const { grp: _, sub: __, ...base } = first;
  const one = { ...base, cents: ps.reduce((a, t) => a + t.cents, 0), cat: big.cat, splits: ps.map(t => ({ cat: t.cat, cents: t.cents, ...(subOf(t) ? { sub: subOf(t) } : {}) })), note: ps.map(t => t.note).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · ").slice(0, 200), updated: now };
  const gone = ps.slice(1).map(t => ({ ...t, deleted: true, updated: now }));
  await store.putItems([one, ...gone]); [one, ...gone].forEach(t => allItems.set(t.id, t));
}
async function mergeAllGroups() { if (await store.getMeta("splitV2")) return; const gs = new Set([...allItems.values()].filter(x => !x.deleted && x.grp && x.kind === "g").map(x => x.grp)); for (const g of gs) await mergeGroup(g); await store.setMeta("splitV2", 1); if (gs.size) rebuild() }
// "＋ New category…" in any category list: make it right there, under a main category.
document.addEventListener("change", e => {
  const sel = e.target; if (sel.tagName !== "SELECT" || sel.value !== "__new") return;
  const prev = sel.dataset.prev || "otros"; sel.value = prev;
  if (sel.nextElementSibling?.classList.contains("newcat")) return;
  const box = document.createElement("div"); box.className = "newcat";
  box.innerHTML = `<input class="ncName" placeholder="New category name, e.g. Bedding" maxlength="40"><select class="ncGrp" aria-label="Main category">${GROUPS.filter(g => g.id !== "other").map(g => `<option value="${g.id}">Under ${esc(g.name)}</option>`).join("")}<option value="">On its own</option></select><div class="ncBtns"><button type="button" class="btn main ncAdd">Add</button><button type="button" class="btn ncX">Cancel</button></div>`;
  sel.after(box); box.querySelector(".ncName").focus();
  box.querySelector(".ncX").onclick = () => box.remove();
  box.querySelector(".ncAdd").onclick = () => {
    const name = box.querySelector(".ncName").value.trim(); if (!name) { box.querySelector(".ncName").focus(); return }
    let c = cats.g.find(c => c.name.toLowerCase() === name.toLowerCase());
    if (!c) { const gid = box.querySelector(".ncGrp").value, g = GROUPS.find(g => g.id === gid); let id = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cat"; while (cats.g.some(c => c.id === id)) id += "-2"; c = { id, name, hint: name.toLowerCase(), color: g ? g.color : "#94a3b8", ...(gid ? { group: gid } : {}) }; const i = cats.g.findIndex(x => x.id === "otros"); cats.g.splice(i < 0 ? cats.g.length : i, 0, c); saveCats(false) }
    document.querySelectorAll("select").forEach(s => { if (s.querySelector('option[value="__new"]')) { const v = s === sel ? c.id : s.value; s.innerHTML = catOptions("g", v, true); s.value = v; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })) } });
    box.remove(); toast(`Added "${name}"` + (c.group ? ` under ${GROUPS.find(g => g.id === c.group).name}` : ""));
  };
}, true);
document.addEventListener("focusin", e => { if (e.target.tagName === "SELECT" && e.target.value !== "__new") e.target.dataset.prev = e.target.value });
function gulp() { const g = $("#gulp"); if (!g) return; g.classList.remove("play"); void g.offsetWidth; g.classList.add("play") }
let tt; function toast(t, undo) { $("#toastT").textContent = t; $("#toastB").hidden = !undo; $("#toast").classList.add("show"); $("#toastB").onclick = () => { undo && undo(); $("#toast").classList.remove("show") }; clearTimeout(tt); tt = setTimeout(() => $("#toast").classList.remove("show"), 6000) }
$("#csv").onclick = async () => {
  const rows = [["Date", "Type", "Where / from", "Category", "Amount", "Account", "Note"]].concat(filtered().map(e => [e.date, KN[e.kind], e.merchant, catOf(e.kind, e.cat).name, (e.cents / 100).toFixed(2), accName(e.account), e.note]));
  const t = rows.map(r => r.map(v => '"' + String(v ?? "").replace(/"/g, '""') + '"').join(",")).join("\n");
  try { await navigator.clipboard.writeText(t); toast("Copied. Paste it into Excel or Sheets.") } catch { toast("Couldn't copy.") }
};
let catTimer;
function saveCats(now = true) {
  if (now) render(); clearTimeout(catTimer);
  catTimer = setTimeout(() => { settingsUpdated = new Date().toISOString(); store.setMeta("settings", { categories: cats.g, incomeCats: cats.i, accounts, updated: settingsUpdated }).catch(() => status("Couldn't save the categories.")) }, now ? 0 : 600);
}
document.querySelectorAll("[id^=catList-]").forEach(el => {
  el.addEventListener("input", e => { const r = e.target.closest(".cr"); if (!r || !e.target.dataset.f) return; cats[r.dataset.k][+r.dataset.i][e.target.dataset.f] = e.target.value; saveCats(false) });
  el.addEventListener("click", e => {
    const r = e.target.closest(".cr"); if (!r) return; const L = cats[r.dataset.k], c = L[+r.dataset.i];
    if (e.target.dataset.act === "color") { c.color = COLORS[(COLORS.indexOf(c.color) + 1) % COLORS.length]; saveCats() }
    if (e.target.dataset.act === "del") { L.splice(+r.dataset.i, 1); saveCats() }
  });
});
document.querySelectorAll("[data-add]").forEach(b => b.onclick = () => {
  const k = b.dataset.add, inp = $("#newCat-" + k), n = inp.value.trim(); if (!n) return;
  let id = n.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cat"; while (cats[k].some(c => c.id === id)) id += "-2";
  const i = cats[k].findIndex(c => c.id === "otros"); cats[k].splice(i < 0 ? cats[k].length : i, 0, { id, name: n, hint: "", color: COLORS[cats[k].length % COLORS.length] }); inp.value = ""; saveCats();
});
$("#addAcc").onclick = () => { const n = $("#newAcc").value.trim().slice(0, 60); if (!n) return; if (!accounts.includes(n)) accounts.push(n); $("#newAcc").value = ""; saveCats() };
$("#mSee").onclick = () => { fKind = ""; $("#fMonth").value = ""; $("#q").value = ""; $("#fAcc").value = ""; location.hash = "activity"; setTimeout(() => { render(); $("#fCat").value = "any:mami"; render() }, 0); scrollTo(0, 0) };
$("#accGroups").addEventListener("click", e => {
  if (e.target.dataset.bal) { balEdit = balEdit === e.target.dataset.bal ? "" : e.target.dataset.bal; render(); return }
  if (e.target.dataset.balsave) { const a = e.target.dataset.balsave, v = Math.round(parseFloat(e.target.parentNode.querySelector("input").value) * 100); if (!isNaN(v)) { const n = new Date(); balances[a] = { cents: v, asOf: new Date(n.getTime() - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), updated: n.toISOString() }; store.setMeta("balances", balances).catch(() => { }) } balEdit = ""; render(); return }
  if (e.target.closest(".bedit")) return;
  const x = e.target.closest("[data-acc]"); if (!x) return; fKind = ""; $("#fCat").value = ""; $("#fMonth").value = ""; $("#q").value = ""; $("#fAcc").value = x.dataset.acc; location.hash = "activity"; scrollTo(0, 0) });
$("#accList").addEventListener("click", e => { const a = e.target.dataset.delacc; if (!a) return; accounts = accounts.filter(x => x !== a); saveCats() });

/* ---------- Simplifi import ---------- */
let sfData = [], sfOver = {};
const hasCat = r => r.cat && r.cat !== "NA" && r.cat !== "Uncategorized";
const sfCatOf = r => { const d = sfDefault(r.cat, r.payee, r.excl); return hasCat(r) && d && (r.cat in sfOver) ? sfOver[r.cat] : d };
$("#impPick").onclick = () => $("#impFile").click();
$("#accUpload").onclick = () => { location.hash = "#settings"; setTimeout(() => { $("#impPick").scrollIntoView({ block: "center" }); $("#impFile").click() }, 50) };
$("#impFile").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  const text = await f.text(); const head = text.slice(0, 400).toLowerCase();
  // keep a copy in Drive › Spendosaurus App › Banking CSV Files
  keepCsvInDrive(f.name, text).then(r => { const m = r.saved?.length ? `Saved a copy in Google Drive as "${r.saved[r.saved.length - 1]}".` : r.off ? "" : "A copy will be saved in Google Drive on the next sync."; if (m) { $("#impNote").textContent = m; $("#impNote").hidden = false } }).catch(() => { });
  if (/payee/.test(head) && /category/.test(head) && /exclusion|reviewed/.test(head)) { try { sfData = sfRows(text); sfOver = {}; csvState = null; drawImport(); return } catch { } }
  try { const r = readBankCSV(text, f.name); csvState = { ...r, name: f.name, acc: guessAcc(f.name, r.fmt), from: `${new Date().getFullYear()}-01-01`, over: {} }; drawCsv() }
  catch { $("#impStatus").textContent = "I couldn't read that file. Download it from your bank as CSV (not PDF or Excel) and try again."; $("#impStatus").classList.add("show"); $("#impOut").innerHTML = "" }
};

/* ---------- any bank / card CSV ---------- */
let csvState = null;
function guessAcc(name, fmt) {
  const n = name.toLowerCase(), A = allAccounts();
  const pick = re => A.find(a => re.test(a)) || "";
  return /7592/.test(n) ? pick(/7592/) : /2865/.test(n) ? pick(/2865/) : /costco/.test(n) ? pick(/costco/i) : /chase|2513/.test(n) || fmt === "Chase card" ? pick(/chase/i) : /8903/.test(n) ? pick(/8903/) : /dcu.*sav/.test(n) ? pick(/dcu.*sav/i) : /dcu/.test(n) ? pick(/dcu.*check/i) : /xmoney|x money/.test(n) ? pick(/x money/i) : /fidelity/.test(n) || fmt === "Fidelity" ? pick(/fidelity cash/i) : "";
}
function learnedCats() { const m = {}; for (const x of allItems.values()) { if (x.deleted || x.kind !== "g" || !x.merchant) continue; const k = mkey(x.merchant); if (!k) continue; (m[k] = m[k] || {})[x.cat] = (m[k][x.cat] || 0) + 1 } const best = {}; for (const [k, c] of Object.entries(m)) best[k] = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; return best }
function csvGuess(row, isCard, learned) {
  const d = row.desc.toLowerCase();
  if (row.cents > 0 && !isCard) {
    if (/berenice|medina gomez|mami/.test(d)) return "i:mami";
    if (/payroll|salary|paycheck|direct dep/.test(d)) return "i:salario";
    if (/dividend|interest|cash back|reward/.test(d)) return "i:intereses";
    if (/bonus/.test(d)) return "i:bonos";
    return "i:otros";
  }
  const k = mkey(row.desc); if (learned[k]) return "g:" + learned[k];
  const BUILTIN = [[/cost plus drug|prescription|\brx\b|pharmacy rx/, "rx"], [/bmw ?(bank|financial|fs)|bmwfs|mini financial|auto loan|car loan/, "car-payment"], [/e-?z ?pass|\btolls?\b|fastrak|sunpass|mass ?dot toll/, "tolls"], [/speedway|shell|mobil|sunoco|exxon|citgo|gulf|chevron|\bbp\b|marathon|costco gas|7-eleven|wawa|irving|fuel|gasoline/, "fuel"], [/parking|\bprk\b|garage|pspt|laz parking|spothero|parkmobile/, "parking"], [/fast ?lane|uber|lyft|car wash|hertz|avis|enterprise rent/, "carro"], [/cvs|walgreens|rite aid|pharmacy|cost plus drug|optum|doctor|medical|clinic|dental/, "salud"], [/whole ?f|trader joe|market basket|wegmans|hannaford|stop ?& ?shop|star market|aldi|publix|costco whse|wilson farm/, "super"], [/netflix|spotify|hulu|disney|youtube|google one|icloud|apple\.com|prime video|openai|claude|chatgpt/, "suscripciones"], [/restaurant|cafe|coffee|starbucks|dunkin|pizza|grill|bar\b|kitchen|taqueria|sushi|burger|eataly/, "restaurantes"], [/total wine|liquor|wine|spirits/, "vino"], [/eversource|national grid|ngrid|water|conservice/, "servicios"], [/verizon|comcast|xfinity|at&t|t-mobile/, "internet"], [/udemy|coursera|course|school|tuition/, "educacion"]];
  for (const [re, c] of BUILTIN) if (re.test(d) && cats.g.some(x => x.id === c)) return "g:" + c;
  const c = cats.g.find(c => c.id !== "otros" && [c.name, ...(c.hint || "").split(",")].some(h => { h = h.trim().toLowerCase(); return h.length > 2 && new RegExp("\\b" + h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(d) }));
  return "g:" + (c ? c.id : "otros");
}
// Same store? Compares the meaningful words of two names ("WWW COSTCO COM" ~ "Costco").
const MSTOP = new Set("www com the inc llc ltd store stores debit card purchase pos and usa payment online corp co shop market whse wholesale #".split(" "));
const mtoks = s => niceMerchant(String(s || "")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 2 && !MSTOP.has(w) && !/^\d+$/.test(w));
const simMerchant = (a, b) => { const A = mtoks(a), B = new Set(mtoks(b)); return A.some(w => B.has(w) || [...B].some(v => (v.length > 4 && w.startsWith(v)) || (w.length > 4 && v.startsWith(w)))) };
const HAND = new Set(["texto", "foto", "manual", "voz", "voice", ""]);   // entered by a person (Add box, voice, photo, by hand)
const dayDiff = (a, b) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 864e5;
// Is this (about to be saved) entry already in Spendo, from any device or a bank file?
function dupOf(p) {
  const c = Math.round((+p.amount || 0) * 100); if (!c || !p.date) return null;
  const k = p.kind === "i" ? "i" : "g";
  const pool = [...allItems.values()].filter(x => !x.deleted && x.kind === k && dayDiff(x.date, p.date) <= 3), gs = {};
  for (const x of pool) if (x.grp) { const g = (gs[x.grp] ||= { ...x, cents: 0 }); g.cents += x.cents }
  return pool.concat(Object.values(gs)).find(x => Math.abs(x.cents) === c && (!p.merchant || !x.merchant || simMerchant(x.merchant, p.merchant))) || null;
}
// Same purchase entered twice (phone + website, or typed + photo): pairs to check.
function findDupes() {
  const ign = new Set(dupIgnore), cut = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  const xs = [...allItems.values()].filter(x => !x.deleted && !x.pending && !x.grp && x.date >= cut).sort((a, b) => a.date.localeCompare(b.date)), out = [], dn = xs.map(x => Date.parse(x.date) / 864e5);
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length && dn[j] - dn[i] <= 3; j++) {
    const a = xs[i], b = xs[j]; if (a.kind !== b.kind || a.cents !== b.cents) continue;
    if (!(HAND.has(a.src || "") || HAND.has(b.src || ""))) continue;          // two bank rows can legitimately repeat
    if (!simMerchant(a.merchant, b.merchant)) continue;
    const key = [a.id, b.id].sort().join("~"); if (!ign.has(key)) out.push({ a, b, key });
  }
  return out;
}
let dupIgnore = []; store.getMeta("dupIgnore").then(v => { dupIgnore = v || []; paintCsvNote() });
function csvPlan() {
  const S = csvState, isCard = accInfo(S.acc || "").t === "card", learned = learnedCats();
  const mine0 = [...allItems.values()].filter(x => !x.deleted && accName(x.account) === S.acc), gsum = {};
  for (const x of mine0) if (x.grp && x.kind === "g") { const g = (gsum[x.grp] ||= { ...x, id: "grp:" + x.grp, cents: 0 }); g.cents += x.cents }
  // "processing" entries from earlier files: replaced when the bank posts them
  const pend = mine0.filter(x => x.pending), dropSet = new Set();
  const mine = mine0.filter(x => !x.pending && !(x.grp && x.kind === "g")).concat(Object.values(gsum));
  const used = new Set(), res = { add: [], have: [], skip: [], old: [], pend: [], drop: [], fix: [] };
  // things typed/spoken/photographed on any device whose account is empty or different
  const hp0 = [...allItems.values()].filter(x => !x.deleted && !x.pending && HAND.has(x.src || "") && accName(x.account) !== S.acc), hg = {};
  for (const x of hp0) if (x.grp && x.kind === "g") { const g = (hg[x.grp] ||= { ...x, id: "grp:" + x.grp, cents: 0, isGrp: 1 }); g.cents += x.cents }
  const handPool = hp0.filter(x => !(x.grp && x.kind === "g")).concat(Object.values(hg));
  const sameMoney = (x, r) => (x.kind === "g" ? x.cents === -r.cents : x.cents === r.cents);
  const near = (a, b, d) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) <= d * 864e5;
  const matchPend = r => pend.find(x => !dropSet.has(x.id) && sameMoney(x, r) && near(x.date, r.date, 7));
  for (const r of S.rows) {
    if (r.date < S.from) { res.old.push(r); continue }
    if (r.skip === "pending") {
      if (r.why) { res.skip.push({ ...r, skip: r.why }); continue }   // a processing transfer/payment: counts in the balance only
      const id = "pend-" + r.key + "-" + fnvAcc(S.acc);
      if (pend.some(x => x.id === id) || matchPend(r) || mine.some(x => sameMoney(x, r) && near(x.date, r.date, 2) && x.src !== "csv-pending")) { res.skip.push(r); continue }
      res.pend.push({ ...r, cat: S.over[r.key] || csvGuess(r, isCard, learned) }); continue;
    }
    if (r.skip) { res.skip.push(r); continue }
    let fromP = null; { const p = matchPend(r); if (p) { dropSet.add(p.id); res.drop.push(p.id); fromP = p } }
    const exp = -r.cents, t = new Date(r.date).getTime();
    let hit = mine.find(x => !used.has(x.id) && (x.kind === "g" ? x.cents === exp : x.cents === r.cents) && Math.abs(new Date(x.date).getTime() - t) <= 4 * 864e5);
    // Entered by hand on any device (maybe with no account or another one picked): same money, same store, within 5 days
    if (!hit) { hit = handPool.find(x => !used.has(x.id) && sameMoney(x, r) && dayDiff(x.date, r.date) <= 5 && (simMerchant(x.merchant, r.desc) || dayDiff(x.date, r.date) <= 1)); if (hit) res.fix.push({ id: hit.id, account: S.acc }) }
    // Same store, amount a bit different (tip added, gas pre-authorization): keep yours, update the amount to what the bank charged
    if (!hit && r.cents < 0) { hit = handPool.concat(mine.filter(x => HAND.has(x.src || ""))).find(x => !used.has(x.id) && x.kind === "g" && !x.grp && !x.isGrp && !x.splits && dayDiff(x.date, r.date) <= 3 && simMerchant(x.merchant, r.desc) && Math.abs(x.cents - exp) <= Math.max(200, exp * .25)); if (hit) res.fix.push({ id: hit.id, account: S.acc, cents: exp, was: hit.cents }) }
    if (!hit && r.cents < 0) { const same = mine.filter(x => !used.has(x.id) && x.kind === "g" && Math.abs(new Date(x.date).getTime() - t) <= 864e5); outer: for (let i = 0; i < same.length; i++) for (let j = i + 1; j < same.length; j++) if (same[i].cents + same[j].cents === exp) { used.add(same[i].id); used.add(same[j].id); res.have.push(r); r._done = 1; break outer } if (r._done) continue }
    if (hit) { used.add(hit.id); res.have.push(r); continue }
    res.add.push({ ...r, cat: S.over[r.key] || (fromP ? fromP.kind + ":" + fromP.cat : csvGuess(r, isCard, learned)), ...(fromP?.sub ? { sub: fromP.sub } : {}) });
  }
  // a processing entry the bank no longer shows (cancelled or declined) disappears once the file is a week past it
  const newest = S.rows.reduce((m, r) => r.date > m ? r.date : m, "");
  for (const x of pend) if (!dropSet.has(x.id) && newest && x.date < newest && !near(x.date, newest, 7) && !S.rows.some(r => sameMoney(x, r) && near(x.date, r.date, 7))) { dropSet.add(x.id); res.drop.push(x.id) }
  return res;
}
function drawCsv() {
  const S = csvState; if (!S) return; const st = $("#impStatus"); st.classList.add("show");
  const P = csvPlan(), nG = P.add.filter(r => r.cat.startsWith("g:")), nI = P.add.filter(r => r.cat.startsWith("i:"));
  st.textContent = `This looks like a ${S.fmt} file with ${S.rows.length} transactions.`;
  const opt = sel => ["g", "i"].map(k => `<optgroup label="${k === "g" ? "Expenses" : "Income"}">${cats[k].map(c => `<option value="${k}:${esc(c.id)}" ${sel === k + ":" + c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</optgroup>`).join("");
  $("#impOut").innerHTML = `<div class="row"><label style="flex:1;min-width:200px">Which account is it?<select id="csvAcc"><option value="">Choose…</option>${allAccounts().map(a => `<option ${a === S.acc ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></label><label style="flex:1;min-width:160px">Starting from<input id="csvFrom" type="date" value="${S.from}"></label></div>
  ${S.acc ? `<div class="bstat ok small">${P.add.length} new to add (${nG.length} expenses, ${nI.length} income)${P.pend.length ? ` · ${P.pend.length} still processing (shown until posted)` : ""}${P.drop.length ? ` · ${P.drop.length} processing now posted` : ""} · ${P.have.length} already in the app · ${P.skip.length} skipped${P.skip.length ? " (" + Object.entries(P.skip.reduce((m, r) => (m[r.skip] = (m[r.skip] || 0) + 1, m), {})).filter(([k]) => k !== "zero").map(([k, n]) => `${n} ${k === "card payment" ? "card payment" + (n > 1 ? "s" : "") : k === "investment" ? "investment" + (n > 1 ? "s" : "") : k === "transfer" ? "transfer" + (n > 1 ? "s" : "") : "pending"}`).join(", ") + ")" : ""}: they aren't expenses${P.old.length ? ` · ${P.old.length} before ${S.from}` : ""}</div>
  ${P.add.length || P.pend.length || P.drop.length ? `<p class="muted small">Check the category of each one before importing. Money going out is an expense; money coming back to a card is a refund.</p><ul class="list">${P.add.slice(0, 300).map(r => `<li style="display:flex;gap:10px;align-items:center;cursor:default"><span class="t" style="flex:1;min-width:0"><b>${esc(niceMerchant(r.desc))}</b><span class="muted small">${r.date} · ${esc(r.desc.slice(0, 70))}</span><select data-ck="${r.key}" style="margin-top:6px">${opt(r.cat)}</select></span><span class="amt ${r.cents > 0 ? "inc" : ""}">${r.cents > 0 ? "+" : ""}${money(Math.abs(r.cents))}</span></li>`).join("")}${P.add.length > 300 ? `<li class="empty">Showing 300 of ${P.add.length}; the rest use the suggested category.</li>` : ""}</ul>
  <div class="row"><button class="btn main" id="csvGo" type="button">${P.add.length ? `Add ${P.add.length} new entries` : "Update"}${P.pend.length ? ` + ${P.pend.length} processing` : ""}</button></div>` : '<p class="muted">Nothing new: everything in this file is already in the app. 👍</p>'}` : '<p class="muted">Choose the account so I can check what\'s new.</p>'}`;
}
$("#impOut").addEventListener("change", e => {
  if (!csvState) return;
  if (e.target.id === "csvAcc") { csvState.acc = e.target.value; drawCsv() } else if (e.target.id === "csvFrom") { csvState.from = e.target.value || "2000-01-01"; drawCsv() } else if (e.target.dataset.ck) csvState.over[e.target.dataset.ck] = e.target.value;
}, true);
$("#impOut").addEventListener("click", async e => {
  if (e.target.id !== "csvGo" || !csvState) return; const b = e.target; b.disabled = true;
  const P = csvPlan(), now = new Date().toISOString(), S = csvState;
  const B = csvItems(P, S.acc, "csv"), items = B.all; ledgerFromCsv(S.acc, S.rows); const balUp = balFromCsv(S.acc, S.balance);
  try { await store.putItems(items); items.forEach(x => allItems.set(x.id, x)); ensureCats(); rebuild(); $("#impStatus").textContent = `Done! Added ${B.add.length} entries to ${S.acc}${B.pend.length ? `, plus ${B.pend.length} still processing` : ""}${B.fix.length ? `; ${B.fix.length} you had entered yourself were matched (not duplicated)` : ""}${B.drop.length ? `; ${B.drop.length} processing entr${B.drop.length > 1 ? "ies" : "y"} updated (posted or cancelled)` : ""}${balUp ? `. Balance updated to ${money(S.balance.cents)} as of ${S.balance.date}` : ""}.`; csvState = null; $("#impOut").innerHTML = "" }
  catch (err) { console.warn(err); b.disabled = false; b.textContent = "Something failed. Tap again (nothing is duplicated)." }
}, true);
function csvItems(P, acc, src) {
  const now = new Date().toISOString();
  const mk = (r, pending) => { const [k, cat] = r.cat.split(":"); const refund = k === "g" && r.cents > 0; return { id: (pending ? "pend-" : "csv-") + r.key + "-" + fnvAcc(acc), kind: k, cents: k === "g" ? -r.cents : r.cents, merchant: niceMerchant(r.desc), cat, date: r.date, y: +r.date.slice(0, 4), note: [pending ? "Processing" : "", refund ? "Refund" : "", r.desc].filter(Boolean).join(" · ").slice(0, 200), receipt: null, ...(r.sub ? { sub: r.sub } : {}), src: pending ? "csv-pending" : src, account: acc, by: me, deleted: false, created: now, updated: now, ...(pending ? { pending: true } : {}) } };
  const add = P.add.map(r => mk(r, false)).filter(x => !allItems.has(x.id)), pend = P.pend.map(r => mk(r, true)).filter(x => !allItems.has(x.id));
  const drop = P.drop.map(id => allItems.get(id)).filter(Boolean).map(x => ({ ...x, deleted: true, updated: now }));
  const fixIds = (P.fix || []).flatMap(f => f.id.startsWith("grp:") ? [...allItems.values()].filter(x => !x.deleted && x.grp === f.id.slice(4)).map(x => ({ ...f, id: x.id, cents: 0 })) : [f]);
  const fix = fixIds.map(f => { const x = allItems.get(f.id); if (!x) return null; const y = { ...x, account: acc, updated: now }; if (f.cents && f.cents !== x.cents) { y.cents = f.cents; y.note = [x.note, `Amount updated from the bank: was ${money(x.cents)}`].filter(Boolean).join(" · ").slice(0, 200) } return y }).filter(Boolean);
  return { add, pend, drop, fix, all: [...add, ...pend, ...drop, ...fix] };
}
const fnvAcc = a => { let h = 0x811c9dc5; for (let i = 0; i < a.length; i++) { h ^= a.charCodeAt(i); h = Math.imul(h, 0x01000193) } return (h >>> 0).toString(36).slice(0, 4) };
function drawImport() {
  const kept = sfData.filter(sfCatOf), skip = sfData.length - kept.length;
  const st = $("#impStatus"); st.classList.add("show");
  const nI = kept.filter(r => sfCatOf(r).startsWith("i:")).length;
  st.textContent = `Found ${sfData.length} transactions. I'll bring in ${kept.length - nI} expenses and ${nI} income entries. I'm leaving out ${skip} that are card payments, transfers between your accounts, investments and the house sale. Refunds come in as negatives.`;
  const groups = {}; kept.forEach(r => {
    const key = sfCatOf(r), [k, id] = key.split(":"); const g = (groups[key] = groups[key] || { k, id, tot: 0, n: 0, subs: {} }); const v = k === "g" ? -r.amt : r.amt; g.tot += v; g.n++;
    const sk = hasCat(r) ? r.cat : ""; const s = (g.subs[sk] = g.subs[sk] || { n: 0, tot: 0 }); s.n++; s.tot += v;
  });
  const opts = sel => ["g", "i"].map(k => `<optgroup label="${k === "g" ? "Expenses" : "Income"}">${cats[k].map(c => `<option value="${k}:${esc(c.id)}" ${k + ":" + c.id === sel ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</optgroup>`).join("") + `<option value="">Don't import</option>`;
  const block = (k, title) => `<h3 style="margin:18px 0 4px">${title}</h3>` + Object.entries(groups).filter(([, g]) => g.k === k).sort((a, b) => b[1].tot - a[1].tot).map(([key, g]) => {
    const c = catOf(k, g.id);
    return `<details data-key="${esc(key)}"><summary><span class="dot" style="background:${esc(c.color)}"></span><span class="t">${esc(c.name)} <span class="muted">· ${g.n}</span></span><span class="amt${k === "i" ? " inc" : ""}">${money(Math.round(g.tot * 100))}</span></summary>` +
      Object.entries(g.subs).sort((a, b) => b[1].tot - a[1].tot).map(([sc, s]) => `<div class="sub"><span>${sc ? esc(sc.replace(/:/g, " › ")) : "<i>No Simplifi category (matched by store)</i>"} <span class="muted">· ${s.n}</span></span><span class="amt">${money(Math.round(s.tot * 100))}</span>${sc ? `<select data-sf="${esc(sc)}" aria-label="New category">${opts(key)}</select>` : "<span></span>"}</div>`).join("") + `</details>`;
  }).join("");
  $("#impOut").innerHTML = `<div class="imp">${block("g", "Expenses")}${block("i", "Income")}</div>
  <p class="muted">Open each category to see what it brings from Simplifi. If something looks wrong, change it in the menu on the right.</p>
  <div class="row"><button class="btn main" id="impGo" type="button">Import ${kept.length} entries</button></div><div class="prog" hidden><i></i></div>`;
}
$("#impOut").addEventListener("change", e => {
  const k = e.target.dataset.sf; if (k == null) return; sfOver[k] = e.target.value || null;
  const open = [...document.querySelectorAll(".imp details[open]")].map(d => d.dataset.key); drawImport();
  document.querySelectorAll(".imp details").forEach(d => { if (open.includes(d.dataset.key)) d.open = true });
});
$("#impOut").addEventListener("click", async e => {
  if (e.target.id !== "impGo") return;
  const btn = e.target; btn.disabled = true; const bar = $(".prog"); bar.hidden = false;
  let changed = false; for (const k of ["g", "i"]) { const ids = new Set(cats[k].map(c => c.id)); const miss = DEF[k].filter(c => !ids.has(c.id)); if (miss.length) { changed = true; const i = cats[k].findIndex(c => c.id === "otros"); cats[k].splice(i < 0 ? cats[k].length : i, 0, ...miss.map(c => ({ ...c }))) } }
  if (changed) saveCats();
  const now = new Date().toISOString();
  const todo = sfData.filter(sfCatOf).map(r => {
    const [k, cat] = sfCatOf(r).split(":"); const parts = r.cat.split(":"); const refund = k === "g" ? r.amt > 0 : r.amt < 0;
    return [k, r.id, { cents: Math.round((k === "g" ? -r.amt : r.amt) * 100), merchant: r.payee, cat, date: r.date, y: +r.date.slice(0, 4), kind: k, note: [refund ? (k === "g" ? "Refund" : "Reversal") : "", parts.length > 1 ? parts.slice(1).join(" · ") : (hasCat(r) ? r.cat : ""), r.notes].filter(Boolean).join(" · "), receipt: null, src: "simplifi", sfCat: r.cat, account: r.acc, by: me, deleted: false, created: now, updated: now }];
  });
  try {
    const items = todo.map(([, id, d]) => ({ ...d, id })).filter(x => !allItems.has(x.id)); // never overwrite what already exists (edits or deletions)
    if (!items.length) { btn.textContent = "Everything was already imported."; btn.disabled = false; return }
    for (let i = 0; i < items.length; i += 300) { const chunk = items.slice(i, i + 300); await store.putItems(chunk); chunk.forEach(x => allItems.set(x.id, x)); const done = Math.min(items.length, i + 300); bar.firstChild.style.width = (done / items.length * 100) + "%"; btn.textContent = `Saving… ${done} of ${items.length}` }
    rebuild();
    btn.textContent = "Done! Everything imported."; $("#impStatus").textContent = `Imported ${items.length} entries from Simplifi. You can see them in Summary and Activity.`;
  } catch (err) { console.warn(err); btn.textContent = "Something failed. Tap again to retry (nothing is duplicated)." }
  btn.disabled = false;
});

/* ---------- budget (two quincenas) ---------- */
const BUD_DEF = [
  // income
  { id: "pay1", q: 1, t: "pay", name: "Pete's paychecks", amt: 521495, anchor: "2026-11-05", cats: ["salario"] },
  { id: "bonus1", q: 1, t: "extra", name: "Bonuses (extra)", amt: 0, cats: ["bonos"] },
  { id: "mami1", q: 1, t: "inc", name: "Mami", amt: 50000, day: 1, cats: ["mami"] },
  { id: "oracle1", q: 1, t: "inc", name: "Oracle refund (internet)", amt: 5000, day: 2, re: "oracle", cats: ["otros"] },
  { id: "pay2", q: 2, t: "pay", name: "Pete's paychecks", amt: 521495, anchor: "2026-11-05", cats: ["salario"] },
  { id: "bonus2", q: 2, t: "extra", name: "Bonuses (extra)", amt: 0, cats: ["bonos"] },
  { id: "mami2", q: 2, t: "inc", name: "Mami", amt: 50000, day: 16, cats: ["mami"] },
  // bills, quincena 1
  { id: "att", q: 1, t: "bill", name: "AT&T (Ana)", acc: "Fidelity Visa 8903", amt: 6495, day: 11, re: "at&t|at & t|att\\b" },
  { id: "mini", q: 1, t: "bill", name: "Mini Cooper S", acc: "X Money", amt: 55172, day: 12, re: "bmw|mini", min: 50000, max: 60000 },
  { id: "evers", q: 1, t: "bill", name: "Eversource (electricity)", acc: "X Money", amt: 40000, day: 14, re: "eversource" },
  { id: "netflix", q: 1, t: "bill", name: "Netflix", acc: "Fidelity Visa 8903", amt: 1999, day: 14, re: "netflix" },
  { id: "spotify", q: 1, t: "bill", name: "Spotify", amt: 1383, day: 14, re: "spotify" },
  { id: "gstore", q: 1, t: "bill", name: "Google storage (Ana)", amt: 211, day: 14, re: "google", max: 1000 },
  { id: "bmw", q: 1, t: "bill", name: "BMW X3", acc: "X Money", amt: 92925, day: 15, re: "bmw", min: 85000, max: 100000 },
  // bills, quincena 2
  { id: "wash", q: 2, t: "bill", name: "Car washes (BMW + Mini)", acc: "Fidelity Visa 8903", amt: 6398, day: 16, re: "prestige" },
  { id: "lemon", q: 2, t: "bill", name: "Lemonade (home insurance)", acc: "Fidelity Visa 8903", amt: 5142, day: 23, re: "lemonade" },
  { id: "rent", q: 2, t: "bill", name: "Rent – Avalon Bear Hill", acc: "X Money", amt: 375100, day: 25, re: "avalon", cats: ["vivienda"] },
  { id: "water", q: 2, t: "bill", name: "Avalon water (Conservice)", acc: "X Money · paid with the rent", amt: 40000, day: 25, re: "conservice|avalon", cats: ["servicios"] },
  { id: "ngrid", q: 2, t: "bill", name: "National Grid (gas)", acc: "Fidelity Visa 8903 or X Money", amt: 40000, day: 27, re: "national grid|ngrid" }
];
const VAR_DEF = [ // every quincena
  { key: "food", name: "Food", amt: 160000, cats: ["super", "restaurantes"] },
  { key: "gas", name: "Car gas", amt: 12500, re: "fuel|gasoline|speedway|shell|mobil|sunoco|exxon|citgo|gulf|costco gas|\\bbp\\b" },
  { key: "ez", name: "Fast Lane / EZ Drive", amt: 2000, re: "fast ?lane|ez ?drive|e-?z ?pass|ezdrive" },
  { key: "pharm", name: "Pharmacy", amt: 10000, re: "pharm|medicat|medicine|cvs|walgreens|cost plus|optum", cats: ["salud"] },
  { key: "doc", name: "Doctor", amt: 9000, re: "doctor|co-?pay|pcp|mass gen|medical|med cntr|clinic", cats: ["salud"] },
  { key: "hair", name: "Hair", amt: 5000, re: "hair|salon" },
  { key: "park", name: "Parking", amt: 7500, re: "parking|prudential|garage" }
];
for (const q of [1, 2]) for (const v of VAR_DEF) BUD_DEF.push({ ...v, id: v.key + q, q, t: "var" });
const RENEWALS = [
  { name: "Liberty Mutual car insurance", amt: 119900, m: 6, d: 1 }, { name: "Club del Milagro (Cris Sorgi)", amt: 19900, m: 7, d: 15 },
  { name: "Claude", amt: 21250, m: 7, d: 17 }, { name: "Amazon Prime", amt: 13900, m: 8, d: 7 }, { name: "Google One AI Pro 5TB", amt: 21249, m: 8, d: 26 },
  { name: "Costco membership", amt: 13000, m: 9, d: 30 }, { name: "SurfShark VPN (ends)", amt: 3626, m: 5, d: 27, y: 2027 }
];
const BUD_V = 3;
let budget = { v: BUD_V, cap: 1076826, qcap: [404186, 672640], qinc: [576495, 571495], lines: BUD_DEF.map(x => ({ ...x })), updated: "" }, budMonth = "", budEdit = "";
const ymd = d => d.toISOString().slice(0, 10);
function budMatch(l, e) {
  if (["inc", "pay", "extra"].includes(l.t) ? e.kind !== "i" : e.kind !== "g") return false;
  if (l.cats && !l.cats.includes(e.cat) && !l.re) return false;
  if (l.cats && l.re && !l.cats.includes(e.cat)) return false;
  if (l.re && !new RegExp(l.re, "i").test(`${e.merchant || ""} ${e.note || ""} ${e.sfCat || ""}`)) return false;
  if (l.min != null && e.cents < l.min) return false; if (l.max != null && e.cents > l.max) return false;
  if (l.t === "var" && e.cat === "mami") return false;
  return true;
}
function budCompute(ym) {
  const [Y, M] = ym.split("-").map(Number), last = new Date(Y, M, 0).getDate();
  const items = [...allItems.values()].filter(x => !x.deleted && x.date.startsWith(ym)).flatMap(parts).sort((a, b) => a.date < b.date ? -1 : 1);
  const lines = budget.lines.map(l => ({ ...l, act: 0, n: 0, ents: [] })); const unplanned = { 1: [], 2: [] };
  const order = [...lines.filter(l => l.t !== "var"), ...lines.filter(l => l.t === "var")];
  // Pete is paid every other Thursday; the deposit usually lands the day before
  const anc = new Date((budget.lines.find(l => l.t === "pay") || {}).anchor || "2026-11-05"); const pays = [];
  for (let d = new Date(Y, M - 1, 1); d.getMonth() === M - 1; d.setDate(d.getDate() + 1)) { const diff = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(anc.getUTCFullYear(), anc.getUTCMonth(), anc.getUTCDate())) / 864e5); if (diff % 14 === 0) pays.push(d.getDate()) }
  for (const e of items) {
    const qd = +e.date.slice(8, 10) <= 15 ? 1 : 2;
    const l = order.find(l => budMatch(l, e) && (l.t === "bill" || l.q === qd));
    if (l) { l.act += e.cents; l.n++; l.ents.push(e) } else if (e.kind === "g") unplanned[qd].push(e);
  }
  const now = new Date(), today = ymd(new Date(now.getTime() - now.getTimezoneOffset() * 60000)), cur = today.slice(0, 7) === ym, dnow = cur ? +today.slice(8, 10) : (today.slice(0, 7) > ym ? 99 : 0);
  const Q = [1, 2].map(q => {
    const L = lines.filter(l => l.q === q), inc = L.filter(l => ["inc", "pay", "extra"].includes(l.t)), exp = L.filter(l => l.t === "bill" || l.t === "var");
    const s0 = q === 1 ? 1 : 16, e0 = q === 1 ? 15 : last;
    for (const l of inc) if (l.t === "pay") { l.days = pays.filter(d => Math.max(1, d - 1) >= s0 && Math.max(1, d - 1) <= e0); l.plan = l.amt * l.days.length; l.eff = l.act + l.amt * Math.max(0, l.days.length - l.n) } else l.eff = l.t === "extra" ? 0 : l.amt;
    const planInc = (budget.qinc && budget.qinc[q - 1]) || inc.reduce((s, l) => s + l.eff, 0), gotInc = inc.filter(l => l.t !== "extra").reduce((s, l) => s + l.act, 0), extra = inc.filter(l => l.t === "extra").reduce((s, l) => s + l.act, 0), planExp = exp.reduce((s, l) => s + l.amt, 0);
    const spent = exp.reduce((s, l) => s + l.act, 0) + sum(unplanned[q]);
    const start = q === 1 ? 1 : 16, end = q === 1 ? 15 : last;
    return { q, L, inc, exp, planInc, gotInc, extra, planExp, spent, unplanned: unplanned[q], start, end, state: dnow > end ? "past" : dnow >= start ? "now" : "future", frac: dnow > end ? 1 : dnow < start ? 0 : (dnow - start + 1) / (end - start + 1) };
  });
  return { Y, M, last, Q, dnow, cur };
}
function budStatus(l, Qd, dnow) {
  if (l.t === "pay") { const ds = l.days.map(d => `${MES[(+budMonth.slice(5, 7)) - 1]} ${d}`).join(" & "); if (l.days.length > 1 && l.n < l.days.length) return ["muted", `Paydays: ${ds} · the 2nd one is extra (not counted)`];
  return !l.days.length ? ["muted", "No payday this half · counted as base anyway"] : l.n >= l.days.length ? ["ok", `Received ${money(l.act)} (${l.n} paycheck${l.n > 1 ? "s" : ""})`] : l.n ? ["warn", `Got ${money(l.act)} · ${l.days.length - l.n} more expected`] : ["muted", `${l.days.length} paycheck${l.days.length > 1 ? "s" : ""}: ${ds}`] }
  if (l.t === "extra") return l.act ? ["ok", `Received ${money(l.act)} · goes to savings`] : ["muted", "Comes separately · not counted as spendable"];
  if (l.t === "inc") return l.act >= l.amt * 0.95 ? ["ok", "Received"] : l.act > 0 ? ["warn", `Got ${money(l.act)}`] : dnow >= l.day && Qd.state !== "future" ? ["muted", "Not in yet"] : ["muted", `Expected ~${l.day}`];
  if (l.t === "bill") return l.act > l.amt * 1.1 ? ["warn", `Paid ${money(l.act)} · more than planned`] : l.act > 0 ? ["ok", `Paid ${money(l.act)}`] : dnow > l.day ? ["muted", `Not seen yet (due ${l.day})`] : ["muted", `Due on the ${l.day}${[11, 12, 13].includes(l.day % 100) ? "th" : ["th", "st", "nd", "rd"][l.day % 10] || "th"}`];
  const pct = l.act / l.amt; if (l.act > l.amt) return ["bad", `Over by ${money(l.act - l.amt)}`];
  if (Qd.state === "future") return ["muted", `Starts on the ${Qd.start}${Qd.start === 1 ? "st" : "th"}`];
  return pct > Math.max(Qd.frac, 0.8) && Qd.state === "now" ? ["warn", `${money(l.amt - l.act)} left · going fast`] : ["ok", `${money(l.amt - l.act)} left`];
}
let pieMonth = "";
function renderMonthPie() {
  const n = new Date(); if (!pieMonth) pieMonth = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`;
  let opts = ""; for (let i = 0; i < 12; i++) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1), v = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; opts += `<option value="${v}" ${v === pieMonth ? "selected" : ""}>${MESL[d.getMonth()]} ${d.getFullYear()}</option>` }
  $("#pMonth").innerHTML = opts;
  const B = budCompute(pieMonth);
  const PC = ["#4da3ff", "#4cf0a6", "#fb923c", "#a78bfa", "#ffc75f", "#f472b6", "#67e8f9", "#a3e635"], mName = MESL[B.M - 1] + " " + B.Y;
    const all = B.Q.flatMap(Qd => [...Qd.exp.flatMap(l => l.ents), ...Qd.unplanned].map(e => ({ e, q: Qd.q }))).filter(x => x.e.kind === "g" && x.e.cents > 0);
    const g = {}; for (const { e, q } of all) { const gr = groupOf("g", e.cat), k = gr.id; (g[k] ||= { k, name: gr.name, gc: gr.color, multi: gr.cats.length > 1, t: 0, q1: 0, q2: 0, ents: [] }); g[k].t += e.cents; g[k]["q" + q] += e.cents; g[k].ents.push(e) }
    let G = Object.values(g).sort((a, b) => b.t - a.t);
    if (G.length > 8) { const rest = G.slice(7); G = G.slice(0, 7); G.push({ k: "_rest", name: `Everything else (${rest.length})`, t: sum(rest.map(r => ({ cents: r.t }))), q1: rest.reduce((s, r) => s + r.q1, 0), q2: rest.reduce((s, r) => s + r.q2, 0), ents: rest.flatMap(r => r.ents), other: 1, names: rest.map(r => r.name).join(", ") }) }
    const tot = G.reduce((s, x) => s + x.t, 0);
    $("#bPieH").textContent = `Where the money went`;
    if (!tot) $("#bPie").innerHTML = `<p class="muted">No spending yet in ${esc(mName)}.</p>`;
    else { let cum = 0; const segs = G.map((x, i) => { x.c = x.other ? "#475569" : x.gc || PC[i % PC.length]; x.p = x.t / tot * 100; x.key = reg(x.name + " · " + mName, x.ents.sort((a, b) => b.date.localeCompare(a.date))); const gap = G.length > 1 && x.p > 1.2 ? 0.6 : 0, s = `<circle class="pseg" data-list="${x.key}" r="15.9155" cx="21" cy="21" fill="none" stroke="${x.c}" stroke-width="6.2" stroke-dasharray="${Math.max(0.01, x.p - gap)} ${100 - x.p + gap}" stroke-dashoffset="${25 - cum}"><title>${esc(x.name)} ${money(x.t)}</title></circle>`; cum += x.p; return s }).join("");
      $("#bPie").innerHTML = `<div class="pie"><div class="pieW"><svg viewBox="0 0 42 42" role="img" aria-label="Spending by category in ${esc(mName)}"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="var(--line)" stroke-width="6.2"/>${segs}</svg><div class="pieC">${tap(reg("Spent · " + mName, all.map(x => x.e)), `<b>${money(tot)}</b>`)}<span>First + Second Half</span></div></div>
      <ul class="pieL">${G.map(x => `<li data-list="${x.key}" role="button" tabindex="0"><span class="ph"><i style="background:${x.c}"></i><b class="pnm">${esc(x.name)}</b><b class="pamt">${money(x.t)}</b><span class="muted small ppc">${x.p < 1 ? "<1" : Math.round(x.p)}%</span></span><span class="pn">${(() => { if (x.other) return `<span class="pd small">${esc(x.names)}</span>`; const b = {}; x.ents.forEach(e => { const t = chipName(e, x.multi); if (t) (b[t] ||= []).push(e) }); const top = Object.entries(b).map(([t, es]) => [t, sum(es), es]).sort((a, c) => c[1] - a[1]); return top.length ? `<span class="pd small">${top.slice(0, 4).map(([t, v, es]) => `<span class="chip" data-list="${reg(x.name + " › " + t + " · " + mName, es)}" role="button" tabindex="0">${esc(t)} <b>${money(v)}</b></span>`).join("")}${top.length > 4 ? `<span class="muted">+${top.length - 4} more</span>` : ""}</span>` : "" })()}<span class="muted small">1st half ${money(x.q1)} · 2nd half ${money(x.q2)}</span></span></li>`).join("")}</ul></div>
      <p class="muted small" style="margin:10px 0 0">Tap a slice or a category to see its entries. Transfers, card payments and I bonds aren't counted.</p>` }

  { const mName = MESL[B.M - 1], bills = B.Q.flatMap(Qd => Qd.L.filter(l => l.t === "bill")).sort((a, b) => a.day - b.day || b.amt - a.amt);
    const st = l => { const paid = l.act > 0, d = l.day - B.dnow;
      if (paid) return { c: "ok", t: `Paid ${money(l.act)}`, k: "paid" };
      if (B.dnow >= 99 || (B.cur && d < 0)) return { c: "warn", t: B.cur ? `Not seen yet · was due ${-d === 1 ? "yesterday" : -d + " days ago"}` : "Not seen", k: "late" };
      if (!B.cur && B.dnow === 0) return { c: "muted", t: "Upcoming", k: "up" };
      return { c: d <= 3 ? "soon" : "muted", t: d === 0 ? "Due today" : d === 1 ? "Due tomorrow" : `Due in ${d} days`, k: "up" } };
    const S = bills.map(l => ({ l, s: st(l) })), plan = bills.reduce((a, l) => a + l.amt, 0), paid = bills.reduce((a, l) => a + l.act, 0), toPay = S.filter(x => x.s.k !== "paid").reduce((a, x) => a + x.l.amt, 0);
    const nxt = S.find(x => x.s.k === "up");
    $("#bDueH").textContent = `Bills by due date · ${mName}`;
    let html = `<div class="duesum"><div><span class="muted small">Planned</span><b>${money(plan)}</b></div><div><span class="muted small">Paid so far</span><b class="inc">${tap(reg("Bills paid · " + mName + " " + B.Y, bills.flatMap(l => l.ents)), money(paid))}</b></div><div><span class="muted small">Still to pay</span><b>${money(toPay)}</b></div></div>`;
    if (nxt) html += `<p class="duenext">Next: <b>${esc(nxt.l.name)}</b> · ${money(nxt.l.amt)} on ${mName.slice(0, 3)} ${nxt.l.day}${nxt.l.acc ? ` · from ${esc(nxt.l.acc)}` : ""}</p>`;
    let q = 0, today = false; html += `<ol class="duel">`;
    for (const { l, s: x } of S) {
      if (l.q !== q) { q = l.q; html += `<li class="dueq">${q === 1 ? "First Half · 1st–15th" : `Second Half · 16th–${B.last}${[11, 12, 13].includes(B.last % 100) ? "th" : ["th", "st", "nd", "rd"][B.last % 10] || "th"}`}</li>` }
      if (B.cur && !today && l.day >= B.dnow) { today = true; html += `<li class="duetoday"><span>Today · ${mName.slice(0, 3)} ${B.dnow}</span></li>` }
      html += `<li class="duer ${x.k}"${l.n ? ` data-list="${reg(l.name + " · " + mName, l.ents)}" role="button" tabindex="0"` : ""}><span class="dued"><small>${mName.slice(0, 3)}</small><b>${l.day}</b></span><span class="duen"><b>${esc(l.name)}</b><span class="muted small">${l.acc ? esc(l.acc) : ""}</span></span><span class="duea"><b>${money(l.amt)}</b><span class="st ${x.c} small">${x.k === "paid" ? "✓ " : ""}${esc(x.t)}</span></span></li>` }
    if (B.cur && !today) html += `<li class="duetoday"><span>Today · ${mName.slice(0, 3)} ${B.dnow}</span></li>`;
    $("#bDue").innerHTML = html + `</ol><p class="muted small" style="margin:8px 0 0">From your First Half and Second Half plan. A bill shows as paid when a matching charge comes in; tap it to see the charge.</p>` }
}
function renderBudget() {
  if (!budMonth) { const n = new Date(); budMonth = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}` }
  const n = new Date(); let opts = ""; for (let i = 0; i < 12; i++) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1), v = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; opts += `<option value="${v}" ${v === budMonth ? "selected" : ""}>${MESL[d.getMonth()]} ${d.getFullYear()}</option>` }
  $("#bMonth").innerHTML = opts;
  const B = budCompute(budMonth), mExtra = B.Q[0].extra + B.Q[1].extra, nPay = B.Q.reduce((s, Qd) => s + Qd.inc.filter(l => l.t === "pay").reduce((a, l) => a + l.days.length, 0), 0), mInc = B.Q[0].planInc + B.Q[1].planInc, mExp = B.Q[0].planExp + B.Q[1].planExp, mSpent = B.Q[0].spent + B.Q[1].spent, mGot = B.Q[0].gotInc + B.Q[1].gotInc;
  const cap = budget.cap || 1076826, left = cap - mSpent, pct = mSpent / Math.max(cap, 1);
  const tone = mSpent > cap ? "bad" : (B.cur && pct > Math.max((B.dnow / B.last) + 0.1, 0.85)) ? "warn" : "ok";
  const msg = mSpent > cap ? `You're over the monthly limit by ${money(mSpent - cap)}.` : tone === "warn" ? `Careful: you've used ${Math.round(pct * 100)}% of the limit and the month is ${Math.round(B.dnow / B.last * 100)}% done. ${money(left)} left.` : B.cur ? `You're on track. You can still spend ${money(left)} this month.` : `This month stayed within the limit.`;
  $("#bTop").innerHTML = `<div class="bstat ${tone}">${esc(msg)}</div>
  <div class="big"><div data-cap="1" style="cursor:pointer"><span class="muted">Most you can spend</span><b>${money(cap)}</b><span class="muted small">per month · tap to change</span></div><div><span class="muted">Spent so far</span><b>${tap(reg("Spent · " + MESL[B.M - 1] + " " + B.Y, B.Q.flatMap(Qd => [...Qd.exp.flatMap(l => l.ents), ...Qd.unplanned])), money(mSpent))}</b><span class="muted small">${left >= 0 ? money(left) + " left to spend" : "over by " + money(-left)}</span></div><div><span class="muted">Income this month (base)</span><b class="inc">${money(mInc)}</b><span class="muted small">2 paychecks + Mami + Oracle refund · ${money(mGot)} received${nPay > 2 ? ` · this month has ${nPay - 2} extra paycheck, not counted` : ""}${mExtra ? ` · +${money(mExtra)} bonus` : ""} · ${mInc - cap >= 0 ? "saves " + money(mInc - cap) + " if you stay within the limit" : "the limit is above this month's income by " + money(cap - mInc)}</span></div></div>
  ${budEdit === "__cap" ? `<div class="bedit"><input type="number" step="0.01" inputmode="decimal" value="${(cap / 100).toFixed(2)}" aria-label="Monthly limit"><button class="btn main" data-capsave="1" type="button">Save</button></div>` : ""}
  ${(() => { const mm = mmCash(); return mm ? `<p class="small" style="margin:0 0 8px"><span class="muted">Cash in Fidelity money market:</span> <b class="inc">${money(mm.cents)}</b> <span class="muted">(${fmtAsOf(mm.asOf)})</span></p>` : "" })()}
  <div class="track big-track"><span class="fill ${tone}" style="width:${Math.min(100, pct * 100)}%"></span>${B.cur ? `<span class="pace" style="left:${B.dnow / B.last * 100}%" title="Today"></span>` : ""}</div>`;
  $("#bQs").innerHTML = B.Q.map(Qd => {
    const lim = (budget.qcap && budget.qcap[Qd.q - 1]) || Qd.planExp, lft = lim - Qd.spent, t = Qd.spent > lim ? "bad" : Qd.state === "now" && Qd.spent / Math.max(lim, 1) > Math.max(Qd.frac + 0.1, 0.85) ? "warn" : "ok";
    const row = l => { const [c, s] = budStatus(l, Qd, B.dnow), p = l.t !== "bill" && l.t !== "var" ? 0 : Math.min(100, Math.max(0, l.act) / l.amt * 100);
      const ed = budEdit === l.id && l.t !== "extra" ? `<div class="bedit">${l.t === "pay" ? '<span class="muted small" style="align-self:center">One paycheck:</span>' : ""}<input type="number" step="0.01" inputmode="decimal" value="${(l.amt / 100).toFixed(2)}" aria-label="Budget amount"><button class="btn main" data-bsave="${l.id}" type="button">Save</button><button class="btn warn" data-bdel="${l.id}" type="button">Remove</button></div>` : "";
      return `<li class="bl ${l.t}" data-bl="${l.id}"><div class="bh"><span class="t"><b>${esc(l.name)}</b>${l.acc ? `<span class="muted small">${esc(l.acc)}</span>` : ""}<span class="${c === "muted" ? "muted" : "st " + c}">${esc(s)}</span>${l.n ? `<span class="small">${tap(reg(l.name + " · " + (Qd.q === 1 ? "First Half" : "Second Half"), l.ents), `See ${l.n} ${l.n === 1 ? "entry" : "entries"} (${money(l.act)}) ›`)}</span>` : ""}</span><span class="amt">${l.t === "pay" ? `<b class="inc">+${money(l.amt)}</b>` : l.t === "extra" ? (l.act ? `<b class="inc">+${money(l.act)}</b>` : '<span class="muted">–</span>') : l.t === "inc" ? `<b class="inc">+${money(l.amt)}</b>` : `<b>${money(l.amt)}</b>`}</span></div>${l.t === "var" ? `<div class="track"><span class="fill ${c}" style="width:${p}%"></span>${Qd.state === "now" ? `<span class="pace" style="left:${Qd.frac * 100}%"></span>` : ""}</div>` : ""}${ed}</li>` };
    const un = sum(Qd.unplanned), ub = {}; Qd.unplanned.forEach(e => { const c = catOf("g", e.cat).name; ub[c] = (ub[c] || 0) + e.cents });
    const ul = Object.entries(ub).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, v]) => `${esc(c)} ${money(v)}`).join(" · ");
    return `<div class="card"><div class="row" style="margin:0;justify-content:space-between"><h2 style="margin:0">${Qd.q === 1 ? "First Half" : "Second Half"} <span class="muted small">(${Qd.start}–${Qd.end})</span></h2>${Qd.state === "now" ? '<span class="pill">Now</span>' : ""}</div>
    <div class="big q"><div><span class="muted">Most you can spend</span><b>${money(lim)}</b></div><div><span class="muted">Income</span><b class="inc">${money(Qd.planInc)}</b></div><div><span class="muted">Spent</span><b>${tap(reg("Spent · " + (Qd.q === 1 ? "First Half" : "Second Half"), [...Qd.exp.flatMap(l => l.ents), ...Qd.unplanned]), money(Qd.spent))}</b></div><div><span class="muted">${lft >= 0 ? "Left" : "Over"}</span><b class="${lft >= 0 ? "inc" : "neg"}">${money(Math.abs(lft))}</b></div></div>
    <div class="bstat ${t} small">${t === "bad" ? `Over this half's limit by ${money(-lft)}.` : t === "warn" ? `Going fast: ${money(lft)} left for this quincena.` : `${money(Math.max(0, lft))} left · ${Qd.planInc - lim >= 0 ? "this half's income covers the limit and saves " + money(Qd.planInc - lim) : "the limit is " + money(lim - Qd.planInc) + " more than this half's income, covered by what's left from the first half"}`}</div>
    <h3 class="ag">Income</h3><ul class="list blist">${Qd.inc.map(row).join("")}</ul>
    <h3 class="ag">Bills</h3><ul class="list blist">${Qd.L.filter(l => l.t === "bill").sort((a, b) => a.day - b.day).map(row).join("")}</ul>
    <h3 class="ag">Everyday spending</h3><ul class="list blist">${Qd.L.filter(l => l.t === "var").map(row).join("")}</ul>
    <h3 class="ag">Outside the plan</h3><p class="${un > 0 ? "" : "muted"}" style="margin:4px 0">${un > 0 ? `<b>${tap(reg("Outside the plan · " + (Qd.q === 1 ? "First Half" : "Second Half"), Qd.unplanned), money(un))}</b> in ${Qd.unplanned.length} entries${ul ? ": " + ul : ""}` : "Nothing outside the plan."}</p></div>`;
  }).join("");
  const td = new Date(); td.setHours(0, 0, 0, 0);
  const rn = RENEWALS.map(r => { let d = new Date(r.y || td.getFullYear(), r.m - 1, r.d); if (!r.y && d < td) d = new Date(td.getFullYear() + 1, r.m - 1, r.d); return { ...r, date: d, days: Math.round((d - td) / 864e5) } }).sort((a, b) => a.date - b.date);
  const yearly = RENEWALS.filter(r => !r.y).reduce((s, r) => s + r.amt, 0);
  $("#bRen").innerHTML = `<p class="muted" style="margin-top:0">Yearly charges that aren't in the two halves: ${money(yearly)} a year. Setting aside <b>${money(Math.round(yearly / 12))}</b> a month covers them.</p><ul class="list blist">` + rn.map(r => `<li class="bl"><div class="bh"><span class="t"><b>${esc(r.name)}</b><span class="${r.days <= 30 ? "st warn" : "muted"}">${MES[r.date.getMonth()]} ${r.date.getDate()}${r.y ? ", " + r.y : ""} · ${r.days === 0 ? "today" : r.days === 1 ? "tomorrow" : "in " + r.days + " days"}${r.tip ? " · " + r.tip : ""}</span></span><span class="amt"><b>${money(r.amt)}</b></span></div></li>`).join("") + "</ul>";
}
function saveBudget() { budget.updated = new Date().toISOString(); store.setMeta("budget", budget).catch(() => { }); renderBudget() }
$("#bTop").addEventListener("click", e => {
  if (e.target.dataset.capsave) { const v = Math.round(parseFloat(e.target.parentNode.querySelector("input").value) * 100); if (v > 0) budget.cap = v; budEdit = ""; saveBudget(); return }
  if (e.target.closest(".bedit")) return; if (e.target.closest("[data-cap]")) { budEdit = budEdit === "__cap" ? "" : "__cap"; renderBudget() } });
$("#bMonth").addEventListener("change", e => { budMonth = e.target.value; budEdit = ""; renderBudget() });
$("#bQs").addEventListener("click", e => {
  const s = e.target.dataset.bsave, d = e.target.dataset.bdel;
  if (s) { const v = Math.round(parseFloat(e.target.parentNode.querySelector("input").value) * 100); const l = budget.lines.find(x => x.id === s); if (l && v >= 0) { if (l.t === "pay") budget.lines.filter(x => x.t === "pay").forEach(x => x.amt = v); else l.amt = v } budEdit = ""; saveBudget(); return }
  if (d) { budget.lines = budget.lines.filter(x => x.id !== d); budEdit = ""; saveBudget(); return }
  if (e.target.closest(".bedit")) return;
  const li = e.target.closest("[data-bl]"); if (!li) return; budEdit = budEdit === li.dataset.bl ? "" : li.dataset.bl; renderBudget();
});
$("#bAdd").onclick = () => {
  const name = $("#bnName").value.trim(), amt = Math.round(parseFloat($("#bnAmt").value) * 100), q = +$("#bnQ").value, t = $("#bnT").value, w = $("#bnWords").value.trim();
  if (!name || !(amt > 0)) { $("#bnName").focus(); return }
  const re = (w || name).split(/[,]+/).map(x => x.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).filter(Boolean).join("|");
  budget.lines.push({ id: "u" + Date.now().toString(36), q, t, name, amt, day: q === 1 ? 1 : 16, re }); ["#bnName", "#bnAmt", "#bnWords"].forEach(s => $(s).value = ""); saveBudget();
};


/* ---------- invested money (CDs, treasury fund) ---------- */
function renderInvest() {
  const td = new Date(); td.setHours(0, 0, 0, 0);
  const L = invest.items.map(x => { const m = x.matures ? new Date(x.matures + "T00:00:00") : null; return { ...x, days: m ? Math.round((m - td) / 864e5) : null, est: x.rate && x.matures && x.bought ? Math.round(x.cents * x.rate / 100 * Math.max(0, (new Date(x.matures) - new Date(x.bought)) / 864e5) / 365) : 0 } }).sort((a, b) => (a.matures || "9999") < (b.matures || "9999") ? -1 : 1);
  const tot = L.reduce((s, x) => s + x.cents, 0), estAll = L.reduce((s, x) => s + x.est, 0);
  const intYr = [...allItems.values()].filter(x => !x.deleted && x.kind === "i" && x.cat === "intereses" && x.y === year && /fidelity/i.test(x.account || "")).reduce((s, x) => s + x.cents, 0);
  const capYr = sum(data.cap || []);
  const soon = L.filter(x => x.days != null && x.days >= 0 && x.days <= 45);
  $("#invTop").innerHTML = `<div class="big"><div><span class="muted">Invested</span><b>${money(tot)}</b><span class="muted small">${invest.asOf ? "as of " + fmtAsOf(invest.asOf) : ""}</span></div><div><span class="muted">Interest earned in ${year}</span><b class="inc">${tap(reg("Interest · " + year, [...allItems.values()].filter(x => !x.deleted && x.kind === "i" && x.cat === "intereses" && x.y === year && /fidelity/i.test(x.account || ""))), money(intYr))}</b><span class="muted small">CDs + money market</span></div></div>
  ${soon.length ? `<div class="bstat warn small">${soon.length} CD${soon.length > 1 ? "s" : ""} (${money(soon.reduce((s, x) => s + x.cents, 0))}) mature${soon.length > 1 ? "" : "s"} in ${Math.min(...soon.map(x => x.days))}–${Math.max(...soon.map(x => x.days))} days. Decide where it goes next before then.</div>` : ""}
  ${capYr ? `<p class="muted small" style="margin:4px 0 0">${money(capYr)} from the home sale came in this year. It's invested, so it isn't counted as income in Summary or Budget.</p>` : ""}`;
  $("#invList").innerHTML = L.map(x => { const ed = invEdit === x.id ? `<span class="bedit" style="width:100%"><input type="number" step="0.01" inputmode="decimal" value="${(x.cents / 100).toFixed(2)}" aria-label="Amount"><button class="btn main" data-isave="${x.id}" type="button">Save</button><button class="btn warn" data-idel="${x.id}" type="button">Remove</button></span>` : "";
    const sub = [x.rate ? x.rate + "%" : "", x.matures ? `matures ${MES[+x.matures.slice(5, 7) - 1]} ${+x.matures.slice(8, 10)}, ${x.matures.slice(0, 4)}` + (x.days != null && x.days >= 0 ? ` · in ${x.days} days` : " · matured") : "No fixed date", x.est ? `≈ ${money(x.est)} interest` : ""].filter(Boolean).join(" · ");
    return `<li class="acc t-save" data-inv="${x.id}"><span class="ai"><svg viewBox="0 0 24 24" aria-hidden="true">${ACC_ICON.save}</svg></span><span class="t"><b>${esc(x.name)}</b><span class="${x.days != null && x.days >= 0 && x.days <= 45 ? "st warn" : "muted"}">${esc(sub)}</span>${ed}</span><span class="aa"><b>${money(x.cents)}</b></span></li>` }).join("") || '<li class="empty">Nothing here yet.</li>';
}
function saveInvest() { invest.updated = new Date().toISOString(); store.setMeta("invest", invest).catch(() => { }); renderInvest() }
$("#invList").addEventListener("click", e => {
  const s = e.target.dataset.isave, d = e.target.dataset.idel;
  if (s) { const v = Math.round(parseFloat(e.target.parentNode.querySelector("input").value) * 100), x = invest.items.find(i => i.id === s); if (x && v >= 0) x.cents = v; invEdit = ""; saveInvest(); return }
  if (d) { invest.items = invest.items.filter(i => i.id !== d); invEdit = ""; saveInvest(); return }
  if (e.target.closest(".bedit")) return; const li = e.target.closest("[data-inv]"); if (!li) return; invEdit = invEdit === li.dataset.inv ? "" : li.dataset.inv; renderInvest();
});
$("#invAdd").onclick = () => { const name = $("#inName").value.trim(), c = Math.round(parseFloat($("#inAmt").value) * 100), r = parseFloat($("#inRate").value), m = $("#inMat").value; if (!name || !(c > 0)) { $("#inName").focus(); return } const n = new Date(); invest.items.push({ id: "i" + Date.now().toString(36), name, cents: c, rate: isNaN(r) ? null : r, matures: m || null, bought: n.toISOString().slice(0, 10) }); invest.asOf = n.toISOString().slice(0, 10); ["#inName", "#inAmt", "#inRate", "#inMat"].forEach(s => $(s).value = ""); saveInvest() };

/* ---------- share (sync by file) ---------- */
async function buildExport(withPhotos) {
  const items = [...allItems.values()];
  let receipts = [];
  if (withPhotos) { const used = new Set(items.filter(x => x.receipt && !x.deleted).map(x => x.receipt)); receipts = (await store.allReceipts()).filter(r => used.has(r.id)) }
  return { app: "misgastos", v: 1, from: me, device: deviceId, exported: new Date().toISOString(), settings: { categories: cats.g, incomeCats: cats.i, accounts, updated: settingsUpdated }, budget, balances, ledger, invest, items, receipts };
}
$("#shareBtn").onclick = async () => {
  const btn = $("#shareBtn"); btn.disabled = true;
  const sst = $("#shareStatus"); sst.classList.add("show"); sst.textContent = "Preparing the file…";
  try {
    const json = JSON.stringify(await buildExport($("#withPhotos").checked));
    const name = `my-expenses-from-${me}-${todayStr()}.json`;
    let file = new File([json], name, { type: "application/json" });
    let shared = false;
    if (navigator.canShare) {
      if (!navigator.canShare({ files: [file] })) file = new File([json], name.replace(".json", ".txt"), { type: "text/plain" });
      if (navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: "Spendosaurus", text: `Spendosaurus data from ${me}` }); shared = true }
        catch (e) { if (e.name === "AbortError") { sst.textContent = "Not sent."; btn.disabled = false; return } }
      }
    }
    if (!shared) { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
    syncMeta.sent = new Date().toISOString(); await store.setMeta("sync", syncMeta);
    sst.textContent = shared ? `Done. Now ${other()} taps "Receive file" and picks it.` : `Saved "${file.name}" to Downloads. Send it to ${other()} with Quick Share or WhatsApp.`;
    render();
  } catch (e) { console.warn(e); sst.textContent = "Couldn't prepare the file." }
  btn.disabled = false;
};
$("#recvBtn").onclick = () => $("#recvFile").click();
$("#recvFile").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  const sst = $("#shareStatus"); sst.classList.add("show"); sst.textContent = "Merging the data…";
  let p; try { p = JSON.parse(await f.text()) } catch { sst.textContent = "That file isn't from Spendosaurus."; return }
  if (!p || p.app !== "misgastos" || !Array.isArray(p.items)) { sst.textContent = "That file isn't from Spendosaurus."; return }
  const r = await mergeIn(p); ensureCats();
  sst.textContent = `Done! From ${p.from || "the other person"}: ${r.added} new, ${r.updated} updated, ${r.removed} deleted${r.photos ? `, ${r.photos} photos` : ""}.` + (r.added + r.updated + r.removed === 0 ? " You were already in sync." : "");
};
const okColor = c => /^#[0-9a-f]{6}$/i.test(c) ? c : "#8c8c7a";
// Categories added for the family after launch: each is added once on every device, and stays deleted if someone deletes it.
const CAT_ADDS = [{ k: "g", id: "fuel", name: "Fuel", hint: "fuel, gas, gasoline, gas station, gasolina, Speedway, Shell, Exxon, Mobil, Sunoco, Costco gas", color: "#a78bfa" }, { k: "g", id: "parking", name: "Parking", hint: "parking, garage, parking meter, meter, estacionamiento, parqueo, ParkMobile, SpotHero, Passport parking", color: "#a78bfa" }, { k: "g", id: "hallacas-2026", name: "Hallacas 2026", hint: "hallacas, hallaca, hojas de plátano, banana leaves, harina pan, onoto, pabilo" }, { k: "g", id: "kitchen-utensils", name: "Kitchen Utensils", hint: "kitchen utensils, utensils, utensilios, utensilios de cocina, cookware, pots, pans, knives, spatula, cutting board, bakeware", color: "#4da3ff" }, { k: "g", id: "tolls", name: "Tolls", hint: "tolls, toll, e-zpass, ezpass, e zpass, fastrak, sunpass, peaje, peajes", color: "#a78bfa" }, { k: "g", id: "car-payment", name: "Car payment", hint: "car payment, car payments, car loan, auto loan, bmw payment, mini payment, bmw financial, bmwfs, mini financial, pago del carro, pago del auto", color: "#a78bfa" }, { k: "g", id: "rx", name: "Prescribed Medications", hint: "prescription, prescriptions, prescribed, rx, medication, medications, medicine, medicines, medicamentos, receta, cost plus drug", color: "#f472b6" }];
const CAT_RENAME = { vivienda: ["Housing (rent, mortgage, HOA)", "Rent & housing"], servicios: ["Utilities (power, water, gas)", "Utilities"], carro: ["Gas, parking & tolls", "Gas & parking"] };
async function renameCats() { const done = (await store.getMeta("catRen")) || 0; if (done >= 3) return; let ch = false; for (const [id, [from, to]] of Object.entries(CAT_RENAME)) { const c = cats.g.find(c => c.id === id); if (c && c.name === from && from !== to) { c.name = to; ch = true } } { const c0 = cats.g.find(c => c.id === "carro"); if (c0 && c0.name === "Car & transport") { c0.name = "Gas & parking"; ch = true } } const car = cats.g.find(c => c.id === "carro"); if (car && /bmw payment/i.test(car.hint || "")) { car.hint = car.hint.replace(/bmw payment,?\s*/i, ""); ch = true } await store.setMeta("catRen", 3); if (ch) saveCats(true) }
// Dec 2026: Fuel and Parking became their own subcategories of Car & transport; "Gas & parking" keeps the rest (car wash, rides, rentals).
const FUEL_RE = /speedway|shell|mobil|sunoco|exxon|citgo|gulf|chevron|\bbp\b|marathon|costco gas|7-eleven|wawa|irving|fuel|gasoline/i, PARK_RE = /park|\bprk\b|garage|pspt|prudential|laz |meter|storrow|spothero|city of somerville|fine arts|mass general brigham/i;
async function splitCarCats() {
  if (await store.getMeta("carSplit")) return; await store.setMeta("carSplit", 1);
  for (const c of CAT_ADDS.filter(c => c.id === "fuel" || c.id === "parking")) { let x = cats.g.find(y => y.id === c.id); if (!x) { const i = cats.g.findIndex(y => y.id === "otros"); cats.g.splice(i < 0 ? cats.g.length : i, 0, x = { id: c.id, name: c.name, hint: c.hint, color: c.color }) } else { x.name = c.name; x.hint = c.hint } x.group = "car" }
  const car = cats.g.find(c => c.id === "carro"); if (car) { car.name = "Car wash, rides & other"; car.hint = DEF.g.find(c => c.id === "carro")?.hint || car.hint }
  const to = x => { const m = `${x.merchant || ""} ${x.note || ""}`; return FUEL_RE.test(m) ? "fuel" : PARK_RE.test(m) ? "parking" : null };
  const now = new Date().toISOString(), mv = [];
  for (const x of allItems.values()) { if (x.deleted) continue; const t = to(x); if (!t) continue; let ch = false; const y = { ...x };
    if (y.cat === "carro" && !y.splits) { y.cat = t; ch = true }
    if (y.splits) { y.splits = y.splits.map(s => s.cat === "carro" ? (ch = true, { ...s, cat: t }) : s); if (ch) y.cat = y.splits.reduce((a, b) => b.cents > a.cents ? b : a).cat }
    if (ch) { y.updated = now; mv.push(y) } }
  if (mv.length) { await store.putItems(mv); mv.forEach(x => allItems.set(x.id, x)) } saveCats(true);
}
async function retireCats() {
  if (await store.getMeta("retiredKS")) return; await store.setMeta("retiredKS", 1);
  const i = cats.g.findIndex(c => c.id === "kitchen-supplies"); if (i < 0) return;
  cats.g.splice(i, 1); if (!cats.g.some(c => c.id === "kitchen-utensils")) return saveCats(true);
  const now = new Date().toISOString(), mv = [...allItems.values()].filter(x => !x.deleted && x.cat === "kitchen-supplies").map(x => ({ ...x, cat: "kitchen-utensils", updated: now }));
  if (mv.length) { await store.putItems(mv); mv.forEach(x => allItems.set(x.id, x)) } saveCats(true);
}
async function fixUtensilHint() {
  if (await store.getMeta("ksBack")) return; await store.setMeta("ksBack", 1);
  const c = cats.g.find(c => c.id === "kitchen-utensils"); if (c && /kitchen supplies|suministros/i.test(c.hint || "")) { c.hint = c.hint.replace(/,?\s*(kitchen supplies|suministros de cocina)/gi, ""); saveCats(true) }
}
async function addNewCats() { const done = (await store.getMeta("catAdded")) || []; let add = false; for (const c of CAT_ADDS) { if (done.includes(c.id)) continue; done.push(c.id); if (cats[c.k].some(x => x.id === c.id)) continue; const i = cats[c.k].findIndex(x => x.id === "otros"); cats[c.k].splice(i < 0 ? cats[c.k].length : i, 0, { id: c.id, name: c.name, hint: c.hint, color: c.color || "#fb923c" }); add = true } await store.setMeta("catAdded", done); if (add) saveCats(true) }
function ensureCats() { let add = false; for (const k of ["g", "i"]) { const have = new Set(cats[k].map(c => c.id)); const used = new Set([...allItems.values()].filter(x => x.kind === k && !x.deleted).flatMap(parts).map(x => x.cat)); const miss = DEF[k].filter(c => !have.has(c.id) && used.has(c.id)); if (miss.length) { add = true; const i = cats[k].findIndex(c => c.id === "otros"); cats[k].splice(i < 0 ? cats[k].length : i, 0, ...miss.map(c => ({ ...c }))) } } if (add) saveCats(true) }
async function mergeIn(p) {
  let added = 0, updated = 0, removed = 0, photos = 0; const changed = [];
  for (const x of p.items) {
    if (!x || typeof x.id !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date || "") || !["g", "i"].includes(x.kind)) continue;
    const cur = allItems.get(x.id);
    if (!cur) { if (!x.deleted) added++; changed.push(x) }
    else if (String(x.updated) > String(cur.updated)) { if (x.deleted && !cur.deleted) removed++; else if (!x.deleted) updated++; changed.push(x) }
  }
  const clean = changed.map(x => { const o = { account: x.account ? String(x.account).slice(0, 80) : "", id: x.id, kind: x.kind, cents: Math.round(+x.cents || 0), merchant: String(x.merchant || ""), cat: String(x.cat || "otros"), date: x.date, y: +x.date.slice(0, 4), note: String(x.note || ""), receipt: x.receipt ? String(x.receipt) : null, src: String(x.src || ""), by: String(x.by || ""), created: String(x.created || x.updated || ""), updated: String(x.updated || ""), deleted: !!x.deleted }; if (x.sfCat) o.sfCat = String(x.sfCat); if (x.sub) o.sub = String(x.sub).slice(0, 60); if (x.grp) o.grp = String(x.grp).slice(0, 40); if (Array.isArray(x.splits) && x.splits.length > 1) { const sp = x.splits.slice(0, 20).map(t => ({ cat: String(t.cat || "otros").slice(0, 40), cents: Math.round(+t.cents || 0), ...(t.sub ? { sub: String(t.sub).slice(0, 60) } : {}) })); if (sp.reduce((a, t) => a + t.cents, 0) === o.cents) o.splits = sp } if (x.pending) o.pending = true;  return o });
  await store.putItems(clean); clean.forEach(x => allItems.set(x.id, x));
  if (Array.isArray(p.receipts) && p.receipts.length) {
    const have = new Set(await store.receiptIds());
    const nw = p.receipts.filter(r => r && typeof r.id === "string" && !have.has(r.id) && /^data:image\/(jpeg|png|webp);base64,/.test(r.data || ""));
    if (nw.length) { await store.putReceipts(nw.map(r => ({ id: r.id, data: r.data }))); photos = nw.length }
  }
  if (p.budget && Array.isArray(p.budget.lines) && p.budget.lines.length && (p.budget.v || 1) >= BUD_V && String(p.budget.updated || "") > String(budget.updated || "")) { budget = { v: BUD_V, acc: undefined, cap: +p.budget.cap > 0 ? Math.round(+p.budget.cap) : 1076826, qcap: Array.isArray(p.budget.qcap) ? p.budget.qcap.map(x => Math.round(+x) || 0) : [404186, 672640], qinc: Array.isArray(p.budget.qinc) ? p.budget.qinc.map(x => Math.round(+x) || 0) : [576495, 571495], lines: p.budget.lines.filter(l => l && typeof l.id === "string" && ["inc", "bill", "var", "pay", "extra"].includes(l.t)).map(l => ({ anchor: l.anchor ? String(l.anchor).slice(0, 10) : undefined, id: l.id, q: +l.q === 2 ? 2 : 1, t: l.t, name: String(l.name || "").slice(0, 80), acc: l.acc ? String(l.acc).slice(0, 60) : undefined, amt: Math.round(+l.amt || 0), day: +l.day || 1, re: l.re ? String(l.re).slice(0, 200) : undefined, cats: Array.isArray(l.cats) ? l.cats.map(String) : undefined, min: l.min != null ? +l.min : undefined, max: l.max != null ? +l.max : undefined })), updated: String(p.budget.updated) }; await store.setMeta("budget", budget) }
  if (p.ledger && typeof p.ledger === "object") { let ch = false; for (const [a, L] of Object.entries(p.ledger)) { if (!L || typeof L.rows !== "object") continue; const c = ledger[a]; if (!c || String(L.updated || "") > String(c.updated || "")) { const rows = {}; for (const [k, r] of Object.entries(L.rows).slice(0, 5000)) if (r && /^\d{4}-\d{2}-\d{2}$/.test(r.d) && typeof r.c === "number") rows[String(k).slice(0, 40)] = { d: r.d, c: Math.round(r.c), ...(r.p ? { p: 1 } : {}), ...(r.t ? { t: String(r.t).slice(0, 14) } : {}) }; ledger[String(a).slice(0, 80)] = { rows, upto: String(L.upto || "").slice(0, 10), updated: String(L.updated || "") }; ch = true } } if (ch) await store.setMeta("ledger", ledger) }
  if (p.balances && typeof p.balances === "object") { let ch = false; for (const [a, b] of Object.entries(p.balances)) { if (!b || typeof b.cents !== "number" || !/^\d{4}-\d{2}-\d{2}$/.test(b.asOf || "")) continue; const c = balances[a]; if (!c || String(b.updated || "") > String(c.updated || "")) { balances[String(a).slice(0, 80)] = { cents: Math.round(b.cents), asOf: b.asOf, updated: String(b.updated || "") }; ch = true } } if (ch) await store.setMeta("balances", balances) }
  if (p.invest && Array.isArray(p.invest.items) && String(p.invest.updated || "") > String(invest.updated || "")) { invest = { asOf: /^\d{4}-\d{2}-\d{2}$/.test(p.invest.asOf || "") ? p.invest.asOf : "", updated: String(p.invest.updated), items: p.invest.items.filter(x => x && typeof x.id === "string" && typeof x.cents === "number").map(x => ({ id: x.id, name: String(x.name || "").slice(0, 100), cents: Math.round(x.cents), rate: typeof x.rate === "number" ? x.rate : null, matures: /^\d{4}-\d{2}-\d{2}$/.test(x.matures || "") ? x.matures : null, bought: /^\d{4}-\d{2}-\d{2}$/.test(x.bought || "") ? x.bought : null })) }; await store.setMeta("invest", invest) }
  const st = p.settings;
  if (st && String(st.updated || "") > String(settingsUpdated || "") && Array.isArray(st.categories) && Array.isArray(st.incomeCats)) {
    const ok = c => c && typeof c.id === "string" && typeof c.name === "string";
    const conv = c => ({ id: c.id, name: c.name, hint: String(c.hint || ""), color: softColor(okColor(c.color)), ...(c.group ? { group: String(c.group).slice(0, 20) } : {}) });
    cats.g = st.categories.filter(ok).map(conv); cats.i = st.incomeCats.filter(ok).map(conv);
    settingsUpdated = String(st.updated); await store.setMeta("settings", { categories: cats.g, incomeCats: cats.i, accounts, updated: settingsUpdated });
  }
  if (st && Array.isArray(st.accounts)) { const add = st.accounts.filter(a => typeof a === "string" && a.trim() && !accounts.includes(a)).map(a => a.trim().slice(0, 60)); if (add.length) { accounts.push(...add); await store.setMeta("settings", { categories: cats.g, incomeCats: cats.i, accounts, updated: settingsUpdated }) } }
  syncMeta.recv = new Date().toISOString(); await store.setMeta("sync", syncMeta);
  rebuild();
  return { added, updated, removed, photos };
}

/* ---------- Google Drive sync UI ---------- */
let gs = { state: "off" };
const ago = iso => { if (!iso) return ""; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) };
function paintSync() {
  const on = gs.state !== "off", chip = $("#syncChip");
  chip.hidden = !on; chip.className = "syncchip " + gs.state;
  chip.textContent = { syncing: "Syncing…", ok: "✓ Synced " + ago(gs.last), needtap: "↻ Tap to sync", offline: "Offline", error: "⚠ Tap to sync" }[gs.state] || "";
  $("#gOn").hidden = on; $("#gNow").hidden = !on; $("#gOff").hidden = !on; $("#gNow").disabled = gs.state === "syncing";
  $("#gState").innerHTML = !on ? "" : `<b>${{ syncing: "Syncing with Google Drive…", ok: "On · last synced " + ago(gs.last), needtap: "On · tap Sync now to get the latest" + (gs.last ? ` (last synced ${ago(gs.last)})` : ""), offline: "On · offline, will sync when you're back online", error: "On · " + esc(gs.msg || "sync didn't finish") }[gs.state]}</b>`;
}
setInterval(() => { if (gs.state === "ok") paintSync() }, 30000);
$("#syncChip").onclick = () => syncNow(true);
$("#gNow").onclick = () => syncNow(true);
$("#gOn").onclick = () => syncConnect();
$("#gOff").onclick = () => syncDisconnect();
/* ---------- bank CSVs dropped in Drive's "Banking CSV Files" folder ---------- */
// The bank's own balance printed in its CSV (e.g. Fidelity "Cash Balance") becomes the account balance.
function balFromCsv(acc, b) {
  if (!b || !acc || accInfo(acc).t === "card") return false;
  const cur = balances[acc]; if (cur && cur.asOf > b.date) return false;
  if (cur && cur.asOf === b.date && cur.cents === b.cents) return false;
  balances[acc] = { cents: b.cents, asOf: b.date, updated: new Date().toISOString(), src: "csv" }; store.setMeta("balances", balances).catch(() => { }); return true;
}
// Every row of the bank's file (purchases, deposits, transfers, card payments, investments, processing) is kept
// per account for the balance only; transfers and payments still stay out of spending and income.
function ledgerFromCsv(acc, rows) {
  if (!acc || accInfo(acc).t === "card" || !rows?.length) return;
  const L = ledger[acc] || { rows: {}, upto: "" };
  for (const [k, r] of Object.entries(L.rows)) if (r.p) delete L.rows[k];          // processing rows are re-listed by each new file
  for (const r of rows) if (r.cents) L.rows[r.key] = { d: r.date, c: r.cents, ...(r.skip === "pending" ? { p: 1 } : {}), ...(r.skip && r.skip !== "pending" ? { t: r.skip } : {}) };
  const top = rows.reduce((m, r) => r.date > m ? r.date : m, ""); if (top > L.upto) L.upto = top;
  L.updated = new Date().toISOString(); ledger[acc] = L; store.setMeta("ledger", ledger).catch(() => { });
}
// Balance + anything on the account after that day (including processing) = what to expect today.
function expectedBal(acc) {
  const b = balances[acc], L = ledger[acc]; if (!b) return null;
  if (L) { let c = b.cents, n = 0; for (const r of Object.values(L.rows)) if (r.p || r.d > b.asOf) { c += r.c; n++ }
    for (const x of allItems.values()) { if (x.deleted || x.pending || accName(x.account) !== acc || x.date <= (L.upto > b.asOf ? L.upto : b.asOf)) continue; c += x.kind === "i" ? x.cents : -x.cents; n++ }
    return n ? { cents: c, n } : null }
  return expectedBal0(acc);
}
function expectedBal0(acc) { const b = balances[acc]; if (!b) return null; let c = b.cents, n = 0; for (const x of allItems.values()) { if (x.deleted || accName(x.account) !== acc || x.date <= b.asOf) continue; c += x.kind === "i" ? x.cents : -x.cents; n++ } return n ? { cents: c, n } : null }
async function importCsvFromDrive(name, text, fid, accOver) {
  const head = text.slice(0, 400).toLowerCase();
  if (/payee/.test(head) && /category/.test(head) && /exclusion|reviewed/.test(head)) return { acc: "", added: 0, note: "Simplifi export: bring it in by hand on Settings" };
  let r; try { r = readBankCSV(text, name) } catch { return { acc: "", added: 0, note: "couldn't read it" } }
  const acc = accOver || guessAcc(name, r.fmt);
  const pend = (await store.getMeta("csvPending")) || [];
  if (!acc) { if (!pend.some(p => p.id === fid)) { pend.push({ id: fid, name, fmt: r.fmt, n: r.rows.length }); await store.setMeta("csvPending", pend) } paintCsvNote(); return { needsAcc: true } }
  const keep = csvState; let P; csvState = { ...r, name, acc, from: `${new Date().getFullYear()}-01-01`, over: {} }; try { P = csvPlan() } finally { csvState = keep }
  const B = csvItems(P, acc, "csv-drive"), items = B.add;
  ledgerFromCsv(acc, r.rows); const balUp = balFromCsv(acc, r.balance); if (balUp && !B.all.length) rebuild();
  if (B.all.length) { await store.putItems(B.all); B.all.forEach(x => allItems.set(x.id, x)); ensureCats(); rebuild() }
  if (pend.some(p => p.id === fid)) await store.setMeta("csvPending", pend.filter(p => p.id !== fid));
  return { acc, added: items.length, have: P.have.length, skip: P.skip.filter(x => x.skip !== "zero" && x.skip !== "pending").length, pendAdded: B.pend.length, posted: B.drop.length, matched: B.fix.length, bal: balUp ? r.balance : null, ids: [...items, ...B.pend].map(x => x.id) };
}
let csvMsg = null;
async function paintCsvNote() {
  const box = $("#csvNote"), pend = (await store.getMeta("csvPending")) || [];
  let h = "";
  if (csvMsg?.needAccess) h += `<div class="cn"><span>📂 Spendo needs your OK to read the <b>Banking CSV Files</b> folder in Google Drive.</span><button class="btn main" type="button" id="cnAllow">Allow</button></div>`;
  if (csvMsg?.done) for (const d of csvMsg.done) { const items = (d.ids || []).map(id => allItems.get(id)).filter(Boolean); h += `<div class="cn"><span>📥 <b>${esc(d.name)}</b>${d.acc ? ` → ${esc(d.acc)}` : ""}: ${d.added ? `<b>${d.added} new</b> added` : "nothing new"}${d.have ? ` · ${d.have} already in the app` : ""}${d.pendAdded ? ` · <b>${d.pendAdded} processing</b> shown until they post` : ""}${d.matched ? ` · ${d.matched} matched to what you had entered yourself` : ""}${d.posted ? ` · ${d.posted} processing entr${d.posted > 1 ? "ies" : "y"} updated (posted or cancelled)` : ""}${d.skip ? ` · ${d.skip} skipped (card payments, transfers)` : ""}${d.note ? ` · ${esc(d.note)}` : ""}${d.bal ? ` · balance updated to <b>${money(d.bal.cents)}</b> (${esc(d.bal.date)})` : ""}.</span>${items.length ? tap(reg("New from " + d.name, items.sort(byDate)), "Review") : ""}<button class="linkbtn cnX" type="button" aria-label="Dismiss">×</button></div>` }
  const dups = findDupes();
  if (dups.length) h += `<div class="cn"><span>🔁 <b>${dups.length} possible duplicate${dups.length > 1 ? "s" : ""}</b>: the same amount and store entered twice within a few days.</span>${tap(reg("Possible duplicates · delete the extra copy", dups.flatMap(d => [d.a, d.b])), "Review")}<button class="linkbtn" type="button" id="cnDupOk">They're all different</button></div>`;
  for (const p of pend) h += `<div class="cn"><span>📂 <b>${esc(p.name)}</b> (${p.n} rows) — which account is it?</span><select data-pacc="${esc(p.id)}"><option value="">Choose…</option>${allAccounts().filter(a => !accInfo(a).closed).map(a => `<option>${esc(a)}</option>`).join("")}</select></div>`;
  box.innerHTML = h; box.hidden = !h;
}
$("#csvNote").addEventListener("click", e => {
  if (e.target.id === "cnAllow") { csvMsg = null; paintCsvNote(); syncNow(true) }
  if (e.target.classList.contains("cnX")) { csvMsg = null; paintCsvNote() }
  if (e.target.id === "cnDupOk") { dupIgnore = [...new Set([...dupIgnore, ...findDupes().map(d => d.key)])].slice(-500); store.setMeta("dupIgnore", dupIgnore); paintCsvNote() }
});
$("#csvNote").addEventListener("change", async e => {
  const id = e.target.dataset.pacc; if (!id || !e.target.value) return; const pend = (await store.getMeta("csvPending")) || [], p = pend.find(x => x.id === id);
  try { const res = await importPendingCsv(id, p.name, e.target.value); csvMsg = { done: [{ name: p.name, ...res }] }; paintCsvNote() } catch (err) { console.warn(err); toast("Couldn't bring that file in. Tap Sync and try again.") }
});
store.getMeta("csvPendV").then(v => { if ((v || 0) < 3) { store.setMeta("csvSeen", {}); store.setMeta("csvPendV", 3) } });
paintCsvNote();
initSync({ importCsv: importCsvFromDrive, onCsv: m => { if (m.copied) { toast(`Saved ${m.copied.length} CSV file${m.copied.length > 1 ? "s" : ""} in Google Drive.`); return } csvMsg = m.needAccess ? { needAccess: true } : { done: m.done }; paintCsvNote() }, getMeta: k => store.getMeta(k), setMeta: (k, v) => store.setMeta(k, v), build: () => buildExport(false), merge: async p => { await mergeIn(p); ensureCats() }, onStatus: s => { gs = s; paintSync() } });

/* ---------- startup ---------- */
function showApp(on) { document.querySelectorAll("#app > section").forEach(x => x.style.display = on ? "" : "none"); $("#hello").hidden = on }
async function setMe(name) { me = name.trim().slice(0, 30); if (!me) return; await store.setMeta("me", me); showApp(true); rebuild(); route() }
document.querySelectorAll("[data-me]").forEach(b => b.onclick = () => setMe(b.dataset.me));
$("#meOtherBtn").onclick = () => setMe($("#meOther").value);
$("#meChange").onclick = () => { showApp(false); scrollTo(0, 0) };
(async () => {
  try {
    deviceId = await store.getMeta("device"); if (!deviceId) { deviceId = Math.random().toString(36).slice(2, 10); await store.setMeta("device", deviceId) }
    const st = await store.getMeta("settings");
    if (st && Array.isArray(st.categories) && st.categories.length) { cats.g = st.categories.map(c => ({ ...c, color: softColor(c.color) })); if (Array.isArray(st.incomeCats) && st.incomeCats.length) cats.i = st.incomeCats.map(c => ({ ...c, color: softColor(c.color) })); settingsUpdated = st.updated || ""; if (Array.isArray(st.accounts) && st.accounts.length) { accounts = st.accounts.slice(); for (const a of ACC_DEF) if (!accounts.includes(a)) accounts.push(a) } }
    lastAcc = (await store.getMeta("lastAcc")) || "";
    syncMeta = (await store.getMeta("sync")) || {};
    for (const x of await store.allItems()) allItems.set(x.id, x);
    { const bd = await store.getMeta("budget"); if (bd && Array.isArray(bd.lines) && bd.lines.length && (bd.v || 1) >= BUD_V) budget = bd }
    balances = (await store.getMeta("balances")) || {}; ledger = (await store.getMeta("ledger")) || {};
    { const iv = await store.getMeta("invest"); if (iv && Array.isArray(iv.items)) invest = iv }
    ensureCats(); await addNewCats(); await renameCats(); await retireCats(); await fixUtensilHint(); await splitCarCats(); await mergeAllGroups();
    me = await store.getMeta("me");
  } catch (e) { console.warn(e); note("This browser won't let me save data. Open the installed app or regular Chrome (not Incognito).") }
  if (!me) showApp(false);
  rebuild(); route();
  store.persist();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    const had = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !reloaded) { reloaded = true; sessionStorage.setItem("updated", "1"); location.reload() } });
    navigator.serviceWorker.register("sw.js").then(reg => { const chk = () => reg.update().catch(() => { }); chk(); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") chk() }); setInterval(chk, 30 * 60e3) }).catch(() => { });
    try { if (sessionStorage.getItem("updated")) { sessionStorage.removeItem("updated"); setTimeout(() => toast("Spendosaurus was updated to the newest version."), 600) } } catch { }
  }
})();
