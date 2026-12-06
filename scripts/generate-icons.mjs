// Generates the app icons from Phase's brand mark: a violet ring around a
// four-point star on the near-black background, as in app/opengraph-image.tsx
// (the Arcana palette: #0d0d0f and #a78bfa).
//
//   node scripts/generate-icons.mjs
//
// Uses sharp, which Next.js installs for image optimization. Writes:
//   app/icon.svg          favicon for modern browsers (Next.js file convention)
//   app/favicon.ico       16, 32 and 48 px fallback (Next.js file convention)
//   app/apple-icon.png    180 px home screen icon (Next.js file convention)
//   public/icons/icon-{192,512}.png           manifest icons, purpose "any"
//   public/icons/icon-maskable-{192,512}.png  manifest icons, purpose "maskable"
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BACKGROUND = "#0d0d0f";
const MARK = "#a78bfa";

/** Four-point star centred in the 512 box, as in the Open Graph mark. */
function starPath(radius) {
  const c = 256;
  const d = Math.round(radius * 0.22);
  return [
    `M${c} ${c - radius}`,
    `L${c + d} ${c - d}`,
    `L${c + radius} ${c}`,
    `L${c + d} ${c + d}`,
    `L${c} ${c + radius}`,
    `L${c - d} ${c + d}`,
    `L${c - radius} ${c}`,
    `L${c - d} ${c - d}`,
    "Z",
  ].join(" ");
}

/**
 * @param {object} options
 * @param {number} options.ring ring radius in the 512 box
 * @param {number} options.star star radius in the 512 box
 * @param {number} options.corner background corner radius (0 for full bleed)
 */
function svg({ ring, star, corner }) {
  const stroke = Math.round(ring * 0.075);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="glow">
      <stop offset="0" stop-color="${MARK}" stop-opacity="0.22"/>
      <stop offset="1" stop-color="${MARK}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="${corner}" fill="${BACKGROUND}"/>
  <circle cx="256" cy="256" r="${Math.round(ring * 1.2)}" fill="url(#glow)"/>
  <circle cx="256" cy="256" r="${ring}" fill="none" stroke="${MARK}" stroke-width="${stroke}"/>
  <path d="${starPath(star)}" fill="${MARK}"/>
</svg>
`;
}

const rounded = svg({ ring: 196, star: 122, corner: 112 });
const fullBleed = svg({ ring: 176, star: 110, corner: 0 });
// Maskable icons keep the mark inside the central 80% safe zone.
const maskable = svg({ ring: 150, star: 94, corner: 0 });

const png = (source, size) => sharp(Buffer.from(source)).resize(size, size).png().toBuffer();

/** An ICO file holding PNG images, which every current browser accepts. */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + images.length * 16;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

async function write(path, data) {
  const target = join(ROOT, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data);
  console.log(`wrote ${path}`);
}

await write("app/icon.svg", rounded);
await write(
  "app/favicon.ico",
  ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(rounded, size) })))),
);
await write("app/apple-icon.png", await png(fullBleed, 180));
for (const size of [192, 512]) {
  await write(`public/icons/icon-${size}.png`, await png(rounded, size));
  await write(`public/icons/icon-maskable-${size}.png`, await png(maskable, size));
}
