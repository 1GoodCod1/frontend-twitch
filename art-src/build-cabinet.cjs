// Запуск из frontend-twitch: npx -y -p sharp@0.34 node art-src/build-cabinet.cjs art-src/cabinet-png public/art/cabinet
// Набор кабинета: из оригиналов (art-src/cabinet-png) делает <name>.webp и маску мятных деталей <name>.tint.webp
// (белый + альфа = «насколько пиксель мятный»), чтобы на сайте перекрашивать их в акцент темы.
const sharp = require('sharp');
const fs = require('fs');
const [src, out] = process.argv.slice(2);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
(async () => {
  for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.png'))) {
    const n = f.replace('.png', '');
    const w = n === 'skins-karambit' ? 720 : 512;
    const { data, info } = await sharp(`${src}/${f}`).trim({ threshold: 2 }).resize({ width: w, height: w, fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const mask = Buffer.alloc(info.width * info.height * 4);
    let hits = 0;
    for (let i = 0; i < info.width * info.height; i++) {
      const r = data[i * 4] / 255, g = data[i * 4 + 1] / 255, b = data[i * 4 + 2] / 255, a = data[i * 4 + 3] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      let h = 0;
      if (d > 0) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
      if (h < 0) h += 360;
      const s = mx === 0 ? 0 : d / mx;
      const wh = 1 - Math.min(1, Math.max(0, (Math.abs(h - 152) - 18) / 26));
      const m = wh * smooth(0.18, 0.42, s) * smooth(0.12, 0.3, mx) * a;
      mask[i * 4] = mask[i * 4 + 1] = mask[i * 4 + 2] = 255;
      mask[i * 4 + 3] = Math.round(m * 255);
      if (m > 0.3) hits++;
    }
    const raw = { raw: { width: info.width, height: info.height, channels: 4 } };
    await sharp(data, raw).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(`${out}/${n}.webp`);
    await sharp(mask, raw).webp({ quality: 80, alphaQuality: 80, effort: 6 }).toFile(`${out}/${n}.tint.webp`);
    console.log(n, `${info.width}x${info.height}`, 'mint px:', hits, 'mask', (fs.statSync(`${out}/${n}.tint.webp`).size / 1024).toFixed(0) + 'KB');
  }
})();
