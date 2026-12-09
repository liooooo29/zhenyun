// lib/ink/assets.ts — 景窗取景：卷中一整段当构图单位（不再剪件摆位）
// 一处决定：画面怎么来＝这里（选窗＋取景）；笔触衔接仍走 mohai.ts assetForms。
// 为什么是「窗」不是「件」：剪件各带原处的水位/透视/比例，重新摆位＝三个画面空间拼一框
// （洲渚浮空、水位不连）；整段景窗里构图/水位/比例都是画家摆好的——自洽由构造保证。
// 素材＝夏圭《溪山清远图》（PD）六段景窗（public/ink-assets/win-*.png，平墨 alpha，
// 印章/题跋/装裱在剪取时已避开或克隆贴补）。
// 画随诗走：意象族→景窗族（山→cliff、舟→river、水/月→water、竹→grove、花→village），
// 权重决胜、叠加族（雨/风）不选窗；无主族＝基景 bridge。选窗只看诗，不看种子。
// 取景（pan 锚点＋透明度）吃种子：同文同画、换诗换景别；x 三分带取景、y 锚随窗族
// （水景锚底保水位线，山景锚腰保主峰），绝不锚顶——水位线/峰永远在画框里。
// 主题翻色＝InkSeaLayer 用 alpha 蒙版＋var(--ink) 填充，不烧死墨色（主题 11/21 深底照走）。
import { mulberry32 } from './brush';
import { EMPTY_MOTIFS, type MotifKind, type Motifs } from './motifs';

export type WindowPlacement = {
  id: string;              // 'win-cliff' | 'win-river' | 'win-water' | 'win-grove' | 'win-village' | 'win-bridge'
  src: string;             // /ink-assets/win-*.png
  x: number; y: number;    // 恒 0（一窗铺满画框）
  w: number; h: number;    // 恒 W,H
  opacity: number;
  pan: string;             // preserveAspectRatio 锚点：'xMidYMax slice' 等
};

// 景窗族：claims＝认领的意象族；yAnchor＝y 裁切锚（宽框裁高时保哪里）；tag＝per-window PRNG 种子盐
const CATALOG = [
  { id: 'win-cliff',   claims: ['shan'],          yAnchor: 'YMid', tag: 0x636c6966 }, // 'clif' 峰腰
  { id: 'win-river',   claims: ['zhou'],          yAnchor: 'YMax', tag: 0x72697665 }, // 'rive' 水位
  { id: 'win-water',   claims: ['shui', 'yue'],   yAnchor: 'YMax', tag: 0x77617465 }, // 'wate' 水位
  { id: 'win-grove',   claims: ['zhu'],           yAnchor: 'YMax', tag: 0x67726f76 }, // 'grov'
  { id: 'win-village', claims: ['hua'],           yAnchor: 'YMax', tag: 0x76696c6c }, // 'vill'
  { id: 'win-bridge',  claims: [] as MotifKind[], yAnchor: 'YMax', tag: 0x62726964 }, // 'brid' 基景兜底
] as const;

export function windowScene(W: number, H: number, seed: number, motifs?: Motifs): WindowPlacement {
  const M = motifs ?? EMPTY_MOTIFS;
  const r2 = (v: number) => Math.round(v * 100) / 100;

  // 选窗：认领族权重和决胜；全零＝基景 bridge；平分＝目录序（不看种子——选窗只看诗）
  let win = CATALOG[CATALOG.length - 1];
  let best = 0;
  for (const w of CATALOG) {
    const s = w.claims.reduce((a, k) => a + (M[k] ?? 0), 0);
    if (s > best) { best = s; win = w; }
  }

  // 取景：x 三分带（窗内容宽窄的自然取舍），透明度微差；per-window 种子盐＝同窗不互挪
  const r = mulberry32(seed ^ win.tag);
  const xAnchor = (['xMin', 'xMid', 'xMax'] as const)[Math.floor(r() * 3)];
  const opacity = r2(0.55 + r() * 0.13);
  return {
    id: win.id,
    src: `/ink-assets/${win.id}.png`,
    x: 0, y: 0, w: W, h: H,
    opacity,
    pan: `${xAnchor}${win.yAnchor} slice`,
  };
}
