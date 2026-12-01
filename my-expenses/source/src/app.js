// Spendosaurus — main app
import { store } from "./store.js";
import { ocr, parseReceiptText } from "./receipt.js";
import { sfDefault, sfRows } from "./simplifi.js";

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
    ["restaurantes", "Restaurants & coffee", "restaurant, Cava, ice cream, fast food, bar, lunch, dinner, Starbucks, coffee, restaurante, cena"], ["carro", "Car & transport", "BMW payment, gas, gasoline, fuel, parking, toll, car wash, Uber, Lyft, registration, gasolina"],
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
const accName = raw => { const t = String(raw || "").replace(/[\u00a0®]/g, " ").replace(/\s+/g, " ").trim(); return t ? (ACC_MAP[t.toLowerCase()] || t) : "" };
let accounts = ACC_DEF.slice(), lastAcc = "";
function allAccounts() { const set = new Set(accounts); for (const x of allItems.values()) { const a = accName(x.account); if (a && !x.deleted) set.add(a) } return [...set] }
const accOptions = sel => `<option value="">No account</option>` + allAccounts().map(a => `<option ${a === sel ? "selected" : ""}>${esc(a)}</option>`).join("");

let me = null, deviceId = null, allItems = new Map(), settingsUpdated = "", syncMeta = {};
let cats = { g: DEF.g.map(c => ({ ...c })), i: DEF.i.map(c => ({ ...c })) }, data = { g: [], i: [] }, year = new Date().getFullYear();
let pending = [], pendingReceipt = null, fKind = "g";
const catOf = (k, id) => cats[k].find(c => c.id === id) || cats[k].find(c => c.id === "otros") || { id: "otros", name: "Other", color: "#cbd5e1" };
const note = t => { const n = $("#note"); n.textContent = t || ""; n.classList.toggle("show", !!t) };
const status = t => { const s = $("#status"); s.textContent = t || ""; s.classList.toggle("show", !!t) };
const sum = a => a.reduce((s, e) => s + (e.cents || 0), 0);
const byDate = (a, b) => b.date.localeCompare(a.date) || String(b.created).localeCompare(String(a.created));

/* ---------- views ---------- */
const VIEWS = ["add", "summary", "accounts", "activity", "share", "settings"];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "add";
  VIEWS.forEach(x => $("#v-" + x).hidden = x !== v); document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.dataset.v === v)); render();
}
addEventListener("hashchange", route);
const catOptions = (k, sel) => cats[k].map(c => `<option value="${esc(c.id)}" ${c.id === sel ? "selected" : ""}>${esc(c.name)}</option>`).join("");
function row(e) {
  const c = catOf(e.kind, e.cat); const [, m, d] = e.date.split("-"); const inc = e.kind === "i";
  return `<li data-id="${esc(e.id)}" data-k="${e.kind}"><span class="dot" style="background:${esc(c.color)}"></span><span class="t"><b>${esc(e.merchant || c.name)}</b><span class="muted">${inc ? "Income · " : ""}${esc(c.name)} · ${MES[+m - 1]} ${+d}${e.note ? " · " + esc(e.note) : ""}${e.account ? " · " + esc(accName(e.account)) : ""}${e.receipt ? " · with receipt" : ""}</span></span><span class="amt${inc ? " inc" : ""}">${inc ? "+" : ""}${money(e.cents)}</span></li>`;
}
function bars(k, list) {
  const by = {}; list.forEach(e => { const id = catOf(k, e.cat).id; by[id] = (by[id] || 0) + e.cents });
  const s = Object.entries(by).sort((a, b) => b[1] - a[1]); const max = Math.max(...s.map(x => x[1]), 1);
  return s.map(([id, v]) => { const c = catOf(k, id); return `<button class="bar" data-cat="${esc(id)}" data-k="${k}" type="button"><span class="nm"><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}</span><span class="track"><span class="fill" style="display:block;width:${Math.max(2, Math.max(0, v) / max * 100)}%;background:${esc(c.color)}"></span></span><span class="amt">${money(v)}</span></button>` }).join("") || '<p class="muted">Nothing yet this year.</p>';
}
const ACC_INFO = {
  "Fidelity Cash Management": { t: "bank", own: "Joint", note: "Paychecks, rent, utilities" },
  "DCU Free Checking": { t: "bank", own: "Pete", note: "Mami's transfers arrive here" },
  "X Money": { t: "bank", own: "Pete", note: "Pete's paycheck goes here" },
  "Citi Checking (closed)": { t: "bank", closed: true, note: "Closed · history until Nov 2026" },
  "Citi Accelerate Savings": { t: "save" }, "DCU Primary Savings": { t: "save", own: "Pete" },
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
    return `<li class="acc t-${f.t}${f.closed ? " closed" : ""}" data-acc="${esc(a)}"><span class="ai"><svg viewBox="0 0 24 24" aria-hidden="true">${ACC_ICON[f.t]}</svg></span><span class="t"><b>${esc(a)}</b><span class="muted">${esc(sub)}</span></span><span class="aa">${y.i ? `<b class="inc">+${money(y.i)}</b>` : ""}${y.g > 0 ? `<b>−${money(y.g)}</b>` : y.g < 0 ? `<b class="inc">+${money(-y.g)} back</b>` : ""}${!y.i && !y.g ? '<span class="muted">–</span>' : ""}</span></li>` };
  let h = ""; for (const [t, label] of ACC_GROUPS) { const L = open.filter(a => accInfo(a).t === t).sort((a, b) => st[b].n - st[a].n); if (L.length) h += `<h3 class="ag">${label}</h3><ul class="list accs">${L.map(li).join("")}</ul>` }
  if (closed.length) h += `<h3 class="ag">Closed</h3><ul class="list accs">${closed.map(li).join("")}</ul>`;
  $("#accGroups").innerHTML = h || '<p class="muted">No accounts yet.</p>';
}
const MAMI_LBL = [[/insur|seguro|commonwealth/i, "Health insurance"], [/pharm|medic/i, "Pharmacy & medicines"], [/co-?pay|doctor/i, "Doctor co-payments"], [/furnit|bedroom/i, "Furniture & bedroom"], [/gift/i, "Gifts"], [/cloth|shoe/i, "Clothes & shoes"], [/air|flight|jetblue|pasaje/i, "Travel"], [/real id|ship|mail/i, "Errands & paperwork"]];
function mamiSub(e) { const t = (e.sfCat || "") + " " + (e.note || "") + " " + (e.merchant || ""); for (const [r, l] of MAMI_LBL) if (r.test(t)) return l; return "Other" }
function mamiSubOld(e) { if (e.sfCat) { const p = e.sfCat.split(":"); if (p[0] === "Mami") return p.slice(1).join(" › ") || "Other"; return p[p.length - 1] }
  const t = (e.note || "") + " " + (e.merchant || ""); return /insur|seguro/i.test(t) ? "Mami Health Insurance" : /pasaje|flight|jetblue|vuelo/i.test(t) ? "Travel" : "Other" }
function renderMami(G, I) {
  const g = G.filter(e => e.cat === "mami"), i = I.filter(e => e.cat === "mami"), gi = sum(i), go = sum(g), net = gi - go;
  $("#mIn").textContent = money(gi); $("#mOut").textContent = money(go); $("#mNet").textContent = money(Math.abs(net)); $("#mNet").className = net >= 0 ? "inc" : "";
  $("#mNetL").textContent = net >= 0 ? "Left from Mami's money" : "We put in";
  $("#mamiSub").textContent = `In ${year}: everything Mami gave us and everything we spent on her. Her reimbursements are counted against what we spent.`;
  const by = {}; g.forEach(e => { const k = mamiSub(e); by[k] = (by[k] || 0) + e.cents });
  const ent = Object.entries(by).sort((a, b) => b[1] - a[1]), max = Math.max(...ent.map(x => x[1]), 1), col = catOf("g", "mami").color;
  $("#mBars").innerHTML = ent.length ? '<h3 style="margin:14px 0 4px">What we spent on her</h3>' + ent.map(([n, v]) => `<div class="bar" style="cursor:default"><span class="nm">${esc(n)}</span><span class="track"><span class="fill" style="display:block;width:${Math.max(2, Math.max(0, v) / max * 100)}%;background:${esc(col)}"></span></span><span class="amt">${money(v)}</span></div>`).join("") : "";
}
function render() {
  if (!me) return;
  const now = new Date(), cm = now.getMonth(), cy = now.getFullYear(), G = data.g, I = data.i;
  const out = sum(G), inn = sum(I), net = inn - out;
  $("#sMonth").textContent = money(year === cy ? sum(G.filter(e => +e.date.slice(5, 7) === cm + 1)) : 0); $("#sMonthL").textContent = "spent in " + MESL[cm];
  $("#sOut").textContent = money(out); $("#sOutL").textContent = "spent " + (year === cy ? "this year" : "in " + year);
  $("#sIn").textContent = money(inn); $("#sInL").textContent = "came in " + (year === cy ? "this year" : "in " + year);
  $("#sNet").textContent = money(net); $("#sNetL").textContent = net >= 0 ? "left over" : "overspent"; $("#sNetW").className = net >= 0 ? "pos" : "neg";
  $("#recent").innerHTML = [...G, ...I].sort(byDate).slice(0, 6).map(row).join("") || `<li class="empty">Nothing here yet. Add your first one above!</li>`;
  let yh = ""; for (let y = cy; y >= cy - 6; y--) yh += `<option value="${y}" ${y === year ? "selected" : ""}>${y}</option>`; $("#yearSel").innerHTML = yh;
  $("#rTitle").textContent = "Your " + year; $("#rIn").textContent = money(inn); $("#rOut").textContent = money(out); $("#rNet").textContent = money(net); $("#rNet").className = net >= 0 ? "inc" : "";
  const mo = new Array(12).fill(0), mi = new Array(12).fill(0); G.forEach(e => mo[+e.date.slice(5, 7) - 1] += e.cents); I.forEach(e => mi[+e.date.slice(5, 7) - 1] += e.cents);
  const active = mo.filter(x => x > 0).length || 1;
  $("#rSub").textContent = G.length ? `${G.length} expenses. Monthly average: ${money(Math.round(out / active))}. Tap a category to see the details.` : "";
  $("#bars").innerHTML = bars("g", G); $("#ibars").innerHTML = bars("i", I);
  const mm = Math.max(...mo, ...mi, 1);
  $("#months").innerHTML = mo.map((v, i) => `<div title="${MESL[i]}: in ${money(mi[i])}, out ${money(v)}"><span class="mb"><i class="in" style="height:${Math.max(0, mi[i]) / mm * 100}%"></i><i class="out" style="height:${Math.max(0, v) / mm * 100}%"></i></span>${MES[i]}</div>`).join("");
  document.querySelectorAll("#fKind button").forEach(b => b.classList.toggle("on", b.dataset.k === fKind));
  const fc = $("#fCat").value, fm = $("#fMonth").value;
  $("#fCat").innerHTML = '<option value="">All categories</option>' + (fKind ? catOptions(fKind, "") : '<option value="any:mami">Mami (gave us + spent on her)</option>' + ["g", "i"].map(k => `<optgroup label="${k === "g" ? "Expenses" : "Income"}">${cats[k].map(c => `<option value="${k}:${esc(c.id)}">${esc(c.name)}</option>`).join("")}</optgroup>`).join("")); $("#fCat").value = fc;
  $("#fMonth").innerHTML = '<option value="">All of ' + year + "</option>" + MESL.map((m, i) => `<option value="${i + 1}">${m}</option>`).join(""); $("#fMonth").value = fm;
  const fa = $("#fAcc").value; $("#fAcc").innerHTML = '<option value="">All accounts</option>' + allAccounts().map(a => `<option>${esc(a)}</option>`).join("") + '<option value="__none">No account</option>'; $("#fAcc").value = fa;
  const byAcc = {}; for (const e of [...G, ...I]) { const a = accName(e.account) || "No account"; const r = (byAcc[a] = byAcc[a] || { i: 0, g: 0, n: 0 }); r[e.kind] += e.cents; r.n++ }
  $("#accTable").innerHTML = Object.keys(byAcc).length ? `<table class="acct"><thead><tr><th>Account</th><th>Came in</th><th>Went out</th></tr></thead><tbody>` + Object.entries(byAcc).sort((a, b) => (b[1].g + b[1].i) - (a[1].g + a[1].i)).map(([a, r]) => `<tr><td>${esc(a)} <span class="muted">· ${r.n}</span></td><td class="inc">${r.i ? money(r.i) : "–"}</td><td>${r.g ? money(r.g) : "–"}</td></tr>`).join("") + `</tbody></table>` : '<p class="muted">Nothing yet this year.</p>';
  renderAccounts(G, I); renderMami(G, I);
  const cnt = {}; for (const x of allItems.values()) if (!x.deleted) { const a = accName(x.account); if (a) cnt[a] = (cnt[a] || 0) + 1 }
  $("#accList").innerHTML = allAccounts().filter(a => !cnt[a]).map(a => `<li style="cursor:default"><span class="t"><b>${esc(a)}</b><span class="muted">${cnt[a] ? cnt[a] + " entries" : "No entries yet"}</span></span>${cnt[a] ? "" : `<button class="btn warn" type="button" data-delacc="${esc(a)}">Delete</button>`}</li>`).join("");
  const list = filtered(), lg = list.filter(e => e.kind === "g"), li = list.filter(e => e.kind === "i");
  $("#lTotal").textContent = `${list.length} entries · ` + (fKind === "g" ? "expenses " + money(sum(lg)) : fKind === "i" ? "income " + money(sum(li)) : `in ${money(sum(li))} · out ${money(sum(lg))}`);
  $("#all").innerHTML = (list.slice(0, 500).map(row).join("") + (list.length > 500 ? `<li class="empty">Showing 500 of ${list.length}. Use the filters to see the rest.</li>` : "")) || `<li class="empty">No entries match that filter.</li>`;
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
function filtered() {
  let fc = $("#fCat").value; const fm = $("#fMonth").value, q = $("#q").value.trim().toLowerCase(), fa = $("#fAcc").value;
  let fk = fKind; if (!fKind && fc) [fk, fc] = fc.split(":");
  const pool = fKind ? data[fKind] : (fc && fk !== "any" ? data[fk] : [...data.g, ...data.i]);
  return pool.filter(e => (!fc || catOf(e.kind, e.cat).id === fc) && (!fm || +e.date.slice(5, 7) === +fm) && (!fa || (fa === "__none" ? !accName(e.account) : accName(e.account) === fa)) && (!q || ((e.merchant || "") + " " + (e.note || "") + " " + catOf(e.kind, e.cat).name).toLowerCase().includes(q))).sort(byDate);
}

/* ---------- parsing ---------- */
function clean(items) {
  return (Array.isArray(items) ? items : []).map(it => {
    const k = /ingreso|income/i.test(it.kind || "") ? "i" : "g";
    return { kind: k, amount: Math.abs(parseFloat(String(it.amount).replace(/[^0-9.\-]/g, ""))) || 0, merchant: String(it.merchant || "").slice(0, 80), cat: cats[k].some(c => c.id === it.category) ? it.category : "otros", date: /^\d{4}-\d{2}-\d{2}$/.test(it.date || "") ? it.date : todayStr(), note: String(it.note || "").slice(0, 140) };
  }).filter(it => it.amount > 0);
}
function dayShift(t) {
  const low = t.toLowerCase(); const d = new Date();
  if (/antier|anteayer|antes de ayer|day before yesterday/.test(low)) d.setDate(d.getDate() - 2); else if (/\bayer\b|\byesterday\b/.test(low)) d.setDate(d.getDate() - 1); else return null;
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function localParse(t) {
  const out = []; const when = dayShift(t) || todayStr();
  for (const p of t.split(/\s+(?:y|and)\s+|,(?!\d{3})|;|\n/i)) {
    const m = p.match(/\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?)/); if (!m) continue; const low = p.toLowerCase();
    const kind = /me pagaron|nos dio|me dio|nos dieron|recib[ií]|sueldo|salario|bono|ingreso|me entr[óo]|nos entr[óo]|dep[óo]sito|cobr[ée]|gave (us|me)|paid (us|me)|got paid|received|paycheck|salary|bonus|income|deposit|came in|refund/.test(low) ? "ingreso" : "gasto"; const k = kind === "ingreso" ? "i" : "g";
    const has = h => { h = h.trim().toLowerCase(); return h.length > 1 && new RegExp("(^|[^\\p{L}])" + h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}])", "u").test(low) };
    const c = cats[k].find(c => [c.name, ...(c.hint || "").split(",")].some(has));
    out.push({ kind, amount: parseFloat(/,\d{3}/.test(m[1]) ? m[1].replace(/,/g, "") : m[1].replace(",", ".")), merchant: ((p.match(/\b(?:en|at|from)\s+(.+?)(?:\s+(?:ayer|hoy|antier|anteayer|yesterday|today|the day before yesterday))?$/i) || [])[1] || (kind === "ingreso" && c ? c.name : "")).trim(), category: c ? c.id : "otros", date: when, note: "" });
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
async function parseReceipt(dataUrl, onProgress) {
  const text = await ocr(dataUrl, onProgress);
  const r = parseReceiptText(text, todayStr());
  if (!r.total) return { items: [], merchant: r.merchant, date: r.date };
  const low = (r.merchant || "").toLowerCase();
  const c = cats.g.find(c => c.id !== "vino" && [c.name, ...(c.hint || "").split(",")].some(h => h.trim().length > 2 && low.includes(h.trim().toLowerCase())));
  const base = { kind: "g", merchant: r.merchant, date: r.date, note: "" };
  const items = [];
  if (r.wine && r.wine < r.total - 0.01) { items.push({ ...base, amount: +(r.total - r.wine).toFixed(2), cat: c ? c.id : "super" }); items.push({ ...base, amount: r.wine, cat: "vino", note: "wine/spirits on receipt" }) }
  else items.push({ ...base, amount: r.total, cat: r.wine ? "vino" : (c ? c.id : "otros") });
  return { items };
}

/* ---------- review & save ---------- */
function showReview(items, receipt) { pending = items.map(i => ({ account: lastAcc, ...i })); pendingReceipt = receipt || null; drawReview() }
function drawReview() {
  if (!pending.length) { $("#review").innerHTML = ""; return }
  $("#review").innerHTML = `<p style="margin:16px 0 0;font-weight:800">Does this look right? You can change anything.</p>` +
    (pendingReceipt ? `<img class="thumb" style="margin-top:10px" src="${esc(pendingReceipt)}" alt="Receipt">` : "") +
    pending.map((p, i) => `<div class="item" data-i="${i}"><label class="full">Type<span class="seg" data-kind="${i}"><button type="button" data-v="g" class="${p.kind === "g" ? "on" : ""}">I spent</button><button type="button" data-v="i" class="${p.kind === "i" ? "on" : ""}">Came in</button></span></label>
 <label>Amount ($)<input type="number" inputmode="decimal" step="0.01" min="0" data-f="amount" value="${esc(p.amount)}"></label>
 <label>Category<select data-f="cat">${catOptions(p.kind, p.cat)}</select></label><label>${p.kind === "i" ? "From where / from whom" : "Where / to whom"}<input data-f="merchant" value="${esc(p.merchant)}"></label>
 <label>Date<input type="date" data-f="date" value="${esc(p.date)}"></label><label>Account<select data-f="account">${accOptions(p.account ?? lastAcc)}</select></label><label>Note<input data-f="note" value="${esc(p.note)}" placeholder="Optional"></label>
 ${pending.length > 1 ? `<button class="linkbtn full" type="button" data-rm="${i}" style="color:var(--warn);text-align:left">Remove this one</button>` : ""}</div>`).join("") +
    `<div class="row"><button class="btn main" id="saveAll" type="button">Save${pending.length > 1 ? " all " + pending.length : ""}</button><button class="btn" id="cancel" type="button">Cancel</button></div>`;
}
$("#review").addEventListener("input", e => { const it = e.target.closest(".item"); if (!it || !e.target.dataset.f) return; const p = pending[+it.dataset.i]; const f = e.target.dataset.f; p[f] = f === "amount" ? parseFloat(e.target.value) || 0 : e.target.value });
$("#review").addEventListener("click", async e => {
  const sg = e.target.closest("[data-kind]");
  if (sg && e.target.dataset.v) { const p = pending[+sg.dataset.kind]; if (p.kind !== e.target.dataset.v) { p.kind = e.target.dataset.v; p.cat = "otros" } drawReview(); return }
  if (e.target.dataset.rm) { pending.splice(+e.target.dataset.rm, 1); drawReview() }
  if (e.target.id === "cancel") { pending = []; pendingReceipt = null; drawReview(); status("") }
  if (e.target.id === "saveAll") {
    const ok = pending.filter(p => p.amount > 0); if (!ok.length) { status("Enter the amount."); return }
    e.target.disabled = true; let receiptId = null;
    if (pendingReceipt && ok.some(p => p.kind === "g")) { try { receiptId = "r" + newId(); await store.putReceipt(receiptId, pendingReceipt) } catch (err) { console.warn(err) } }
    let n = 0;
    for (const p of ok) { await saveItem(p.kind, { cents: Math.round(p.amount * 100), merchant: p.merchant.trim(), cat: p.cat, date: p.date || todayStr(), note: (p.note || "").trim(), account: p.account || "", receipt: p.kind === "g" ? receiptId : null, src: p.src || "texto" }); n++ }
    const la = ok[ok.length - 1].account || ""; if (la !== lastAcc) { lastAcc = la; store.setMeta("lastAcc", la).catch(() => { }) }
    pending = []; pendingReceipt = null; drawReview(); $("#txt").value = ""; status(n > 1 ? `Rawr! Saved ${n} entries.` : "Rawr! Saved."); gulp(); setTimeout(() => status(""), 3500);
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
function rebuild() {
  const g = [], i = [];
  for (const x of allItems.values()) if (!x.deleted && x.y === year) (x.kind === "i" ? i : g).push(x);
  data.g = g.sort(byDate); data.i = i.sort(byDate); render();
}

/* ---------- capture buttons ---------- */
let usedVoice = false;
async function go() {
  const t = $("#txt").value.trim(); if (!t) { $("#txt").focus(); status("Type or say what you spent or what came in."); return }
  const items = await parseText(t);
  if (!items.length) { status('I couldn\'t find an amount. Try: "Spent $50 at Whole Foods".'); return }
  status(""); showReview(items.map(i => ({ ...i, src: "texto" })));
}
$("#go").onclick = go;
$("#txt").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go() } });
$("#manual").onclick = () => { status(""); showReview([{ kind: "g", amount: "", merchant: "", cat: "otros", date: todayStr(), note: "", src: "manual" }]) };
$("#mic").onclick = () => { $("#micHint").hidden = false; $("#txt").focus() };
$("#cam").onclick = () => $("#file").click();
$("#file").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  status("Nom nom… reading your receipt."); let url = null;
  try { url = await shrink(f) } catch { status("Couldn't open that photo."); return }
  let items = []; let extra = {};
  try { status("Nom nom… reading your receipt 0%"); const r = await parseReceipt(url, p => status(`Nom nom… reading your receipt ${Math.round(p * 100)}%`)); items = r.items; extra = r } catch (err) { console.warn(err) }
  if (!items.length) { status("I couldn't find the total. Type it below; the photo is saved anyway."); items = [{ kind: "g", amount: "", merchant: extra.merchant || "", cat: "otros", date: extra.date || todayStr(), note: "" }] } else status("Check the total before saving.");
  showReview(items.map(i => ({ ...i, src: "foto" })), url);
};

/* ---------- lists, dialog, categories, family ---------- */
["#recent", "#all"].forEach(s => $(s).addEventListener("click", e => { const li = e.target.closest("li[data-id]"); if (li) openEdit(li.dataset.k, li.dataset.id) }));
document.querySelectorAll("#bars,#ibars").forEach(b => b.addEventListener("click", e => { const x = e.target.closest("[data-cat]"); if (!x) return; fKind = x.dataset.k; location.hash = "activity"; setTimeout(() => { render(); $("#fCat").value = x.dataset.cat; render() }, 0) }));
$("#fKind").addEventListener("click", e => { if (e.target.dataset.k == null) return; fKind = e.target.dataset.k; $("#fCat").value = ""; render() });
["#q", "#fCat", "#fMonth", "#fAcc"].forEach(s => $(s).addEventListener("input", render));
$("#yearSel").addEventListener("change", e => { year = +e.target.value; rebuild() });
function openEdit(k, id) {
  const x = data[k].find(e => e.id === id); if (!x) return; let nk = k;
  const draw = () => {
    $("#dlgBody").innerHTML = `<h2>Edit</h2><div class="item" style="border:0;padding:0"><label class="full">Type<span class="seg" id="eK"><button type="button" data-v="g" class="${nk === "g" ? "on" : ""}">Expense</button><button type="button" data-v="i" class="${nk === "i" ? "on" : ""}">Income</button></span></label>
 <label>Amount ($)<input type="number" step="0.01" id="eA" value="${(x.cents / 100).toFixed(2)}"></label><label>Category<select id="eC">${catOptions(nk, nk === k ? catOf(k, x.cat).id : "otros")}</select></label>
 <label>${nk === "i" ? "From where" : "Where / to whom"}<input id="eM" value="${esc(x.merchant)}"></label><label>Date<input type="date" id="eD" value="${esc(x.date)}"></label><label>Account<select id="eAcc">${accOptions(accName(x.account))}</select></label><label>Note<input id="eN" value="${esc(x.note)}"></label></div>
 <div id="eR"></div>
 <div class="row"><button class="btn main" id="eS" type="button">Save</button><button class="btn" id="eX" type="button">Close</button><button class="btn warn" id="eDel" type="button" style="margin-left:auto">Delete</button></div>`;
    if (x.receipt) { $("#eR").innerHTML = '<p class="muted">Loading receipt…</p>'; store.getReceipt(x.receipt).then(u => { const r = $("#eR"); if (!r) return; r.innerHTML = ""; if (u && u.startsWith("data:image/")) { const im = new Image(); im.src = u; im.alt = "Recibo"; r.append(im) } }).catch(() => { }) }
    $("#eK").onclick = ev => { if (ev.target.dataset.v && ev.target.dataset.v !== nk) { nk = ev.target.dataset.v; draw() } };
    $("#eX").onclick = () => $("#dlg").close();
    $("#eS").onclick = async () => {
      const a = parseFloat($("#eA").value); if (!a || !isFinite(a)) return; const { id: _, ...rest } = x;
      const d = { ...rest, cents: Math.round(a * 100), cat: $("#eC").value, merchant: $("#eM").value.trim(), date: $("#eD").value || x.date, note: $("#eN").value.trim(), account: $("#eAcc").value };
      if (nk === k) await saveItem(k, d, x.id); else if (await saveItem(nk, d, x.id)) await removeItem(k, x.id); $("#dlg").close();
    };
    $("#eDel").onclick = async () => { $("#dlg").close(); const { id: _, ...rest } = x; await removeItem(k, x.id); toast("Deleted", () => saveItem(k, rest, x.id)) };
  };
  draw(); $("#dlg").showModal();
}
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
$("#accGroups").addEventListener("click", e => { const x = e.target.closest("[data-acc]"); if (!x) return; fKind = ""; $("#fCat").value = ""; $("#fMonth").value = ""; $("#q").value = ""; $("#fAcc").value = x.dataset.acc; location.hash = "activity"; scrollTo(0, 0) });
$("#accList").addEventListener("click", e => { const a = e.target.dataset.delacc; if (!a) return; accounts = accounts.filter(x => x !== a); saveCats() });

/* ---------- Simplifi import ---------- */
let sfData = [], sfOver = {};
const hasCat = r => r.cat && r.cat !== "NA" && r.cat !== "Uncategorized";
const sfCatOf = r => { const d = sfDefault(r.cat, r.payee, r.excl); return hasCat(r) && d && (r.cat in sfOver) ? sfOver[r.cat] : d };
$("#impPick").onclick = () => $("#impFile").click();
$("#impFile").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try { sfData = sfRows(await f.text()); sfOver = {}; drawImport() } catch { $("#impStatus").textContent = "I didn't recognize that file. It should be the Simplifi transactions CSV."; $("#impStatus").classList.add("show") }
};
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

/* ---------- share (sync by file) ---------- */
async function buildExport(withPhotos) {
  const items = [...allItems.values()];
  let receipts = [];
  if (withPhotos) { const used = new Set(items.filter(x => x.receipt && !x.deleted).map(x => x.receipt)); receipts = (await store.allReceipts()).filter(r => used.has(r.id)) }
  return { app: "misgastos", v: 1, from: me, device: deviceId, exported: new Date().toISOString(), settings: { categories: cats.g, incomeCats: cats.i, accounts, updated: settingsUpdated }, items, receipts };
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
function ensureCats() { let add = false; for (const k of ["g", "i"]) { const have = new Set(cats[k].map(c => c.id)); const used = new Set([...allItems.values()].filter(x => x.kind === k && !x.deleted).map(x => x.cat)); const miss = DEF[k].filter(c => !have.has(c.id) && used.has(c.id)); if (miss.length) { add = true; const i = cats[k].findIndex(c => c.id === "otros"); cats[k].splice(i < 0 ? cats[k].length : i, 0, ...miss.map(c => ({ ...c }))) } } if (add) saveCats(true) }
async function mergeIn(p) {
  let added = 0, updated = 0, removed = 0, photos = 0; const changed = [];
  for (const x of p.items) {
    if (!x || typeof x.id !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date || "") || !["g", "i"].includes(x.kind)) continue;
    const cur = allItems.get(x.id);
    if (!cur) { if (!x.deleted) added++; changed.push(x) }
    else if (String(x.updated) > String(cur.updated)) { if (x.deleted && !cur.deleted) removed++; else if (!x.deleted) updated++; changed.push(x) }
  }
  const clean = changed.map(x => { const o = { account: x.account ? String(x.account).slice(0, 80) : "", id: x.id, kind: x.kind, cents: Math.round(+x.cents || 0), merchant: String(x.merchant || ""), cat: String(x.cat || "otros"), date: x.date, y: +x.date.slice(0, 4), note: String(x.note || ""), receipt: x.receipt ? String(x.receipt) : null, src: String(x.src || ""), by: String(x.by || ""), created: String(x.created || x.updated || ""), updated: String(x.updated || ""), deleted: !!x.deleted }; if (x.sfCat) o.sfCat = String(x.sfCat);  return o });
  await store.putItems(clean); clean.forEach(x => allItems.set(x.id, x));
  if (Array.isArray(p.receipts) && p.receipts.length) {
    const have = new Set(await store.receiptIds());
    const nw = p.receipts.filter(r => r && typeof r.id === "string" && !have.has(r.id) && /^data:image\/(jpeg|png|webp);base64,/.test(r.data || ""));
    if (nw.length) { await store.putReceipts(nw.map(r => ({ id: r.id, data: r.data }))); photos = nw.length }
  }
  const st = p.settings;
  if (st && String(st.updated || "") > String(settingsUpdated || "") && Array.isArray(st.categories) && Array.isArray(st.incomeCats)) {
    const ok = c => c && typeof c.id === "string" && typeof c.name === "string";
    const conv = c => ({ id: c.id, name: c.name, hint: String(c.hint || ""), color: softColor(okColor(c.color)) });
    cats.g = st.categories.filter(ok).map(conv); cats.i = st.incomeCats.filter(ok).map(conv);
    settingsUpdated = String(st.updated); await store.setMeta("settings", { categories: cats.g, incomeCats: cats.i, accounts, updated: settingsUpdated });
  }
  if (st && Array.isArray(st.accounts)) { const add = st.accounts.filter(a => typeof a === "string" && a.trim() && !accounts.includes(a)).map(a => a.trim().slice(0, 60)); if (add.length) { accounts.push(...add); await store.setMeta("settings", { categories: cats.g, incomeCats: cats.i, accounts, updated: settingsUpdated }) } }
  syncMeta.recv = new Date().toISOString(); await store.setMeta("sync", syncMeta);
  rebuild();
  return { added, updated, removed, photos };
}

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
    ensureCats();
    me = await store.getMeta("me");
  } catch (e) { console.warn(e); note("This browser won't let me save data. Open the installed app or regular Chrome (not Incognito).") }
  if (!me) showApp(false);
  rebuild(); route();
  store.persist();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => { });
})();
