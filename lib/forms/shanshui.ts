// lib/forms/shanshui.ts — 15 云山诗画（一处定形，两面同语言）
// 「新中式云山诗画」（甲 云山留白＋案A 浅雾通铺）：生成云山景（纯函数 SVG）＋诗写进留白＋朱印收块尾——
// 平远三段（远/中/近山）＋云雾隔层＋天光渐变＋朱日/小舟/飞鸟显生气；诗题跋浮画右上空场，不设带框。
// 两面同语言：hjSceneSvg() 一处生成——DOM .hj-huaxin innerHTML / 分享嵌套 <svg> 同一字符串；
// 布局律 hjLayout：右起单排一句一栏，字径三级取小装下（顶格 72→宽度装下→高度封顶 9 字 648），
// 块随字收 hug（右缘 SHI_RIGHT 让开），带高随内容收放；hjCssVars 画素→cqw 投影，字随窗走。
export const HJ_SCENE = { w: 1788, h: 1050 };

/** 云山景色（场景自用——UI 纸色另走 themes，案A 浅雾通铺不撞场景天光）：
 *  sky 上段天光＝细晕色＝印文色（两面同数） */
export const HJ_PAL = {
  sky: '#F7F2E6',
  skyMid: '#EEF1EF',
  skyLow: '#E3EAEC',
  sun: '#D98069',
  far: '#A2B5BF',
  mist: '#F7F3EA',
  mistLow: '#EDF1F0',
  mid: '#6C8794',
  near: '#415C6B',
  water: '#D9E3E4',
  waterLine: '#F2F6F5',
  boat: '#33474F',
  bird: '#3A505C',
} as const;

/** 题跋带（画素，景宽坐标）：留 56/44＋浮位 89（5cqw，右上空场）＋右缘 54（3cqw，hug 不贴死边） */
export const SHI_PAD_X = 56;
export const SHI_PAD_Y = 44;
export const SHI_TOP = 89;
export const SHI_RIGHT = 54;

/** 细晕双环（v11 家法沿用）：字周天光双环晕托读（托字不托景）——
 *  环径画素（DOM text-shadow blur 0.30/0.90cqw 同数；分享字影 feGaussianBlur σ＝环径/2 同式） */
export const SHI_HALO: readonly [number, number] = [5.4, 16.1]; // [内环, 外环] 画素

/** 款印印面比字径（两面同数：CSS ::after / 分享 seal side） */
export const SHI_SEAL = 1.06;

export interface HjCol {
  kind: 'title' | 'tag' | 'line' | 'seal';
  text: string;
  x: number; // 栏中轴（画素，景宽坐标：块缘内留后右起排）
  line?: number; // 句栏挂原句序：读页校韵/韵脚按句找家（一句一栏，无折续）
}

export interface HjLayout {
  pitch: number; // 栏距（画素）
  charPx: number; // 字径（画素）
  shiH: number; // 带高（画素）＝最长栏×字径＋带留 2×SHI_PAD_Y——随内容收放
  blockW: number; // 块宽（画素）＝hug 块宽：2×带留＋半栏隙＋(栏数−1)×栏距＋款印——两面同尺
  cols: HjCol[]; // 题/片签/句/款印，右起单排（一句一栏）
}

/** 栏距/字径/带高/块宽画素→景窗宽（HJ_SCENE.w）的 cqw：DOM 字随窗走，与分享同语言（测试对账） */
export function hjCssVars(layout: HjLayout): { '--hj-pitch': string; '--hj-char': string; '--hj-shi-h': string; '--hj-block-w': string } {
  return {
    '--hj-pitch': `${((layout.pitch / HJ_SCENE.w) * 100).toFixed(3)}cqw`,
    '--hj-char': `${((layout.charPx / HJ_SCENE.w) * 100).toFixed(3)}cqw`,
    '--hj-shi-h': `${((layout.shiH / HJ_SCENE.w) * 100).toFixed(3)}cqw`,
    '--hj-block-w': `${((layout.blockW / HJ_SCENE.w) * 100).toFixed(3)}cqw`,
  };
}

/** 高度封顶（行数）：带高封顶九字满带——超 9 字长句压字径装下，不折栏 */
const SHI_ROWS_CAP = 9;
/** 字径上限：顶格 72（竖幅96 顶格随画心死——字要有留白里的存在感，又不吞景）——短款大字，长词按宽度/高度装下再收 */
const SHI_CHAR_CAP = 72;

/** 题跋竖排（右起单排）：题→诗（片签插句前，首片不标）→款印收块尾。
 *  一句一栏（折续废——就带就写行块一列一格），字径三级取小装下：顶格 72
 *  → 宽度装下 ⌊⌊1622/栏数⌋·0.72⌋（右缘让开后的栏场 W−SHI_RIGHT−2×SHI_PAD_X）→ 高度封顶 ⌊648/最长栏⌋；
 *  栏距＝⌈字径/0.72⌉（比径不变）。带高＝最长栏×字径＋2×44。块宽＝hug 宽（块随字收）。
 *  纯函数，画素单位。 */
export function hjLayout(
  title: string,
  lines: string[],
  tags?: ReadonlyMap<number, string>,
): HjLayout {
  type Item = Pick<HjCol, 'kind' | 'text' | 'line'>;
  const items: Item[] = [];
  if (title) items.push({ kind: 'title', text: title });
  lines.forEach((line, i) => {
    if (tags?.has(i)) items.push({ kind: 'tag', text: tags.get(i)! });
    items.push({ kind: 'line', text: line, line: i }); // 空句也占栏（右起句位不塌）
  });
  items.push({ kind: 'seal', text: '斟韵' }); // 款印收块尾＝最左
  const tallest = Math.max(...items.map((it) => [...it.text].length)); // 最长栏定带高
  const field = HJ_SCENE.w - SHI_RIGHT - 2 * SHI_PAD_X; // 栏场 1622（hug 块收在窗内）
  const charW = Math.floor(Math.floor(field / items.length) * 0.72); // 宽度装下（比径 0.72）
  const charH = Math.floor((SHI_ROWS_CAP * SHI_CHAR_CAP) / tallest); // 高度封顶（只咬超 9 字行）
  const charPx = Math.min(SHI_CHAR_CAP, charW, charH);
  const pitch = Math.ceil(charPx / 0.72);
  const shiH = tallest * charPx + 2 * SHI_PAD_Y; // 带高随内容收放
  // 块随字收：hug 宽＝右留（带留＋半栏隙，栏中轴贴块缘＋pitch/2）＋栏列＋款印＋左留
  const blockW = 2 * SHI_PAD_X + (pitch - charPx) / 2 + (items.length - 1) * pitch + charPx * SHI_SEAL;
  const edge = HJ_SCENE.w - SHI_RIGHT - SHI_PAD_X; // 块缘内留后（hug 贴右后＝块右缘再入 54＋56）
  const cols = items.map((it, i) => ({
    ...it,
    x: edge - Math.round((i + 0.5) * pitch), // 右起单排，栏距 pitch 步进
  }));
  return { pitch, charPx, shiH, blockW, cols };
}

/* ── 云山景（纯函数 SVG，两面同一字符串）：天光渐变＋朱日＋远中近三山（定种子 ridge）＋
   云雾隔层柔边＋水天一色＋小舟飞鸟——平远三段，右上留白给诗 ── */

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 山脊折线（161 点）：y＝baseY − amp·env·und——env 高度偏左收右（右上天光留白给诗），
 *  und 三频正弦起伏；close 收底边 bottom。定种子出定形（纯函数） */
function ridgeD(bottom: number, baseY: number, amp: number, seed: number, envPow: number): string {
  const r = mulberry32(seed);
  const ph1 = r() * 6.28;
  const ph2 = r() * 6.28;
  const ph3 = r() * 6.28;
  let d = '';
  for (let i = 0; i <= 160; i++) {
    const x = (HJ_SCENE.w * i) / 160;
    const env = 0.32 + 0.68 * Math.pow(1 - x / HJ_SCENE.w, envPow);
    const und = 0.60 + 0.22 * Math.sin(x * 0.004 + ph1) + 0.12 * Math.sin(x * 0.0117 + ph2) + 0.06 * Math.sin(x * 0.0261 + ph3);
    const y = baseY - amp * env * und;
    d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return d + `L${HJ_SCENE.w} ${bottom}L0 ${bottom}Z`;
}

/** 云山景 inner markup（defs＋景物，不含外层 <svg>——分享嵌套/测试断言走 hjSceneSvg） */
export function hjSceneBody(): string {
  const { w, h } = HJ_SCENE;
  return (
    `<defs><linearGradient id="hjSky" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${HJ_PAL.sky}"/><stop offset="0.62" stop-color="${HJ_PAL.skyMid}"/><stop offset="1" stop-color="${HJ_PAL.skyLow}"/>` +
    `</linearGradient><filter id="hjMist" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="26"/></filter></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#hjSky)"/>` +
    `<circle cx="600" cy="285" r="46" fill="${HJ_PAL.sun}" opacity="0.5"/>` +
    `<path d="${ridgeD(h, 660, 130, 11, 1.4)}" fill="${HJ_PAL.far}" opacity="0.55"/>` +
    `<rect x="-40" y="600" width="${w + 80}" height="110" fill="${HJ_PAL.mist}" opacity="0.5" filter="url(#hjMist)"/>` +
    `<path d="${ridgeD(h, 800, 150, 23, 1.8)}" fill="${HJ_PAL.mid}" opacity="0.85"/>` +
    `<rect x="-40" y="745" width="${w + 80}" height="100" fill="${HJ_PAL.mist}" opacity="0.45" filter="url(#hjMist)"/>` +
    `<path d="${ridgeD(952, 950, 240, 37, 2.6)}" fill="${HJ_PAL.near}"/>` +
    `<rect x="-40" y="880" width="${w + 80}" height="70" fill="${HJ_PAL.mistLow}" opacity="0.35" filter="url(#hjMist)"/>` +
    `<rect y="945" width="${w}" height="105" fill="${HJ_PAL.water}"/>` +
    `<g stroke="${HJ_PAL.waterLine}" stroke-width="3" fill="none">` +
    `<path d="M180 985h260" opacity="0.5"/><path d="M520 1012h320" opacity="0.4"/><path d="M1120 978h260" opacity="0.45"/></g>` +
    `<path d="M452 972q10 -8 26 -2l-6 8q-10 4 -20 -6Z" fill="${HJ_PAL.boat}" opacity="0.85"/>` +
    `<path d="M466 970l4 -26" stroke="${HJ_PAL.boat}" stroke-width="3" fill="none" opacity="0.85"/>` +
    `<g stroke="${HJ_PAL.bird}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.6">` +
    `<path d="M742 250q7 -7 14 0q7 -7 14 0"/><path d="M800 296q7 -7 14 0q7 -7 14 0"/><path d="M862 246q7 -7 14 0q7 -7 14 0"/></g>`
  );
}

/** 云山景整幅 <svg>（纯函数，同参同串）：DOM 危险注入 / 分享嵌套，两面同一字符串。
 *  width/height 100%＋preserveAspectRatio none：两面皆满幅无隙（DOM 守景比、分享画布同景比） */
export function hjSceneSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${HJ_SCENE.w} ${HJ_SCENE.h}" preserveAspectRatio="none" width="100%" height="100%">` +
    hjSceneBody() +
    `</svg>`
  );
}
