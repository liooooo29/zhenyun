// scripts/share-sheet-gen.ts — 一次性：把 18 主题的分享图 SVG 落盘（/tmp/share-sheet/），供展示拼板用
import { mkdirSync, writeFileSync } from 'node:fs';
import { shareSvg } from '../lib/share/shareImage.ts';
import { THEMES } from '../lib/themes/themes.ts';

const poem = {
  title: '围炉夜话',
  formLabel: '唐诗 · 七绝',
  lines: ['大雪围炉酒暖时', '天涯此夜两相思', '欲将明月三千丈', '化作寒梅寄一枝'],
};

mkdirSync('/tmp/share-sheet', { recursive: true });
for (const t of THEMES) {
  const img = shareSvg(poem, t);
  writeFileSync(`/tmp/share-sheet/${t.id}.svg`, img.svg);
}
console.log(THEMES.length + ' themes written');
