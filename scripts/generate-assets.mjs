import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.resolve(__dirname, '..', 'public');
await mkdir(PUBLIC, { recursive: true });

const ogSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#FAF8F5"/>
  <rect x="0" y="0" width="18" height="630" fill="#1B4332"/>
  <rect x="76" y="64" width="1048" height="1" fill="#DED7CA"/>
  <text x="76" y="104" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="600" letter-spacing="4.2" fill="#857E72">U.S. COLLEGE ADMISSIONS DATA ARCHIVE</text>
  <text x="70" y="255" font-family="Georgia, 'Times New Roman', serif" font-size="132" font-weight="400" letter-spacing="-6" fill="#141413">AdmitIndex</text>
  <rect x="76" y="300" width="72" height="5" fill="#1B4332"/>
  <text x="76" y="374" font-family="Georgia, 'Times New Roman', serif" font-size="46" fill="#57534B">Admissions chances. Federal data. No noise.</text>
  <text x="76" y="438" font-family="Inter, Arial, sans-serif" font-size="23" fill="#57534B">A transparent calculator for 1,095 U.S. colleges — built on IPEDS and College Scorecard records.</text>
  <rect x="76" y="506" width="1048" height="1" fill="#DED7CA"/>
  <text x="76" y="558" font-family="Inter, Arial, sans-serif" font-size="19" font-weight="600" letter-spacing="2.4" fill="#1B4332">ADMITINDEX.ONLINE</text>
  <text x="1124" y="558" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="18" letter-spacing="1.8" fill="#857E72">1,095 COLLEGES · 51 JURISDICTIONS</text>
  <g transform="translate(990 92)">
    <rect width="120" height="120" rx="14" fill="#1B4332"/>
    <path d="M30 88 56 31h14l26 57H81l-5-12H50l-5 12H30Zm17-24h14l-7-18-7 18Z" fill="#FAF8F5"/>
    <rect x="84" y="19" width="12" height="12" fill="#C9A46A"/>
  </g>
</svg>`;

const iconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
  <rect width="180" height="180" rx="28" fill="#1B4332"/>
  <path d="M39 129 80 44h20l41 85h-23l-7-18H68l-7 18H39Zm37-37h20l-10-26-10 26Z" fill="#FAF8F5"/>
  <rect x="126" y="28" width="17" height="17" fill="#C9A46A"/>
</svg>`;

await sharp(Buffer.from(ogSvg)).png().toFile(path.join(PUBLIC, 'og.png'));
await sharp(Buffer.from(iconSvg)).png().toFile(path.join(PUBLIC, 'apple-touch-icon.png'));
console.log('✓ public/og.png and public/apple-touch-icon.png generated');
