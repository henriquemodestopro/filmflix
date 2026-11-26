// Gera ativos de marca originais (SVG/PNG/ICO) e imagens de DEMONSTRAÇÃO.
// Uso: node scripts/generate-icons.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const brand = path.join(root, 'public', 'brand');
const demo = path.join(root, 'public', 'demo');
await mkdir(brand, { recursive: true });
await mkdir(demo, { recursive: true });

const RED = '#E50914';
const BG = '#09090B';
const MARK_PATH = 'M9 7h14v4H13v3.2L21.5 18 13 21.8V25H9z';

const icon = (size = 32, pad = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-pad} ${-pad} ${32 + pad * 2} ${32 + pad * 2}">
  ${pad ? `<rect x="${-pad}" y="${-pad}" width="${32 + pad * 2}" height="${32 + pad * 2}" fill="${RED}"/>` : ''}
  <rect width="32" height="32" rx="7" fill="${RED}"/>
  <path d="${MARK_PATH}" fill="#FFFFFF"/>
</svg>`;

const wordmark = (variant) => {
  const film = variant === 'dark' ? '#FFFFFF' : '#09090B';
  const bg = variant === 'dark' ? BG : '#FFFFFF';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="96" viewBox="0 0 360 96" role="img" aria-label="FilmFlix">
  <rect width="360" height="96" fill="${bg}"/>
  <g transform="translate(16 16) scale(2)"><rect width="32" height="32" rx="7" fill="${RED}"/><path d="${MARK_PATH}" fill="#FFFFFF"/></g>
  <text x="96" y="68" font-family="'Bebas Neue',Oswald,Impact,'Arial Black',Arial,sans-serif" font-weight="700" font-size="60" letter-spacing="1"><tspan fill="${film}">Film</tspan><tspan fill="${RED}">Flix</tspan></text>
</svg>`;
};

await writeFile(path.join(brand, 'filmflix-icon.svg'), icon(32));
await writeFile(path.join(brand, 'filmflix-logo-dark.svg'), wordmark('dark'));
await writeFile(path.join(brand, 'filmflix-logo-light.svg'), wordmark('light'));

// Favicon e ícones PWA: gerados a partir de Favicon.png por scripts/generate-favicons.mjs

// Imagem OG padrão 1200x630 (original, sem material de terceiros)
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs><radialGradient id="g" cx="80%" cy="20%" r="90%"><stop offset="0" stop-color="#3b0a0d"/><stop offset="1" stop-color="${BG}"/></radialGradient></defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <g transform="translate(100 215) scale(6)"><rect width="32" height="32" rx="7" fill="${RED}"/><path d="${MARK_PATH}" fill="#fff"/></g>
  <text x="330" y="350" font-family="'Bebas Neue',Oswald,Impact,'Arial Black',Arial,sans-serif" font-weight="700" font-size="170"><tspan fill="#fff">Film</tspan><tspan fill="${RED}">Flix</tspan></text>
  <text x="335" y="420" font-family="Arial,sans-serif" font-size="40" fill="#A1A1AA">Find what to watch · Descubra onde assistir</text>
</svg>`;
await writeFile(path.join(brand, 'og-default.png'), await sharp(Buffer.from(og)).png().toBuffer());

// ---- DEMO: pôsteres e fundos fictícios gerados (sem obras reais) ----
const ids = [900001, 900002, 900003, 900004, 900005, 900006, 900007, 900008, 900009, 900010, 900101, 900102, 900103, 900104, 900105, 900106];
const palettes = [
  ['#1e3a8a', '#0ea5e9'], ['#4c1d95', '#db2777'], ['#14532d', '#84cc16'], ['#7c2d12', '#f97316'],
  ['#134e4a', '#2dd4bf'], ['#3f3f46', '#a1a1aa'], ['#831843', '#f472b6'], ['#78350f', '#facc15'],
];
ids.forEach(async (id, i) => {
  const [a, b] = palettes[i % palettes.length];
  const poster = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750" viewBox="0 0 500 750">
  <defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect width="500" height="750" fill="url(#p)"/>
  <circle cx="${120 + (i * 53) % 260}" cy="${200 + (i * 71) % 300}" r="${90 + (i % 4) * 30}" fill="#fff" fill-opacity=".12"/>
  <rect x="0" y="560" width="500" height="190" fill="#000" fill-opacity=".45"/>
  <text x="250" y="650" text-anchor="middle" font-family="Arial,sans-serif" font-size="44" font-weight="700" fill="#fff" fill-opacity=".9">DEMO</text>
  <text x="250" y="700" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" fill="#fff" fill-opacity=".7">#${id}</text>
</svg>`;
  const backdrop = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BG}"/><stop offset=".55" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect width="1280" height="720" fill="url(#b)"/>
  <circle cx="${900 + (i * 37) % 200}" cy="${220 + (i * 29) % 200}" r="${220 + (i % 3) * 40}" fill="#fff" fill-opacity=".07"/>
  <text x="1240" y="690" text-anchor="end" font-family="Arial,sans-serif" font-size="28" fill="#fff" fill-opacity=".4">DEMO · FilmFlix</text>
</svg>`;
  await writeFile(path.join(demo, `poster-${id}.svg`), poster);
  await writeFile(path.join(demo, `backdrop-${id}.svg`), backdrop);
});
console.log('Brand and demo assets generated.');
