// E-receipts saved as PDF (from Drive, email, Files): shows the pages as a picture and reads the text directly (no OCR needed).
let lib = null;
async function pdfjs() {
  if (!lib) { const path = new URL("pdf/pdf.min.mjs", location.href).href; lib = await import(path); lib.GlobalWorkerOptions.workerSrc = new URL("pdf/pdf.worker.min.mjs", location.href).href }
  return lib;
}
export async function readPdf(file, maxPages = 3) {
  const L = await pdfjs(), doc = await L.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const out = [];
  for (let n = 1; n <= Math.min(doc.numPages, maxPages); n++) {
    const pg = await doc.getPage(n), vp0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: Math.min(2.5, 1400 / vp0.width) });
    const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise;
    // rebuild text lines: group pieces by their height on the page, left to right
    const tc = await pg.getTextContent(), rows = [];
    for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const y = it.transform[5], x = it.transform[4]; let r = rows.find(r => Math.abs(r.y - y) < 3); if (!r) rows.push(r = { y, parts: [] }); r.parts.push({ x, s: it.str }) }
    rows.sort((a, b) => b.y - a.y);
    const text = rows.map(r => r.parts.sort((a, b) => a.x - b.x).map(p => p.s.trim()).join("  ")).join("\n");
    out.push({ view: c.toDataURL("image/jpeg", .8), text });
  }
  return out;
}
