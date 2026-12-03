// Gets a phone photo of a receipt ready for reading: crops to the paper, evens out shadows,
// turns it black-on-white and sizes it so the letters are big enough for the reader.
export async function prepForOcr(src) {
  const bmp = src instanceof Blob ? await createImageBitmap(src) : await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src });
  // 1. small grayscale copy to find the paper (the bright area)
  const sw = 300, sh = Math.round(bmp.height * sw / bmp.width), sc = document.createElement("canvas"); sc.width = sw; sc.height = sh;
  const sg = sc.getContext("2d", { willReadFrequently: true }); sg.drawImage(bmp, 0, 0, sw, sh);
  const sd = sg.getImageData(0, 0, sw, sh).data, L = new Float32Array(sw * sh);
  for (let i = 0; i < L.length; i++) L[i] = .299 * sd[i * 4] + .587 * sd[i * 4 + 1] + .114 * sd[i * 4 + 2];
  const sorted = Float32Array.from(L).sort(), thr = (sorted[Math.floor(L.length * .2)] + sorted[Math.floor(L.length * .9)]) / 2;
  const colB = new Float32Array(sw), rowB = new Float32Array(sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const b = L[y * sw + x] > thr ? 1 : 0; colB[x] += b / sh; rowB[y] += b / sw }
  const span = (arr, min) => { let a = 0, b = arr.length - 1; while (a < b && arr[a] < min) a++; while (b > a && arr[b] < min) b--; return [a, b] };
  let [x0, x1] = span(colB, .35), [y0, y1] = span(rowB, .25);
  if (x1 - x0 < sw * .2 || y1 - y0 < sh * .1) { x0 = 0; x1 = sw - 1; y0 = 0; y1 = sh - 1 }
  const k = bmp.width / sw, pad = 6;
  const cx = Math.max(0, (x0 - pad) * k), cy = Math.max(0, (y0 - pad) * k), cw = Math.min(bmp.width - cx, (x1 - x0 + 2 * pad) * k), ch = Math.min(bmp.height - cy, (y1 - y0 + 2 * pad) * k);
  // 2. crop at a size where receipt text is ~30px tall (receipts are ~40 characters wide)
  const W = Math.round(Math.min(2000, Math.max(1100, cw))), H = Math.round(ch * W / cw);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, cx, cy, cw, ch, 0, 0, W, H);
  const im = g.getImageData(0, 0, W, H), d = im.data, n = W * H, Y = new Float32Array(n);
  for (let i = 0; i < n; i++) Y[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2];
  // 3. adaptive threshold (Bradley): compare each pixel with its neighbourhood, so shadows don't matter
  const I = new Float64Array((W + 1) * (H + 1));
  for (let y = 1; y <= H; y++) { let r = 0; for (let x = 1; x <= W; x++) { r += Y[(y - 1) * W + x - 1]; I[y * (W + 1) + x] = I[(y - 1) * (W + 1) + x] + r } }
  const s = Math.max(15, Math.round(W / 24)), t = .14;
  for (let y = 0; y < H; y++) {
    const ya = Math.max(0, y - s), yb = Math.min(H, y + s + 1);
    for (let x = 0; x < W; x++) {
      const xa = Math.max(0, x - s), xb = Math.min(W, x + s + 1), cnt = (xb - xa) * (yb - ya);
      const sum = I[yb * (W + 1) + xb] - I[ya * (W + 1) + xb] - I[yb * (W + 1) + xa] + I[ya * (W + 1) + xa];
      const v = Y[y * W + x] * cnt < sum * (1 - t) ? 0 : 255, j = (y * W + x) * 4; d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return c.toDataURL("image/png");
}
