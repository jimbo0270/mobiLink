// Makes renderer/img/anatomy-mask.png (the body silhouette) from renderer/img/anatomy.png. Run with Electron:
//   npx electron tools/make-anatomy-mask.js renderer/img/anatomy.png renderer/img/anatomy-mask.png 0.14
// It marks the dark area reachable from the picture edges as outside, keeps the solid region around the body centre,
// and softens the edge. 0.14 is the brightness threshold (lower takes in the scan ring around the head).
const { app, nativeImage } = require("electron");
const [inp, out, thr] = process.argv.slice(-3);
app.whenReady().then(() => {
  const img = nativeImage.createFromPath(inp), { width: W, height: H } = img.getSize(), px = img.toBitmap(); // BGRA
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = (0.0722 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.2126 * px[i * 4 + 2]) / 255;
  const fill = (ok, seeds) => { const m = new Uint8Array(W * H), st = [...seeds]; for (const s of st) m[s] = 1;
    while (st.length) { const p = st.pop(), x = p % W, y = (p - x) / W;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx; if (!m[q] && ok(q)) { m[q] = 1; st.push(q); } } } return m; };
  const T = +thr, border = [];
  for (let x = 0; x < W; x++) border.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) border.push(y * W, y * W + W - 1);
  const outside = fill((q) => lum[q] < T, border.filter((q) => lum[q] < T));   // dark area reachable from the edges
  const seed = 450 * W + 190;                                                // middle of the body
  const body = fill((q) => !outside[q], [seed]);                             // the solid region that holds the body
  // soften: 2-pass box blur, radius 2
  let a = Float32Array.from(body);
  for (let pass = 0; pass < 2; pass++) { const b = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) { s += a[Y * W + X]; n++; } }
      b[y * W + x] = s / n; } a = b; }
  const o = Buffer.alloc(W * H * 4);
  let cnt = 0; for (let i = 0; i < W * H; i++) { const v = Math.round(a[i] * 255); o[i*4] = o[i*4+1] = o[i*4+2] = v; o[i*4+3] = v; if (body[i]) cnt++; }
  console.log("body pixels", cnt, "of", W * H);
  require("fs").writeFileSync(out, nativeImage.createFromBitmap(o, { width: W, height: H }).toPNG());
  app.quit();
});
