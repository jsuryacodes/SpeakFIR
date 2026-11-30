// Renders deck.html to ../SpeakFIR_Pitch_Deck.pdf with Google Chrome and reports layout problems.
// Run from the repo root after npm install: npm i --no-save playwright && node pitch-deck/src/build.mjs

import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
const here = new URL('.', import.meta.url).pathname;
const html = here + 'deck.html';
const pdf = here + '../SpeakFIR_Pitch_Deck.pdf';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(pathToFileURL(html).href, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
const bad = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family));
if (bad.length) console.log('FONT ERRORS', bad);
// Overflow check: any element whose content spills out of its box or outside its slide.
const issues = await p.evaluate(() => {
  const out = [];
  for (const s of document.querySelectorAll('.slide')) {
    const sr = s.getBoundingClientRect();
    for (const e of s.querySelectorAll('*')) {
      if (e.closest('svg') && e.tagName !== 'svg') continue;
      const r = e.getBoundingClientRect();
      if (!r.width) continue;
      if (r.right > sr.right + 1 || r.bottom > sr.bottom + 1 || r.left < sr.left - 1) if (!e.matches('svg.kolam, svg.kolam *')) out.push(`${s.id} out-of-slide ${e.tagName}.${e.className?.baseVal ?? e.className} ${Math.round(r.right - sr.left)}x${Math.round(r.bottom - sr.top)}`);
      const ownText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (ownText && (r.right > sr.left + 1812 || r.bottom > sr.top + 1050 || r.left < sr.left + 100)) out.push(`${s.id} text outside safe area: "${e.textContent.trim().slice(0, 40)}" r=${Math.round(r.right)} b=${Math.round(r.bottom - sr.top)}`);
      if (e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflow !== 'visible') out.push(`${s.id} clipped ${e.tagName}.${e.className}`);
    }
  }
  return out;
});
console.log(issues.length ? issues.join('\n') : 'no overflow');
// Text-on-text overlap check between sibling blocks on each slide.
const overlaps = await p.evaluate(() => {
  const out = [];
  for (const s of document.querySelectorAll('.slide')) {
    const leaves = [...s.querySelectorAll('*')].filter((e) => !e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    const boxes = leaves.map((e) => { const rg = document.createRange(); rg.selectNodeContents(e); return [e, rg.getBoundingClientRect()]; });
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [a, ra] = boxes[i], [b, rb] = boxes[j];
      if (a.contains(b) || b.contains(a) || a.tagName === 'MARK' || b.tagName === 'MARK') continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 3 && oy > 3) out.push(`${s.id} overlap: "${a.textContent.trim().slice(0, 30)}" / "${b.textContent.trim().slice(0, 30)}"`);
    }
  }
  return out;
});
console.log(overlaps.length ? overlaps.join('\n') : 'no text overlap');
await p.pdf({ path: pdf, width: '1920px', height: '1080px', printBackground: true, preferCSSPageSize: true });
await b.close();
