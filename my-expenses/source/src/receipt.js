// Reads receipts ON the phone (Tesseract, no internet) and extracts store, date and total.
let workerP = null;
async function getWorker(onProgress) {
  if (!workerP) workerP = (async () => {
    const T = await import("tesseract.js");
    return T.createWorker("eng", 1, {
      workerPath: "tess/worker.min.js", corePath: "tess/core", langPath: "tess/lang",
      workerBlobURL: false, gzip: true, cacheMethod: "none",
      logger: m => onProgress && m.status === "recognizing text" && onProgress(m.progress)
    });
  })().catch(e => { workerP = null; throw e });
  return workerP;
}
export async function ocr(dataUrl, onProgress) {
  const w = await getWorker(onProgress);
  await w.setParameters({ tessedit_pageseg_mode: "6" });
  const r = await w.recognize(dataUrl);
  return r.data.text || "";
}

const MERCHANTS = ["Whole Foods", "Trader Joe's", "Costco", "Market Basket", "Wegmans", "Stop & Shop", "Star Market", "Roche Bros", "Target", "Walmart", "CVS", "Walgreens", "Total Wine", "Home Depot", "Lowe's", "Starbucks", "Dunkin", "Cava", "Shell", "Mobil", "Amazon", "Best Buy", "TJ Maxx", "Marshalls", "HomeGoods", "Bed Bath", "Staples", "Panera", "Chipotle", "Sweetgreen", "Shaw's", "Hannaford", "BJ's", "Aldi", "Wine Connextion"];
const WINE = /\b(wine|vino|cabernet|cab sauv|merlot|pinot|chardonnay|sauvignon|malbec|prosecco|champagne|cava brut|riesling|tempranillo|rioja|syrah|shiraz|zinfandel|moscato|ros[eé]|scotch|whisk(e)?y|bourbon|vodka|tequila|mezcal|gin|rum|ron|liquor|beer|cerveza|ipa|lager)\b/i;
const AMT = /(-?\$?\s?\d{1,5}[.,]\d{2})\s*-?\s*[A-Z]{0,2}\s*$/;
const num = s => parseFloat(s.replace(/[$\s]/g, "").replace(",", "."));
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, ene: 1, abr: 4, ago: 8, dic: 12 };

export function parseReceiptText(text, today) {
  const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean);
  const low = text.toLowerCase();
  let merchant = /wholesale|costco/i.test(text) ? "Costco" : MERCHANTS.find(m => low.includes(m.toLowerCase().replace("'", "")) || low.includes(m.toLowerCase())) || "";
  if (!merchant) { const l = lines.find(l => /[a-z]{3,}/i.test(l) && !/receipt|recibo|welcome|store|tel|phone|www|\d{3}[-.]\d{3}/i.test(l)); merchant = l ? l.replace(/[^\p{L}\p{N}&' .-]/gu, "").trim().slice(0, 40) : "" }
  // date
  let date = today, m;
  if ((m = text.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/))) { let y = +m[3]; if (y < 100) y += 2000; const mo = +m[1], d = +m[2]; if (mo <= 12 && d <= 31 && y > 2000) date = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` }
  else if ((m = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) date = m[0];
  else if ((m = text.match(/\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/)) && MON[m[1].toLowerCase()]) date = `${m[3]}-${String(MON[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  if (date > today) date = today;
  // total and subtotal
  const amtOf = l => { const x = l.match(AMT); return x ? num(x[1]) : null };
  let total = null, subtotal = null;
  for (const l of lines) {
    const a = amtOf(l); if (a == null) continue;
    if (/sub\s*-?\s*total/i.test(l)) subtotal = a;
    else if (/(^|\s)(grand\s+)?total|amount\s+due|balance\s+due|total\s+a\s+pagar|importe/i.test(l) && !/tax|savings|ahorro|items?\b/i.test(l)) total = total == null ? a : Math.max(total, a);
  }
  let tax = null; for (const l of lines) { const a = amtOf(l); if (a != null && /\btax\b/i.test(l) && !/sub|before|exempt/i.test(l)) tax = a }
  const all = lines.map(amtOf).filter(a => a != null && a > 0);
  // Cross-check: total should equal subtotal + tax; prefer a printed amount that does.
  if (subtotal != null && tax != null) { const want = Math.round((subtotal + tax) * 100) / 100, hit = all.find(a => Math.abs(a - want) < .005); if (hit) total = hit; else if (total == null || Math.abs(total - want) > .01) total = want }
  if (total == null && all.length) total = Math.max(...all);
  // wine/spirits lines
  let wine = 0;
  for (const l of lines) { if (WINE.test(l) && !/total|tax/i.test(l)) { const a = amtOf(l); if (a && a > 0) wine += a } }
  if (wine && subtotal && total) wine = wine * total / subtotal;
  if (total && wine >= total - 0.01) wine = total;
  // line items: "DESCRIPTION ..... 12.34"
  const SKIP = /total|sub\s*tot|\btax|change|cash|visa|master|amex|discover|debit|credit|balance|card|tender|due|saving|you saved|points|auth|approv|\bref\b|account|acct|payment|tip|gratuity/i;
  const items = [];
  for (const l of lines) {
    const x = l.match(AMT); if (!x) continue; const price = num(x[1]); if (!(price > 0) || price > 5000 || SKIP.test(l)) continue;
    let name = l.slice(0, x.index).replace(/[^\p{L}\p{N}&%'/ .-]/gu, " ").replace(/\s{2,}/g, " ").replace(/^[\d\s.-]+(?=\p{L})/u, "").trim();
    if ((name.match(/\p{L}/gu) || []).length < 2) continue;
    items.push({ name: name.slice(0, 40), price: Math.round(price * 100) / 100 });
  }
  return { merchant, date, subtotal, total: total ? Math.round(total * 100) / 100 : null, wine: wine ? Math.round(wine * 100) / 100 : 0, items };
}
