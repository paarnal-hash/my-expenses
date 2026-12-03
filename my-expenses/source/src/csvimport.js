// Reads bank and card CSV files (Chase, Citi, DCU, Fidelity, X Money and most others).
export function parseCSV(t) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++ } else q = false } else f += ch }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(f); f = "" } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = "" } else f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim()));
}
export function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) } return (h >>> 0).toString(36) }
const clean = s => String(s || "").replace(/ /g, " ").replace(/\s+/g, " ").trim();
function toDate(s) {
  s = clean(s); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) { const y = m[3].length === 2 ? "20" + m[3] : m[3]; return `${y}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  m = s.match(/([A-Za-z]{3})\w*\.? (\d{1,2}),? (\d{4})/); if (m && MON[m[1].toLowerCase()]) return `${m[3]}-${String(MON[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  return null;
}
function toNum(s) { s = clean(s); if (!s) return null; const neg = /^\(.*\)$/.test(s) || /-/.test(s); const n = parseFloat(s.replace(/[^0-9.]/g, "")); return isFinite(n) ? (neg ? -n : n) : null }
export function niceMerchant(d) {
  let s = clean(d).replace(/^(SQ \*|TST\* ?|SP \*?|PAYPAL \*|PY \*|SPI\*|B2P\*|NIC\*-?|GOOGLE \*|APPLE\.COM\/BILL|DEBIT CARD PURCHASE( OUTSTAND AUTH [\d/]+)?|POS PURCHASE|PURCHASE AUTHORIZED ON [\d/]+|DIRECT DEBIT|DIRECT DEPOSIT|ELECTRONIC WITHDRAWAL|DEPOSIT INCOMING WIRE TRANSFER:?)\s*/i, "");
  if (/^amazon|^amzn/i.test(s)) return /prime/i.test(s) ? "Amazon Prime" : "Amazon";
  if (/whole ?f(oo)?ds/i.test(s)) return "Whole Foods";
  s = s.split("*")[0].replace(/#\s*\d+/g, " ").replace(/\b\d{3,}\b.*$/, "").replace(/\s{2,}.*$/, "").replace(/\s+[A-Z]{2}$/, "").replace(/\(cash\)/i, "");
  s = clean(s).split(" ").slice(0, 4).join(" ");
  return s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bAt&t\b/i, "AT&T") || clean(d).slice(0, 40);
}
export const mkey = s => niceMerchant(s).toLowerCase().replace(/[^a-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).join(" ");
const INVEST = /treas(ury)? ?dir|treas drct|\bi ?bonds?\b|savings bond|you bought|you sold|reinvestment|redemption|brokerage|\bcd\b.*(purchase|bought)/i;
// Paying a credit card is not spending. Clear wording, or a card company's name + "payment".
// Words like AUTOPAY / EPAY / PYMT alone are also used by real bills (AT&T EPAY, BMWFS PYMT), so on their own
// they only count as a card payment when money comes IN (that's how a payment looks on the card's own statement).
const CARDPAY = /payment thank you|payment made by|payment received|credit card payment|card payment|crd pmt|credit crd|card services|partner payment|automatic payment - thank/i;
const ISSUER = /\bciti\b|citibank|citi ?card|\bchase\b|amex|american express|discover|capital one|apple ?card|barclay|\belan\b|fidelity (visa|rewards|credit)|\bcc\b|credit ?card|mastercard/i;
const PAYWORD = /pay|pymt|pmt|payment/i;
const AMBIG = /autopay|auto pay|auto-pay|auto-?pmt|automatic payment|e-?pay\b|epay|web pymt|\bpymt\b|\bpmt\b|bill payment/i;
const SKIP = /transferred (from|to)|payment thank you|payment made by|payment received|x money deposit|acctverify|acct verify|verification|transfer deposit|mobile deposit|check deposit|credit card payment|card payment|online (payment|transfer)|transfer (to|from)|one time transfer|internal transfer|moneyline|electronic funds transfer|\beft\b|you bought|you sold|reinvestment|redemption|new account|refund credit balance|offer \d+ |promotional apr|membership fee .*0\.00|funding deposit|acct fund|wire transfer to|zelle (to|payment to)|venmo cashout|balance transfer/i;
export function readBankCSV(text, fileName = "") {
  const all = parseCSV(text.replace(/^﻿/, ""));
  const hi = all.findIndex(r => r.some(c => /date/i.test(c)) && r.some(c => /amount|debit|credit/i.test(c)));
  if (hi < 0) throw new Error("no header");
  const H = all[hi].map(h => clean(h).toLowerCase()), rows = all.slice(hi + 1);
  const find = (...ns) => { for (const n of ns) { const i = H.findIndex(h => h === n); if (i >= 0) return i } for (const n of ns) { const i = H.findIndex(h => h.includes(n)); if (i >= 0) return i } return -1 };
  const iD = find("transaction date", "date", "run date", "posted date", "post date"), iAmt = find("amount", "amount ($)"), iDeb = find("debit"), iCred = find("credit");
  let iDesc = find("description", "payee", "merchant", "name", "details"); const iAct = find("action"), iType = find("type", "transaction type"), iStat = find("status"), iBal = find("cash balance", "balance");
  if (iD < 0 || (iAmt < 0 && iDeb < 0)) throw new Error("columns");
  const useAct = iAct >= 0 && (iDesc < 0 || rows.filter(r => /^no description$|^$/i.test(clean(r[iDesc]))).length > rows.length / 2);
  const fmt = /chase/i.test(fileName) || H.includes("post date") && H.includes("memo") ? "Chase card" : H.includes("member name") || /citi/i.test(fileName) ? "Citi card" : H.includes("run date") || /fidelity/i.test(fileName) ? "Fidelity" : H.includes("current balance") || /dcu/i.test(fileName) ? "DCU" : /xmoney|x money/i.test(fileName) || H.includes("transaction id") && H.includes("category") ? "X Money" : "bank or card";
  const out = [], seen = {}, balRows = [];
  for (const r of rows) {
    const date = toDate(r[iD] || ""); if (!date) continue;
    let v = null; if (iAmt >= 0 && clean(r[iAmt])) v = toNum(r[iAmt]); else if (iDeb >= 0 || iCred >= 0) { const d = iDeb >= 0 ? toNum(r[iDeb]) : null, c = iCred >= 0 ? toNum(r[iCred]) : null; v = d ? -Math.abs(d) : c ? Math.abs(c) : 0 }
    if (v == null) continue;
    const desc = clean(useAct ? r[iAct] : r[iDesc]) || clean(r[iAct]) || "", type = iType >= 0 ? clean(r[iType]) : "", stat = iStat >= 0 ? clean(r[iStat]) : "", bal = iBal >= 0 ? clean(r[iBal]) : "";
    const pending = /pending|processing/i.test(stat) || /processing/i.test(bal);
    const cents = Math.round(v * 100); // + money in, - money out
    const key = [date, cents, desc].join("|"); seen[key] = (seen[key] || 0) + 1;
    const dt = desc + " " + type;
    const why = INVEST.test(dt) ? "investment" : CARDPAY.test(dt) || /^payment$/i.test(type) || (ISSUER.test(dt) && PAYWORD.test(dt)) || (cents > 0 && AMBIG.test(dt)) ? "card payment" : SKIP.test(dt) ? "transfer" : "";
    const skip = cents === 0 ? "zero" : pending ? "pending" : INVEST.test(dt) ? "investment" : CARDPAY.test(dt) || /^payment$/i.test(type) || (ISSUER.test(dt) && PAYWORD.test(dt)) || (cents > 0 && AMBIG.test(dt)) ? "card payment" : SKIP.test(dt) ? "transfer" : "";
    out.push({ date, cents, desc, type, skip, ...(pending && why ? { why } : {}), key: fnv(key) + "-" + seen[key] });
    // running balance printed by the bank (Fidelity "Cash Balance", DCU "Balance"…)
    const bn = !pending && bal ? toNum(bal) : null; if (bn != null && isFinite(bn)) balRows.push({ date, cents: Math.round(bn * 100), i: out.length - 1 });
  }
  // newest posted balance: latest date; if the file lists newest first, the first row of that date is the latest
  let balance = null;
  if (balRows.length) { const newestFirst = out.length > 1 && out[0].date >= out[out.length - 1].date, top = balRows.reduce((m, r) => r.date > m ? r.date : m, ""); const same = balRows.filter(r => r.date === top); balance = newestFirst ? same[0] : same[same.length - 1] }
  return { fmt, rows: out, balance };
}
