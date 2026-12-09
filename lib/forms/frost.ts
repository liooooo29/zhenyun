// lib/forms/frost.ts — 22 霜璃霜蕨（形一处定，两面同语言）
// shareStyle frostBack 吃 frostDef 画 <defs>；styles/themes.css 三枚 data-URI 由
// scripts/gen22frost.mjs 从本模块生成（shareImage.test.ts 对账钉锁两面 d 同形）。
// 真蕨三根骨：主茎收梢（三段递减）、羽枝互生递减（不对生穿干）、梢端细齿；
// 霜是冰晶不是描边：晶体三层画法（蓝影错位＋白芯实体＋细蓝脉）。
// v1 病根＝等粗光杆＋对生短钩＝鱼骨刺、白芯同轴全灭（06 教训：形错不是工差，换骨不精修）。

export type FrostStroke = { d: string; w: number };
export type FrostFrond = { d: string; w: number; side: 'u' | 'd' };

/** 主茎（rachis）：粗基→细梢，三段收梢（收放比 ≥2.5） */
export const FROST_SPINE: FrostStroke[] = [
  { d: 'M0 0C20 13 38 27 54 43', w: 6.5 },
  { d: 'M54 43C67 56 78 69 88 81', w: 4 },
  { d: 'M88 81C94 87 100 93 106 100', w: 2 },
];

/** 羽枝（pinnae）：互生、朝梢前掠、向梢递减；side＝茎的上/下侧 */
export const FROST_FRONDS: FrostFrond[] = [
  { d: 'M14 9C24 4 36 1 46 2', w: 3, side: 'u' },
  { d: 'M32 23C34 33 37 42 42 50', w: 3, side: 'd' },
  { d: 'M50 39C58 34 68 31 77 31', w: 2.4, side: 'u' },
  { d: 'M67 56C69 65 72 74 76 81', w: 2.4, side: 'd' },
  { d: 'M83 72C90 68 98 66 105 66', w: 1.7, side: 'u' },
  { d: 'M95 85C96 90 98 94 100 97', w: 1.7, side: 'd' },
  { d: 'M99 89C103 86 108 85 112 85', w: 1.2, side: 'u' },
];

/** 细齿（羽枝小齿＋梢端微齿）：走蓝脉 */
export const FROST_TEETH: FrostStroke[] = [
  { d: 'M28 4L30 -3', w: 1.2 },
  { d: 'M38 2L41 -5', w: 1.2 },
  { d: 'M35 33L30 37', w: 1.2 },
  { d: 'M38 43L34 48', w: 1.2 },
  { d: 'M62 33L64 27', w: 1.1 },
  { d: 'M71 31L74 25', w: 1.1 },
  { d: 'M70 66L65 70', w: 1.1 },
  { d: 'M94 68L96 62', w: 1 },
  { d: 'M106 100L113 103', w: 1 },
  { d: 'M106 100L109 94', w: 1 },
];

/** 晶体三层画法：蓝影错位（晨光右上→影落左下）＋白芯实体＋细蓝脉走白芯上 */
export const FROST_PAINT = {
  shadow: { dx: -2.5, dy: 3, opacity: 0.22, widthScale: 1.5 },
  core: { opacity: 0.85, widthScale: 1 },
  veins: { opacity: 0.38, width: 1.2 },
};

const paths = (strokes: readonly FrostStroke[], widthScale = 1, width?: number) =>
  strokes.map((s) => `<path d="${s.d}" stroke-width="${width ?? s.w * widthScale}"/>`).join('');

/** 三层笔画（DOM data-URI 与 share defs 共吃）：影在后、白芯实体、蓝脉走面上 */
export function frostLayers(accent: string): string {
  const body = [...FROST_SPINE, ...FROST_FRONDS];
  return (
    `<g id="frost-shadow" transform="translate(${FROST_PAINT.shadow.dx} ${FROST_PAINT.shadow.dy})" stroke="${accent}" stroke-opacity="${FROST_PAINT.shadow.opacity}">${paths(body, FROST_PAINT.shadow.widthScale)}</g>` +
    `<g id="frost-core" stroke="#FFFFFF" stroke-opacity="${FROST_PAINT.core.opacity}">${paths(body, FROST_PAINT.core.widthScale)}</g>` +
    `<g id="frost-veins" stroke="${accent}" stroke-opacity="${FROST_PAINT.veins.opacity}">${paths(body, 1, FROST_PAINT.veins.width)}${paths(FROST_TEETH)}</g>`
  );
}

/** share frostBack <defs> 件：一支完整霜蕨（<use> 变换定落角） */
export function frostDef(accent: string): string {
  return `<g id="frost" fill="none" stroke-linecap="round">${frostLayers(accent)}</g>`;
}
