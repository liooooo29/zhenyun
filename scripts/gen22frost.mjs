// scripts/gen22frost.mjs — 从 lib/forms/frost.ts 生成 22 霜璃三枚霜蕨 data-URI，写回 styles/themes.css
// 用法：bun scripts/gen22frost.mjs（改 frost.ts 形后跑一次；shareImage.test.ts 对账钉锁两面同形）。
// 落角随排版走（读页诗行靠左、右场空）：右下大枝、左上贴上缘走（不捅诗行）、右上小枝。
// gen07dom 坑：多余 </g>＝XML 失衡静默不渲——贴前自检 <g>/</g> 平衡。
import { readFileSync, writeFileSync } from 'node:fs';
import { frostLayers } from '../lib/forms/frost.ts';
import { getTheme } from '../lib/themes/themes.ts';

const layers = frostLayers(getTheme('22').accent);
const corners = [
  { transform: 'rotate(180 62 58)', place: 'right 10px bottom 10px / 210px' },
  { transform: 'rotate(-35 62 58)', place: 'left 4px top -12px / 112px' },
  { transform: 'rotate(90 62 58)', place: 'right 8px top 8px / 120px' },
];
const uris = corners.map(({ transform, place }) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-14 -14 172 164'><g transform='${transform}' fill='none' stroke-linecap='round'>${layers}</g></svg>`;
  const opens = (svg.match(/<g[ >]/g) ?? []).length;
  const closes = (svg.match(/<\/g>/g) ?? []).length;
  if (opens !== closes) throw new Error(`<g> 失衡 ${opens}/${closes}，贴前先修`);
  // CSS 边界编码：url("…") 内层属性一律单引号（双引号会咬断 CSS 字符串→整条 background 变 none）
  return `url("data:image/svg+xml,${svg.replaceAll('"', "'").replaceAll('#', '%23')}") no-repeat ${place}`;
});

const cssPath = new URL('../styles/themes.css', import.meta.url);
let css = readFileSync(cssPath, 'utf8');
const i = css.indexOf("[data-theme='22'] .canvas-frame-22 {");
const bgStart = css.indexOf('  background:', i);
const bgEnd = css.indexOf('  -webkit-backdrop-filter:', bgStart);
if (i < 0 || bgStart < 0 || bgEnd < 0) throw new Error('找不到 22 画框 background 锚点');
const block = `  background:\n    ${uris.join(',\n    ')},\n    rgba(255, 255, 255, 0.5);\n`;
writeFileSync(cssPath, css.slice(0, bgStart) + block + css.slice(bgEnd));
console.log(`22 霜蕨 data-URI 已写回 themes.css（${uris.map((u) => u.length).join(' / ')} 字节）`);
