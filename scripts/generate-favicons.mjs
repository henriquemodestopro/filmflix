// Gera favicon e ícones PWA a partir do arquivo oficial Favicon.png (raiz do projeto).
// Uso: node scripts/generate-favicons.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const source = path.join(root, 'Favicon.png');
const brand = path.join(root, 'public', 'brand');
await mkdir(brand, { recursive: true });

const BG = { r: 9, g: 9, b: 11, alpha: 1 }; // #09090B
const resize = (size) => sharp(source).resize(size, size, { fit: 'cover' }).png({ compressionLevel: 9 }).toBuffer();

// Ícones padrão
for (const s of [32, 192, 512]) await writeFile(path.join(brand, `filmflix-icon-${s}.png`), await resize(s));
await writeFile(path.join(brand, 'apple-touch-icon.png'), await resize(180));

// Maskable: ícone a 80% sobre fundo da marca (zona segura do Android)
const inner = await resize(410);
const maskable = await sharp({ create: { width: 512, height: 512, channels: 4, background: BG } })
  .composite([{ input: inner, gravity: 'center' }])
  .png()
  .toBuffer();
await writeFile(path.join(brand, 'filmflix-maskable-512.png'), maskable);

// favicon.ico com PNGs 16, 32 e 48 embutidos (ICO aceita PNG)
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(resize));
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
const entries = [];
let offset = 6 + 16 * sizes.length;
sizes.forEach((s, i) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(s, 0);
  e.writeUInt8(s, 1);
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(images[i].length, 8);
  e.writeUInt32LE(offset, 12);
  offset += images[i].length;
  entries.push(e);
});
await writeFile(path.join(root, 'public', 'favicon.ico'), Buffer.concat([header, ...entries, ...images]));

console.log('Favicons generated from Favicon.png.');
