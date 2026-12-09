// lib/share/shareStyle.ts — 分享图的「主题性格」（一处决定：每主题的字与装饰）
// 应用层每主题有版式隐喻（styles/themes.css 版式特色）；分享图把这份性格带出去：
// 字体对（--font-main/--font-poem）、题与诗的字号字距、底纹装饰、落款方式。
// 只出 SVG 片段（纯函数）；版面几何在 shareImage.ts。
import { proofMarkOf, type ThemeDef } from '../themes/themes';
import { cnNum } from '../text/cnNum';
import { HEIKOU_PNG_B64, YUWEI_PNG_B64 } from './yuweiAsset';
import { frostDef } from '../forms/frost';
import { AURORA_GLOWS, AURORA_STARS } from '../forms/aurora';

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** 几何交接：装饰要知道画布多大、诗在哪、落款在哪 */
export interface ShareGeo {
  W: number;
  H: number;
  PAD: number;
  cx: number;
  n: number;
  titleY: number; // 题基线（装饰贴它起雾）
  lineTop: number;
  lineStep: number;
  sealAt: { x: number; y: number };
  lines: string[];
  lineWidths: number[]; // 每行实际排宽（装饰贴句尾用）
  sizes?: number[]; // 竖排每列字径（06 朱圈随字径定圈）
  formLabel: string;
  title: string; // 题文（14 字影随题首字）
  colXs?: number[]; // 竖排：每列 x（0＝最右列，随列数右起排）
  banXs?: { x: number; folio: number }[]; // 06 版心位：每开中缝一栏（x＝中轴，folio＝开序 1 起，页次随开翻）
}

/** 一行怎么画：普通一句一排 / 一字一格（宫格·界格·铅块） */
export type LineRenderer = (
  line: string, cx: number, y: number, size: number,
  fill: string, spacing: number, th: ThemeDef,
) => string;

export type NumRenderer = (i: number, x: number, y: number, th: ThemeDef) => string;

export interface ShareStyle {
  titleFont: string;
  poemFont: string;
  titleSize: number;
  titleSpacing: number;
  lineSize: number;
  lineSpacing: number;
  lineStep: number;
  emFactor: number; // 一字占宽倍数（宫格/铅块>1，缩字按它折算）
  lineRender: LineRenderer;
  num?: NumRenderer;
  back: (g: ShareGeo, th: ThemeDef) => string;
  front: (g: ShareGeo, th: ThemeDef) => string;
  padRight: number; // 竖排：右缘留白（版心随开进栏后只是外缘平衡）
  noLabelCol: boolean; // 竖排：体裁标不单开列（06 住版心）
  labelTiny: boolean; // 横排：体裁缩角落小字（14 极小信息＝两档制细档），无签无划
  flushLeft: boolean; // 左轴压排（14 海报）：题/信息贴 130 轴起排，行随 stagger 咬合
  stagger?: number[]; // 行咬合错落（14）：每行左缘进距，循环取用（Hofmann 式排阵）
  fieldInvert: boolean; // 满铺色场反转（14 朱场纸字，白文印面语言）
  titleWeight?: number; // 重字（海报的字是砸上去的）
  vHeight?: number; // 竖排开幅高（06 版框收随内容）
  vTop?: number; // 竖排天头
  vLine?: number; // 竖排句列字径顶格（06 满版收放）
  vGap?: number; // 竖排列距（05 册页留气口）
  inkBleed?: number; // 刀口微晕（06：字口晕边，生边＝糙）
}

/* ── 字族：对齐 themes.css 的 token 契约 ── */
const SERIF = 'Songti SC, Noto Serif SC, STSong, SimSun, serif';
const SANS = 'PingFang SC, Microsoft YaHei, Helvetica Neue, Noto Sans SC, sans-serif';
const KAI = 'LXGW WenKai, Kaiti SC, STKaiti, KaiTi, Noto Serif SC, serif';
const APPLE = '-apple-system, BlinkMacSystemFont, SF Pro Text, PingFang SC, Helvetica Neue, Noto Sans SC, sans-serif';
const MONO = 'ui-monospace, SF Mono, Menlo, Consolas, monospace';

export const q = (n: number) => Math.round(n * 100) / 100;

/* ── 基础画法：一句一排、素印落款 ── */
const plainLine: LineRenderer = (line, cx, y, size, fill, spacing) =>
  `<text x="${cx}" y="${y}" text-anchor="middle" font-size="${size}" fill="${fill}" letter-spacing="${spacing}">${esc(line)}</text>`;

/* 14 海报：左轴起排（x＝行文左缘，horizontal 按 flushLeft 传）——贴排成块是海报的排 */
const flushLine: LineRenderer = (line, x, y, size, fill, spacing) =>
  `<text x="${x}" y="${y}" text-anchor="start" font-size="${size}" fill="${fill}" letter-spacing="${spacing}">${esc(line)}</text>`;

function sealAt(p: { x: number; y: number }, th: ThemeDef, ch = '斟韵', invert = false): string {
  // invert＝印色反转（14 朱场）：场是朱印不能再是朱——纸块朱字（白文印面语言）
  return (
    `<g><rect x="${p.x}" y="${p.y}" width="64" height="64" rx="6" fill="${invert ? th.paper : th.accent}"/>` +
    `<text x="${p.x + 32}" y="${p.y + 41}" text-anchor="middle" font-size="22" fill="${invert ? th.accent : th.paper}" letter-spacing="2">${ch}</text></g>`
  );
}

/* ── 各主题性格（对齐 themes.css 版式特色的签名记号） ── */
interface Decor {
  titleFont?: string;
  poemFont?: string;
  titleSize?: number;
  titleSpacing?: number;
  lineSize?: number;
  lineSpacing?: number;
  lineStep?: number;
  emFactor?: number;
  lineRender?: LineRenderer;
  num?: NumRenderer;
  back?: (g: ShareGeo, th: ThemeDef) => string;
  marks?: (g: ShareGeo, th: ThemeDef) => string;
  sealChar?: string;
  noSeal?: boolean;
  padRight?: number;
  noLabelCol?: boolean;
  labelTiny?: boolean;
  flushLeft?: boolean;
  stagger?: number[];
  fieldInvert?: boolean;
  sealInvert?: boolean;
  titleWeight?: number;
  vHeight?: number; // 竖排开幅高（06 版框收随内容）
  vTop?: number; // 竖排天头（06 收天头地脚）
  vLine?: number; // 竖排句列字径顶格（06 满版收放）
  vGap?: number; // 竖排列距（05 册页留气口：手写书法不挤）
  inkBleed?: number; // 刀口微晕（06：字口晕边）
}

/* 01 绢素：绢纹经纬 + 闲章「素」 */
function silkBack(g: ShareGeo, th: ThemeDef): string {
  return (
    `<defs><pattern id="silk" width="10" height="10" patternUnits="userSpaceOnUse">` +
    `<path d="M0 1H10" stroke="${th.ink}" stroke-opacity="0.026" stroke-width="1"/>` +
    `<path d="M1 0V10" stroke="${th.ink}" stroke-opacity="0.017" stroke-width="1"/></pattern></defs>` +
    `<rect width="${g.W}" height="${g.H}" fill="url(#silk)"/>`
  );
}
function suMark(g: ShareGeo, th: ThemeDef): string {
  // 右空场印阵：素心长方引首（朱文）→观（白文）→藏（朱文）错落收簇，
  // 落款斟韵（白文，sealAt 家具款印）当阵尾——朱白相间，四章成阵；
  // 阵随款印锚（sealAt 相对定位）＝收成一簇不散边条（纵贯钉 ≤420）；
  // 朱文章底填绢色不填 none（「无框主题不画空心框」钉子），印面 52–88px 上规模
  const bx = g.sealAt.x + 32; // 款印中心＝阵尾锚
  const by = g.sealAt.y; // 款印顶
  return (
    `<g transform="rotate(-4 ${q(bx - 38)} ${q(by - 264)})">` + // 素心引首（长方朱文）
    `<rect x="${q(bx - 64)}" y="${q(by - 326)}" width="52" height="124" rx="4" fill="${th.paper}" stroke="${th.accent}" stroke-width="4"/>` +
    `<text x="${q(bx - 38)}" y="${q(by - 274)}" text-anchor="middle" font-size="26" fill="${th.accent}">素</text>` +
    `<text x="${q(bx - 38)}" y="${q(by - 238)}" text-anchor="middle" font-size="26" fill="${th.accent}">心</text></g>` +
    `<g transform="rotate(4 ${q(bx + 12)} ${q(by - 152)})">` + // 观（白文＝朱底白字）
    `<rect x="${q(bx - 32)}" y="${q(by - 196)}" width="88" height="88" rx="4" fill="${th.accent}" fill-opacity="0.9"/>` +
    `<text x="${q(bx + 12)}" y="${q(by - 138)}" text-anchor="middle" font-size="48" fill="${th.paper}">观</text></g>` +
    `<g transform="rotate(-5 ${q(bx - 46)} ${q(by - 60)})">` + // 藏（朱文＝绢底朱字）
    `<rect x="${q(bx - 90)}" y="${q(by - 104)}" width="88" height="88" rx="4" fill="${th.paper}" stroke="${th.accent}" stroke-width="5"/>` +
    `<text x="${q(bx - 46)}" y="${q(by - 46)}" text-anchor="middle" font-size="48" fill="${th.accent}">藏</text></g>`
  );
}

/* 17 竖排双谱（案2）：大字曲词列＋工尺小字双行贴列左（q09 真双谱）＋板眼点圈右盼 */
function yueBack(g: ShareGeo, th: ThemeDef): string {
  const GC = ['合', '四', '一', '上', '尺', '工', '凡'];
  const xs = (g.colXs ?? []).slice(1); // 首列是题，谱不贴题
  let out = '';
  xs.forEach((x, i) => {
    for (let s = 0; s < 2; s++) {
      const nx = x - 78 - s * 66;
      const chars = Array.from({ length: s ? 3 : 4 }, (_, m) => GC[(i * (s ? 5 : 3) + m + s * 3) % 7]).join('·');
      out += `<text x="${q(nx)}" y="${q(g.lineTop)}" font-size="22" fill="${th.ink}" fill-opacity="0.55" letter-spacing="3" style="writing-mode:vertical-rl">${chars}</text>`;
    }
    out += `<circle cx="${q(x + 36)}" cy="${q(g.lineTop + 46)}" r="5" fill="${th.accent}" fill-opacity="0.6"/>`;
    out += `<circle cx="${q(x + 36)}" cy="${q(g.lineTop + 150)}" r="4.5" fill="none" stroke="${th.ink}" stroke-opacity="0.4" stroke-width="1.5"/>`;
  });
  return out;
}

function boxInnerMark(g: ShareGeo, th: ThemeDef): string {
  return `<rect x="58" y="58" width="${g.W - 116}" height="${g.H - 116}" fill="none" stroke="${th.accent}" stroke-width="1"/>`;
}

/* 06 宋椠（竖排真形态）：界行＝栏间竖线（真界行是竖线分栏，不是行间横线）；
   版心邻缝不画（版心两缘自带线，见 kebenMark）——双线贴脸假 */
function jiehangBack(g: ShareGeo, th: ThemeDef): string {
  const xs = g.colXs ?? [];
  if (!xs.length) return '';
  const top = g.lineTop - 30;
  const bot = g.H - g.lineTop + 30;
  const nearBanxin = (x: number) => (g.banXs ?? []).some((b) => Math.abs(b.x - x) <= g.lineStep / 2);
  let out = '';
  for (const x of xs) {
    const lx = q(x - g.lineStep / 2); // 每列左缘一根
    if (nearBanxin(lx)) continue;
    out += `<line x1="${lx}" y1="${top}" x2="${lx}" y2="${bot}" stroke="${th.line}" stroke-width="1"/>`;
  }
  const rx = q(xs[0] + g.lineStep / 2); // 最右列右缘
  if (!nearBanxin(rx)) out += `<line x1="${rx}" y1="${top}" x2="${rx}" y2="${bot}" stroke="${th.line}" stroke-width="1"/>`;
  return out;
}
/* 纸面做旧（版面随真本对形）：微斑＋边角暗晕＋洗斑——确定性画点（同 snowBack 家法），自足 SVG 不挂外图 */
function kebenBack(g: ShareGeo, th: ThemeDef): string {
  let out = '';
  for (let i = 0; i < 48; i++) {
    const x = ((i * 197) % 1013) + 20;
    const y = ((i * 271) % Math.max(1, g.H - 120)) + 60;
    const r = 1 + ((i * 13) % 4) * 0.7;
    out += `<circle cx="${x}" cy="${y}" r="${q(r)}" fill="${th.ink2}" fill-opacity="0.05"/>`;
  }
  out +=
    `<defs><radialGradient id="kb-vig" cx="50%" cy="38%" r="78%">` +
    `<stop offset="58%" stop-color="${th.ink}" stop-opacity="0"/>` +
    `<stop offset="100%" stop-color="${th.ink}" stop-opacity="0.09"/></radialGradient>` +
    `<radialGradient id="kb-stain"><stop offset="0%" stop-color="${th.ink2}" stop-opacity="0.16"/>` +
    `<stop offset="100%" stop-color="${th.ink2}" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="${g.W}" height="${g.H}" fill="url(#kb-vig)"/>` +
    `<ellipse cx="${g.PAD + 40}" cy="${g.H - 180}" rx="150" ry="110" fill="url(#kb-stain)"/>` +
    `<ellipse cx="${g.W - g.PAD - 20}" cy="220" rx="130" ry="90" fill="url(#kb-stain)"/>` +
    // 藏印入边（kb08 满页藏印收边）：天头左右＋地脚右各一钤（款印在版心，边印在天头地脚）
    [[86, 76, 0], [g.W - 138, 76, 0], [g.W - 138, g.H - 128, 1]] // 印形制多样（kb08：方圆并用）；内收不 kiss 框线（怪边界）
      .map(([x, y, round]) =>
        round
          ? `<g><circle cx="${q(x + 21)}" cy="${q(y + 21)}" r="21" fill="${th.accent}" fill-opacity="0.65"/><text x="${q(x + 21)}" y="${q(y + 29)}" text-anchor="middle" font-size="17" fill="${th.paper}">藏</text></g>`
          : `<g><rect x="${q(x)}" y="${q(y)}" width="42" height="42" rx="2" fill="${th.accent}" fill-opacity="0.65"/><text x="${q(x + 21)}" y="${q(y + 29)}" text-anchor="middle" font-size="17" fill="${th.paper}">藏</text></g>`,
      )
      .join('');
  return out + jiehangBack(g, th);
}
/* 版心随开走（每开中缝一栏，右半叶｜版心｜左半叶——同页侧 KeBanXin/KaiStack 对形）：
   上下黑口咬版框＋鱼尾在顶＋卷题小字随鱼尾＋款印钤其中＋页次落底随开翻（zztj 书影对形） */
function kebenMark(g: ShareGeo, th: ThemeDef): string {
  let out = '';
  for (const [i, b] of (g.banXs ?? []).entries()) {
    const sx = b.x;
    const fx = sx - 22;
    out +=
      // 黑口：真素材（yuweiAsset HEIKOU＝public/ink-assets/keben-heikou.png 同一份；p32 版心黑口拓形，
      // 白底 alpha＝亮度×alpha 收 <mask>）——44×4 与鱼尾等宽齐缘，上下各一钤（themes.css ::before/::after 同一张）
      `<mask id="kb-hk-t-${i}" maskUnits="userSpaceOnUse" x="${q(fx)}" y="36" width="44" height="4">` +
      `<image href="data:image/png;base64,${HEIKOU_PNG_B64}" x="${q(fx)}" y="36" width="44" height="4"/></mask>` +
      `<rect x="${q(fx)}" y="36" width="44" height="4" fill="${th.ink}" mask="url(#kb-hk-t-${i})"/>` +
      `<mask id="kb-hk-b-${i}" maskUnits="userSpaceOnUse" x="${q(fx)}" y="${g.H - 40}" width="44" height="4">` +
      `<image href="data:image/png;base64,${HEIKOU_PNG_B64}" x="${q(fx)}" y="${g.H - 40}" width="44" height="4"/></mask>` +
      `<rect x="${q(fx)}" y="${g.H - 40}" width="44" height="4" fill="${th.ink}" mask="url(#kb-hk-b-${i})"/>` +
      // 鱼尾：真素材（yuweiAsset YUWEI＝public/ink-assets/keben-yuwei.png 同一份；白底 alpha＝亮度×alpha 收 <mask>）。
      // 44×63 真比（宋紹興茶鹽司刻本版心黑鱼尾 37:53 拓形）——两面同素材：themes.css .keben-yuwei mask 同一张
      `<mask id="kb-yuwei-${i}" maskUnits="userSpaceOnUse" x="${q(fx)}" y="216" width="44" height="63">` +
      `<image href="data:image/png;base64,${YUWEI_PNG_B64}" x="${q(fx)}" y="216" width="44" height="63"/></mask>` +
      `<rect x="${q(fx)}" y="216" width="44" height="63" fill="${th.ink}" mask="url(#kb-yuwei-${i})"/>` +
      `<line x1="${q(sx - 26)}" y1="36" x2="${q(sx - 26)}" y2="${g.H - 36}" stroke="${th.line}" stroke-width="1"/>` + // 版心右缘
      `<line x1="${q(sx + 26)}" y1="36" x2="${q(sx + 26)}" y2="${g.H - 36}" stroke="${th.line}" stroke-width="1"/>`; // 版心左缘
    if (g.title) {
      out += `<text x="${sx}" y="86" font-size="18" fill="${th.ink2}" letter-spacing="6" style="writing-mode:vertical-rl">${esc(g.title)}</text>`; // 书名居版心顶（kb05：书名在鱼尾上）——折缝小字，不与题列争声
    }
    if (g.formLabel) {
      out += `<text x="${sx}" y="330" font-size="20" fill="${th.ink2}" letter-spacing="6" style="writing-mode:vertical-rl">${esc(g.formLabel)}</text>`; // 卷题随鱼尾下
    }
    out += // 款印钤版心（真本藏印也叠在版心栏里）
      `<g><rect x="${sx - 22}" y="560" width="44" height="44" rx="4" fill="${th.accent}" fill-opacity="0.9"/>` +
      `<text x="${sx}" y="588" text-anchor="middle" font-size="16" fill="${th.paper}">斟韵</text></g>`;
    out += `<text x="${sx}" y="${g.H - 150}" font-size="20" fill="${th.ink2}" letter-spacing="6" style="writing-mode:vertical-rl">${cnNum(b.folio)}</text>`; // 页次落底（随开翻）
    out += `<text x="${sx}" y="${q(g.H - 95)}" font-size="11" fill="${th.ink2}" letter-spacing="2" style="writing-mode:vertical-rl">勘韵刊</text>`; // 刻工名（kb05 版心件）
  }
  return out;
}

/* 06 做旧罩层（真宋纸的岁月感）：颗粒＋旧色晕角＋洗斑罩在字口与版框上——边缘不生（数字刀口＝生边） */
function kbGrain(g: ShareGeo, th: ThemeDef): string {
  return (
    `<defs><filter id="kb-grain"><feTurbulence type="fractalNoise" baseFrequency="0.4" numOctaves="2" stitchTiles="stitch"/>` +
    `<feColorMatrix type="matrix" values="0 0 0 0 0.32 0 0 0 0 0.28 0 0 0 0 0.2 0 0 0 0.1 0"/></filter>` +
    `<radialGradient id="kb-edge" cx="50%" cy="46%" r="76%"><stop offset="62%" stop-color="${th.ink2}" stop-opacity="0"/>` +
    `<stop offset="100%" stop-color="${th.ink2}" stop-opacity="0.14"/></radialGradient></defs>` +
    `<rect width="${g.W}" height="${g.H}" fill="url(#kb-edge)"/>` + // 旧色晕角（前层：罩字不只罩纸）
    `<rect width="${g.W}" height="${g.H}" filter="url(#kb-grain)"/>` +
    `<ellipse cx="${q(g.W * 0.16)}" cy="${q(g.H * 0.82)}" rx="130" ry="90" fill="${th.ink2}" fill-opacity="0.05"/>` + // 洗斑淡渍
    `<ellipse cx="${q(g.W * 0.84)}" cy="${q(g.H * 0.18)}" rx="110" ry="70" fill="${th.ink2}" fill-opacity="0.045"/>`
  );
}

/* 06 朱笔圈点（kb00 朱圈真形）：句尾朱圈一圈（朱批圈点句读），圈随字径 */
function kbDots(g: ShareGeo, th: ThemeDef): string {
  let out = '';
  const xs = (g.colXs ?? []).slice(-g.n); // 末 n 支＝句列（前有题列）
  xs.forEach((x, i) => {
    const line = g.lines[i] ?? '';
    if (!line.trim()) return;
    const size = g.sizes?.[i] ?? 52;
    const y = g.lineTop + line.length * (size + 4) + size * 0.45;
    out += `<circle cx="${q(x)}" cy="${q(y)}" r="${q(size * 0.12)}" fill="none" stroke="${th.accent}" stroke-width="2" stroke-opacity="0.75"/>`; // 朱圈收敛（kb00 朱圈是淡痕不是红环）
  });
  return out;
}

/* 07 冬素：雪梅构图——梅枝横影（右上入枝）＋顺风飘雪＋顶沿雪檐。
   抹布病（v1 判）：主枝 20px 等粗＋全组无差别糊＝灰板；花＝六圆 r6.5 重叠＝棉团。
   枝有骨：干粗→梢细（10.5→2）＋段间折角；影糊只糊枝身，五瓣梅点出糊层在焦点。
   二形态末两朵（第三枝 V 对开俯仰一对）＝回退优化前柔影六圆堆（入糊层）——只此一对是二形态；
   形态一＝出糊层五瓣点梅（其余梢头）。污渍病（19 款横扫判）：0.08–0.12 大软斑＝纸上水渍——删；飘雪小粒径高声量（2–5px、0.38→0.18） */
function snowBack(g: ShareGeo, th: ThemeDef): string {
  const w = g.W, h = g.H;
  let out =
    `<defs><filter id="plum-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter></defs>` +
    // 梅枝：单位空间 640×380，右缘入枝斜下左——老干三段收细＋侧枝＋针梢（粗细收放＝骨）
    `<g id="plum" transform="translate(${q(w * 0.42)} ${q(h * 0.02)}) scale(${q(w * 0.00088)})">` +
    `<g filter="url(#plum-blur)">` +
    `<g fill="none" stroke="${th.accent2}" stroke-linecap="round">` +
    `<path d="M648 -6C612 18 578 38 544 58" stroke-width="10.5" stroke-opacity="0.4"/>` +
    `<path d="M544 58C500 84 462 108 430 136" stroke-width="8" stroke-opacity="0.38"/>` +
    `<path d="M430 136C398 164 372 196 352 232" stroke-width="6" stroke-opacity="0.36"/>` +
    `<path d="M352 232C338 258 310 268 262 280" stroke-width="3.5" stroke-opacity="0.34"/>` +
    `<path d="M544 58C556 36 574 22 598 12" stroke-width="4" stroke-opacity="0.36"/>` +
    `<path d="M430 136C452 118 480 106 508 102" stroke-width="4.5" stroke-opacity="0.36"/>` +
    // 二形态末两朵（第三枝末段，回退优化前）：V 形对开——仰枝上扬＋俯枝下垂，俯仰一对
    `<path d="M262 280C244 258 218 244 188 238" stroke-width="3.5" stroke-opacity="0.34"/>` +
    `<path d="M262 280C238 306 212 326 182 342" stroke-width="2.5" stroke-opacity="0.32"/>` +
    `<path d="M468 100C462 82 448 70 430 64" stroke-width="2" stroke-opacity="0.3"/>` +
    `</g>`;
  // 二形态末两朵（回退优化前）：六圆堆大瓣入糊层＝柔影俯仰一对（不是五瓣点梅）
  for (const [bx, by] of [[188, 238], [182, 342]] as const) {
    out += `<g fill="${th.accent2}" stroke="none" fill-opacity="0.4">` +
      `<circle cx="${bx}" cy="${by}" r="4.5"/><circle cx="${bx}" cy="${by - 9}" r="6.5"/>` +
      `<circle cx="${bx + 8.5}" cy="${by - 3}" r="6.5"/><circle cx="${bx + 5}" cy="${by + 7}" r="6.5"/>` +
      `<circle cx="${bx - 5}" cy="${by + 7}" r="6.5"/><circle cx="${bx - 8.5}" cy="${by - 3}" r="6.5"/></g>`;
  }
  out += `</g>`; // 收影糊层（枝身＋末两朵）
  // 五瓣点梅（出糊层）：瓣 r3 留缝＋蕊一点——重叠大圆＝棉团
  for (const [bx, by] of [[598, 12], [508, 102], [430, 64]] as const) {
    out += `<g fill="${th.accent2}" stroke="none" fill-opacity="0.4">` +
      `<circle cx="${bx}" cy="${by - 4.6}" r="3"/><circle cx="${bx + 4.4}" cy="${by - 1.4}" r="3"/>` +
      `<circle cx="${bx + 2.7}" cy="${by + 3.7}" r="3"/><circle cx="${bx - 2.7}" cy="${by + 3.7}" r="3"/>` +
      `<circle cx="${bx - 4.4}" cy="${by - 1.4}" r="3"/><circle cx="${bx}" cy="${by}" r="1.8"/></g>`;
  }
  out += `</g>`;
  // 飘雪：顺梅枝风向往左下飘散，越飘越淡（不是满幅均匀撒点）
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const x = q(w * (0.88 - 0.74 * t + ((((i * 37) % 11) - 5) * 0.012)));
    const y = q(h * (0.1 + 0.56 * t + ((((i * 53) % 13) - 6) * 0.014)));
    out += `<circle cx="${x}" cy="${y}" r="${2 + ((i * 29) % 4)}" fill="${th.accent2}" fill-opacity="${q(0.38 - t * 0.2)}"/>`;
  }
  // 顶沿雪檐：纸色雪堆带（波缘＝雪落上缘积成一脊，不是圆点阵）
  out += `<path d="M0 0H${g.W}V18 Q${q(g.W * 0.8)} 34 ${q(g.W * 0.62)} 16 T${q(g.W * 0.35)} 22 T0 12Z" fill="${th.paper2}"/>`;
  return out;
}

/* 08 墨海：墨晕 + 飞白斜丝 + 墨月 + 卫星溅点（CSS「海线枯笔横扫＋卫星溅点＋右上墨月」四件凑齐；
   墨月＝不画月画月光（mohai 同语收静态）：大晕＝光＋断口月边 268° 残弧；溅点＝短锋一甩躲开扫线带） */
function inkBack(g: ShareGeo, th: ThemeDef): string {
  let out =
    `<defs><radialGradient id="wash"><stop offset="0" stop-color="${th.ink}" stop-opacity="0.1"/>` +
    `<stop offset="1" stop-color="${th.ink}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="moon-glow"><stop offset="0" stop-color="${th.ink}" stop-opacity="0.1"/>` +
    `<stop offset="1" stop-color="${th.ink}" stop-opacity="0"/></radialGradient></defs>` +
    `<ellipse cx="${q(g.W * 0.28)}" cy="${q(g.H * 0.3)}" rx="${q(g.W * 0.34)}" ry="${q(g.H * 0.28)}" fill="url(#wash)"/>` +
    `<ellipse cx="${q(g.W * 0.72)}" cy="${q(g.H * 0.62)}" rx="${q(g.W * 0.3)}" ry="${q(g.H * 0.24)}" fill="url(#wash)"/>`;
  for (let i = 0; i < 6; i++) {
    const x = 140 + i * 150;
    out += `<line x1="${x}" y1="${q(g.H * 0.18)}" x2="${x + 90}" y2="${q(g.H * 0.18) + 160}" stroke="${th.ink}" stroke-opacity="0.06" stroke-width="${2 + (i % 3)}"/>`;
  }
  // 墨月（题区右上）：大晕＝光，断口月边一笔（起 0.4 rad、缺 1.2 rad——干笔残边不是机械整圆）
  const mx = q(g.W * 0.82), my = q(g.H * 0.14), mr = 24;
  const p0x = q(mx + Math.cos(0.4) * mr), p0y = q(my + Math.sin(0.4) * mr);
  const p1x = q(mx + Math.cos(Math.PI * 2 - 1.2) * mr), p1y = q(my + Math.sin(Math.PI * 2 - 1.2) * mr);
  out +=
    `<ellipse cx="${mx}" cy="${my}" rx="${q(mr * 2.6)}" ry="${q(mr * 2.2)}" fill="url(#moon-glow)"/>` +
    `<path d="M ${p0x} ${p0y} A ${mr} ${mr} 0 1 1 ${p1x} ${p1y}" fill="none" stroke="${th.ink}" stroke-opacity="0.32" stroke-width="3" stroke-linecap="round"/>`;
  // 溅点 ×6：短锋一甩（卫星溅点）——躲开扫线带（飞白止于 H*0.18+160），点带贴其下不压字
  const flicks: [number, number, number, number][] = [
    [0.17, 0, 7, -3], [0.3, 1, -4, 7], [0.5, 2, 8, 2],
    [0.63, 3, -6, -5], [0.78, 4, 5, 6], [0.9, 5, -7, 4],
  ];
  flicks.forEach(([fx, k, dx, dy], i) => {
    const x0 = q(g.W * fx), y0 = q(g.H * 0.18 + 170 + k * 8);
    out += `<line x1="${x0}" y1="${y0}" x2="${q(x0 + dx * 2.2)}" y2="${q(y0 + dy * 2.2)}" stroke="${th.ink}" stroke-opacity="${i % 2 ? 0.32 : 0.42}" stroke-width="${2 + (i % 3) * 0.6}" stroke-linecap="round"/>`;
  });
  return out;
}

/* 09 此刻：时间轴骨力 + 「此刻 ▌」游标 + mono 行号——删尽浮饰，唯余此刻 */
function rulerBack(g: ShareGeo, th: ThemeDef): string {
  // 基线粗墨（1px 发丝＝耳语）＋刻线长短两级（同高齿梳＝底纹；构图件要层级）
  let out = `<line x1="80" y1="56" x2="${g.W - 80}" y2="56" stroke="${th.ink}" stroke-width="2"/>`;
  for (let i = 0; i <= 20; i++) {
    const x = q(80 + (i * (g.W - 160)) / 20);
    const major = i % 5 === 0;
    out += `<line x1="${x}" y1="56" x2="${x}" y2="${56 + (major ? 16 : 8)}" stroke="${th.ink}" stroke-opacity="${major ? 0.72 : 0.42}" stroke-width="1"/>`;
  }
  return out;
}
function numMono(i: number, x: number, y: number, th: ThemeDef): string {
  return `<text x="${x}" y="${y}" font-size="20" fill="${th.ink2}" font-family="${MONO}">${String(i + 1).padStart(2, '0')}</text>`;
}
function numRed(i: number, x: number, y: number, th: ThemeDef): string {
  // 校红汉字行号（numOf 默认＝cnNum 合同；零补位 mono 是 09 的词）——CSS「校红汉字行号」同字
  return `<text x="${x}" y="${y}" font-size="20" fill="${th.accent2}">${cnNum(i + 1)}</text>`;
}
function nowMark(g: ShareGeo, th: ThemeDef): string {
  const d = new Date();
  const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  // 游标＝轴上 live 点：墨色时间戳＋朱色 ▌ 光标（呼应韵脚朱点）——「此刻」是真实时间不是布景
  return `<text x="${g.W - 130}" y="42" text-anchor="end" font-size="22" fill="${th.ink}" letter-spacing="4" font-family="${MONO}">此刻 ${hhmm} <tspan fill="${th.accent}">▌</tspan></text>`;
}

/* 10 山海：青绿山头放大到框底——远岫淡青铺势（山脊走题线与诗行之间的净道，
   不切字）＋左右石青大峰环谷＋山脚缓丘，山足全踩框底，诗坐在山谷留白里，泥金勾脊；
   云雾隔层＝纸色波形云带夹在远岫/中峰/近丘间（真青绿山水纵深全靠云雾留白分层） */
function mountainBack(g: ShareGeo, th: ThemeDef): string {
  const w = g.W, h = g.H;
  const y = (f: number) => q(h * f);
  const x = (f: number) => q(w * f);
  // 远岫边探出画外（-40/w+40）：柔边滤镜取样不落框缘缝
  const far =
    `-40,${h} -40,${y(0.28)} ${x(0.08)},${y(0.22)} ${x(0.17)},${y(0.3)} ${x(0.26)},${y(0.24)}` +
    ` ${x(0.35)},${y(0.36)} ${x(0.44)},${y(0.34)} ${x(0.53)},${y(0.38)} ${x(0.62)},${y(0.35)}` +
    ` ${x(0.71)},${y(0.37)} ${x(0.8)},${y(0.26)} ${x(0.89)},${y(0.31)} ${x(0.96)},${y(0.23)} ${w + 40},${y(0.29)} ${w + 40},${h}`;
  const left =
    `0,${h} 0,${y(0.58)} ${x(0.06)},${y(0.5)} ${x(0.12)},${y(0.57)} ${x(0.18)},${y(0.44)}` +
    ` ${x(0.24)},${y(0.54)} ${x(0.28)},${y(0.64)} ${x(0.3)},${h}`;
  const right =
    `${x(0.7)},${h} ${x(0.72)},${y(0.63)} ${x(0.77)},${y(0.53)} ${x(0.83)},${y(0.59)}` +
    ` ${x(0.88)},${y(0.45)} ${x(0.94)},${y(0.55)} ${w},${y(0.48)} ${w},${h}`;
  const foot =
    `0,${h} 0,${y(0.89)} ${x(0.12)},${y(0.84)} ${x(0.25)},${y(0.88)} ${x(0.38)},${y(0.82)}` +
    ` ${x(0.5)},${y(0.87)} ${x(0.62)},${y(0.83)} ${x(0.75)},${y(0.88)} ${x(0.88)},${y(0.84)} ${w},${y(0.87)} ${w},${h}`;
  // 云雾带（纸色波形）：远岫脚下云海＋中峰脚下云脚——C 曲线波形边缘，留白即画
  const mist1 =
    `M0 ${y(0.40)} C${x(0.12)} ${y(0.35)} ${x(0.22)} ${y(0.44)} ${x(0.35)} ${y(0.39)}` +
    ` C${x(0.48)} ${y(0.34)} ${x(0.58)} ${y(0.43)} ${x(0.7)} ${y(0.38)}` +
    ` C${x(0.82)} ${y(0.33)} ${x(0.92)} ${y(0.42)} ${w} ${y(0.37)}` +
    ` L${w} ${y(0.50)} C${x(0.88)} ${y(0.55)} ${x(0.78)} ${y(0.46)} ${x(0.65)} ${y(0.51)}` +
    ` C${x(0.52)} ${y(0.56)} ${x(0.42)} ${y(0.47)} ${x(0.3)} ${y(0.52)}` +
    ` C${x(0.18)} ${y(0.57)} ${x(0.08)} ${y(0.48)} 0 ${y(0.53)} Z`;
  const mist2 =
    `M0 ${y(0.68)} C${x(0.12)} ${y(0.63)} ${x(0.25)} ${y(0.72)} ${x(0.4)} ${y(0.67)}` +
    ` C${x(0.55)} ${y(0.62)} ${x(0.68)} ${y(0.71)} ${x(0.82)} ${y(0.66)}` +
    ` C${x(0.92)} ${y(0.62)} ${x(0.97)} ${y(0.70)} ${w} ${y(0.65)}` +
    ` L${w} ${y(0.82)} C${x(0.88)} ${y(0.86)} ${x(0.76)} ${y(0.78)} ${x(0.62)} ${y(0.83)}` +
    ` C${x(0.48)} ${y(0.88)} ${x(0.36)} ${y(0.80)} ${x(0.22)} ${y(0.85)}` +
    ` C${x(0.1)} ${y(0.90)} ${x(0.04)} ${y(0.82)} 0 ${y(0.86)} Z`;
  return (
    `<defs>` +
    `<filter id="mistBlur" x="-15%" y="-60%" width="130%" height="220%"><feGaussianBlur stdDeviation="14"/></filter>` +
    `<filter id="farBlur" x="-5%" y="-25%" width="110%" height="150%"><feGaussianBlur stdDeviation="7"/></filter>` +
    `</defs>` +
    `<g filter="url(#farBlur)"><polygon points="${far}" fill="${th.accent}" fill-opacity="0.13"/></g>` + // 远岫铺势（远山如烟，柔边＝不是剪纸）
    `<g filter="url(#mistBlur)"><path d="${mist1}" fill="${th.paper}" fill-opacity="0.72"/></g>` + // 云海：隔开远岫与中峰（柔边＝云缘模糊）
    `<polygon points="${left}" fill="${th.accent}" fill-opacity="0.34"/>` + // 石青左峰
    `<polygon points="${right}" fill="${th.accent}" fill-opacity="0.34"/>` + // 石青右峰
    `<g filter="url(#mistBlur)"><path d="${mist2}" fill="${th.paper}" fill-opacity="0.72"/></g>` + // 云脚：隔开中峰与近丘（柔边）
    `<polygon points="${foot}" fill="${th.accent}" fill-opacity="0.22"/>` + // 山脚缓丘
    `<path d="M0 ${y(0.58)}L${x(0.06)} ${y(0.5)}L${x(0.12)} ${y(0.57)}L${x(0.18)} ${y(0.44)}L${x(0.24)} ${y(0.54)}L${x(0.28)} ${y(0.64)}" fill="none" stroke="${th.accent2}" stroke-width="2.5" stroke-opacity="0.55"/>` +
    `<path d="M${x(0.72)} ${y(0.63)}L${x(0.77)} ${y(0.53)}L${x(0.83)} ${y(0.59)}L${x(0.88)} ${y(0.45)}L${x(0.94)} ${y(0.55)}L${w} ${y(0.48)}" fill="none" stroke="${th.accent2}" stroke-width="2.5" stroke-opacity="0.55"/>` +
    `<path d="M0 ${y(0.89)}L${x(0.12)} ${y(0.84)}L${x(0.25)} ${y(0.88)}L${x(0.38)} ${y(0.82)}L${x(0.5)} ${y(0.87)}L${x(0.62)} ${y(0.83)}L${x(0.75)} ${y(0.88)}L${x(0.88)} ${y(0.84)}L${w} ${y(0.87)}" fill="none" stroke="${th.accent2}" stroke-width="2" stroke-opacity="0.45"/>`
  );
}

/* 11 朱拓：拓包不匀（斑/痕/晕）＋碑刻残格＋碑额双线＋旧痕断角（themes.css 同语言，抖动全字词推导＝同稿同图） */
function rubBack(g: ShareGeo, th: ThemeDef): string {
  // 拓包不匀：十字纹只作残痕（拓包丝痕），主戏是抹痕/灯影晕/石花——匀铺网格是 04 宫格的语
  const W = g.W, H = g.H;
  return (
    `<defs>` +
    `<pattern id="rub" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">` +
    `<path d="M0 2H8" stroke="${th.ink}" stroke-opacity="0.02" stroke-width="1"/>` +
    `<path d="M2 0V8" stroke="${th.ink}" stroke-opacity="0.015" stroke-width="1"/></pattern>` +
    `<linearGradient id="rubSmudge" x1="0" y1="0" x2="1" y2="1">` + // 拓包抹痕（斜掠）
    `<stop offset="0.22" stop-color="${th.ink}" stop-opacity="0"/>` +
    `<stop offset="0.42" stop-color="${th.ink}" stop-opacity="0.04"/>` +
    `<stop offset="0.6" stop-color="${th.ink}" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="rubSmudgeB" x1="1" y1="0" x2="0" y2="1">` +
    `<stop offset="0.64" stop-color="${th.ink}" stop-opacity="0"/>` +
    `<stop offset="0.8" stop-color="${th.ink}" stop-opacity="0.028"/>` +
    `<stop offset="0.95" stop-color="${th.ink}" stop-opacity="0"/></linearGradient>` +
    `<radialGradient id="rubVig" cx="0.42" cy="0.24" r="0.75">` + // 灯影晕（四角沉暗）
    `<stop offset="0" stop-color="${th.ink}" stop-opacity="0.045"/>` +
    `<stop offset="0.46" stop-color="${th.ink}" stop-opacity="0"/>` +
    `<stop offset="1" stop-color="#000" stop-opacity="0.36"/></radialGradient>` +
    `</defs>` +
    `<rect width="${W}" height="${H}" fill="url(#rub)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#rubSmudge)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#rubSmudgeB)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#rubVig)"/>` +
    // 石花斑点：右上／左下聚角（拓纸斑）
    `<ellipse cx="${q(W * 0.92)}" cy="${q(H * 0.07)}" rx="3.2" ry="2.6" fill="${th.ink}" fill-opacity="0.15"/>` +
    `<ellipse cx="${q(W * 0.96)}" cy="${q(H * 0.12)}" rx="2.4" ry="2" fill="${th.ink}" fill-opacity="0.1"/>` +
    `<ellipse cx="${q(W * 0.88)}" cy="${q(H * 0.13)}" rx="2.8" ry="2.3" fill="${th.ink}" fill-opacity="0.09"/>` +
    `<ellipse cx="${q(W * 0.05)}" cy="${q(H * 0.9)}" rx="3" ry="2.5" fill="${th.ink}" fill-opacity="0.12"/>` +
    `<ellipse cx="${q(W * 0.1)}" cy="${q(H * 0.95)}" rx="2.3" ry="2" fill="${th.ink}" fill-opacity="0.09"/>` +
    `<ellipse cx="${q(W * 0.02)}" cy="${q(H * 0.96)}" rx="2.6" ry="2.2" fill="${th.ink}" fill-opacity="0.08"/>`
  );
}
const rubLine: LineRenderer = (line, cx, y, size, fill, _spacing, th) => {
  const chars = [...line];
  const cell = size * 1.42;
  const total = chars.length * cell;
  return chars.map((ch, i) => {
    const x = cx - total / 2 + i * cell;
    const bx = x + 4, by = y - size * 1.05, bw = cell - 8, bh = size * 1.35;
    const code = ch.codePointAt(0) ?? 0;
    // 碑刻残格：格线收淡＋刻痕浮雕（受光／背光两道 L 形刻线）＋断口散落（残碑界格不全）
    const hv = (code * 13 + i * 7) % 11;
    const gap =
      hv === 0
        ? `<rect x="${q(bx + bw * 0.22)}" y="${q(by - 1)}" width="${q(bw * 0.38)}" height="2" fill="${th.paper}"/>`
        : hv === 4
          ? `<rect x="${q(bx + bw * 0.3)}" y="${q(by + bh - 1)}" width="${q(bw * 0.34)}" height="2" fill="${th.paper}"/>`
          : hv === 7
            ? `<rect x="${q(bx + bw - 1)}" y="${q(by + bh * 0.28)}" width="2" fill="${th.paper}" height="${q(bh * 0.36)}"/>`
            : '';
    // 字重微起伏＝拓包不匀：字透明度 0.93–1，字词推导（确定性）
    const o = 0.93 + ((code * 7 + i * 31) % 8) / 100;
    return (
      `<rect x="${q(bx)}" y="${q(by)}" width="${q(bw)}" height="${q(bh)}" fill="none" stroke="${th.ink}" stroke-opacity="0.13"/>` +
      `<path d="M${q(bx + 1)} ${q(by + bh - 2)} V${q(by + 1)} H${q(bx + bw - 2)}" fill="none" stroke="${th.ink}" stroke-opacity="0.05"/>` +
      `<path d="M${q(bx + bw - 1)} ${q(by + 2)} V${q(by + bh - 1)} H${q(bx + 2)}" fill="none" stroke="#000" stroke-opacity="0.22"/>` +
      gap +
      `<text x="${q(x + cell / 2)}" y="${y}" text-anchor="middle" font-size="${size}" fill="${fill}" font-weight="600" fill-opacity="${q(o)}">${esc(ch)}</text>`
    );
  }).join('');
};
function rubMark(g: ShareGeo, th: ThemeDef): string {
  // 碑额双线：题下两道细线分额／文（CSS .meta-sub 同数：14%／9%，第二线低 5px）
  const sepY = g.lineTop - 118; // shareImage 通例 lineTop = sepY + 118
  const x1 = g.PAD, x2 = g.W - g.PAD;
  // 旧痕断角：右上／左下拓纸撕口（断缘带一线微光，同 CSS ::before/::after 撕口齿形×2）
  const yOff = g.H - 120;
  const teeth = [
    [240, 104], [220, 90], [200, 116], [176, 84], [154, 106], [128, 74], [104, 100],
    [80, 68], [58, 94], [34, 62], [14, 84], [0, 48], [10, 22],
  ];
  const tr = [[1080, 0], ...teeth.map(([x, y]) => [1080 - 240 + x, y]), [1080, 0]];
  const trRim = teeth.map(([x, y]) => [1080 - 240 + x, y]);
  const blTeeth = [
    [0, 52], [18, 68], [38, 42], [60, 64], [84, 38], [108, 60], [134, 34],
    [158, 54], [180, 32], [192, 46],
  ];
  const bl = [[0, yOff + 120], ...blTeeth.map(([x, y]) => [x, yOff + y]), [192, yOff + 120]];
  const blRim = blTeeth.map(([x, y]) => [x, yOff + y]);
  const pts = (a: number[][]) => a.map(([x, y]) => `${x},${y}`).join(' ');
  return (
    `<line x1="${x1}" y1="${sepY}" x2="${x2}" y2="${sepY}" stroke="${th.ink}" stroke-width="1" stroke-opacity="0.14"/>` +
    `<line x1="${x1}" y1="${sepY + 5}" x2="${x2}" y2="${sepY + 5}" stroke="${th.ink}" stroke-width="1" stroke-opacity="0.09"/>` +
    `<polygon points="${pts(tr)}" fill="${th.paper}" fill-opacity="0.97"/>` +
    `<polyline points="${pts(trRim)}" fill="none" stroke="${th.ink}" stroke-width="2.2" stroke-opacity="0.13"/>` +
    `<polygon points="${pts(bl)}" fill="${th.paper}" fill-opacity="0.97"/>` +
    `<polyline points="${pts(blRim)}" fill="none" stroke="${th.ink}" stroke-width="2.2" stroke-opacity="0.12"/>`
  );
}

/* 13 手札：横三折折光 + 「某某足下」挪抬头 + 灯下日期条（楷体） */
function foldBack(g: ShareGeo, th: ThemeDef): string {
  // 横三折：信纸折成三叠，折痕落三等分位——折光不是虚线（dashed 读作分隔线/删除线），
  // 柔渐变光带（暗折心＋纸白高光）可轻轻掠过字面＝旧札的物理真形
  const grad =
    `<defs><linearGradient id="crease" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${th.ink}" stop-opacity="0"/>` +
    `<stop offset="0.38" stop-color="${th.ink}" stop-opacity="0.06"/>` +
    `<stop offset="0.47" stop-color="${th.ink}" stop-opacity="0.06"/>` +
    `<stop offset="0.5" stop-color="${th.ink}" stop-opacity="0.15"/>` + // 折心发丝（紧停＝成线）
    `<stop offset="0.53" stop-color="${th.ink}" stop-opacity="0.06"/>` +
    `<stop offset="0.58" stop-color="#FFFFFF" stop-opacity="0.28"/>` +
    `<stop offset="0.74" stop-color="#FFFFFF" stop-opacity="0.28"/>` +
    `<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>` +
    `</linearGradient></defs>`;
  const band = (yc: number) =>
    `<rect x="0" y="${yc - 7}" width="${g.W}" height="14" fill="url(#crease)"/>`;
  return grad + band(Math.round(g.H / 3)) + band(Math.round((g.H * 2) / 3));
}
function letterMark(g: ShareGeo, th: ThemeDef): string {
  // 信札家具一处出：尺牍启辞抬头（挪抬两字，墨色开篇不是灰小字）+ 灯下日期条（左下缘）
  return (
    `<text x="${g.PAD + 52}" y="${g.lineTop - 54}" font-size="26" fill="${th.ink}" fill-opacity="0.88" letter-spacing="4">某某足下</text>` +
    `<text x="${g.PAD - 60}" y="${g.H - 96}" font-size="18" fill="${th.ink2}" fill-opacity="0.75" letter-spacing="4">五月廿五日 · 灯下</text>`
  );
}

/* 16 活字：排版盘——字块错落上盘（拆开与 04 字格：不拉满幅格盘，那是宫格的形）：
   盘帮圈线托住铅块阵，散铅歪角随手归盘，备字倒在盘角 */
function trayBack(g: ShareGeo, th: ThemeDef): string {
  const top = g.lineTop - 71; // 块顶（−size*1.02≈−47）再留 24 盘膛
  const bot = g.lineTop + Math.max(0, g.n - 1) * g.lineStep + 36;
  const x0 = 210, x1 = g.W - 210, w = x1 - x0;
  let out =
    `<g id="tray">` +
    `<rect x="${x0}" y="${top}" width="${w}" height="${bot - top}" fill="${th.ink}" fill-opacity="0.03"/>` + // 盘膛
    `<rect x="${x0}" y="${top}" width="${w}" height="4" fill="${th.ink}" fill-opacity="0.28"/>` + // 盘帮上沿
    `<rect x="${x0}" y="${bot - 4}" width="${w}" height="4" fill="${th.ink}" fill-opacity="0.28"/>` + // 盘帮下沿
    `<rect x="${x0}" y="${top}" width="4" height="${bot - top}" fill="${th.ink}" fill-opacity="0.28"/>` + // 左帮
    `<rect x="${x1 - 4}" y="${top}" width="4" height="${bot - top}" fill="${th.ink}" fill-opacity="0.28"/>`; // 右帮
  // 盘格：行带分格随字钉（格中藏字——字钉入格，案2）；cell 与 blockLine 同参（16 线径默认档 46）
  const cell = 46 * 1.28;
  for (let r = 0; r < g.n; r++) {
    const ry = g.lineTop + r * g.lineStep;
    const len = [...(g.lines?.[r] ?? '')].length; // 行即字钉（与 blockLine 同拍）
    const span = len * cell;
    const rx = g.cx - span / 2;
    out += `<line x1="${q(rx)}" y1="${q(ry - 48)}" x2="${q(rx + span)}" y2="${q(ry - 48)}" stroke="${th.ink}" stroke-opacity="0.08" stroke-width="1"/>`;
    out += `<line x1="${q(rx)}" y1="${q(ry + 12)}" x2="${q(rx + span)}" y2="${q(ry + 12)}" stroke="${th.ink}" stroke-opacity="0.08" stroke-width="1"/>`;
    for (let k = 1; k < len; k++) {
      const gx = rx + k * cell;
      out += `<line x1="${q(gx)}" y1="${q(ry - 48)}" x2="${q(gx)}" y2="${q(ry + 12)}" stroke="${th.ink}" stroke-opacity="0.08" stroke-width="1"/>`;
    }
  }
  out +=
    // 备字：两块空铅倒在盘角（散铅不入行）
    `<g transform="translate(${x1 - 78} ${bot - 54}) rotate(9)"><rect width="34" height="40" fill="${th.ink}" fill-opacity="0.12" stroke="${th.ink}" stroke-opacity="0.2"/><rect x="4" y="4" width="26" height="32" fill="none" stroke="${th.ink}" stroke-opacity="0.12"/></g>` +
    `<g transform="translate(${x1 - 122} ${bot - 46}) rotate(-7)"><rect width="30" height="36" fill="${th.ink}" fill-opacity="0.1" stroke="${th.ink}" stroke-opacity="0.18"/></g>` +
    `</g>`;
  return out;
}
const blockLine: LineRenderer = (line, cx, y, size, fill, _spacing, th) => {
  const chars = [...line];
  const cell = size * 1.28;
  const total = chars.length * cell; // 行即字钉（空铅铺满已撤：用户判「不合理」）
  return chars.map((ch, i) => {
    const x = cx - total / 2 + i * cell;
    return (
      `<rect x="${q(x + 2)}" y="${q(y - size * 1.02 + 3)}" width="${q(cell - 4)}" height="${q(size * 1.28)}" fill="${th.ink}" fill-opacity="0.34"/>` +
      `<rect x="${q(x + 1)}" y="${q(y - size * 1.02)}" width="${q(cell - 4)}" height="${q(size * 1.28)}" fill="${th.ink}" fill-opacity="0.14" stroke="${th.ink}" stroke-opacity="0.3"/>` +
      `<text x="${q(x + cell / 2 - 1)}" y="${y - 3}" text-anchor="middle" font-size="${size}" fill="${fill}">${esc(ch)}</text>`
    );
  }).join('');
};

/* 17 曲牌：工尺谱眉批 + 韵脚音符 + 双小节线 */

/* 19 今声：钴蓝书脊 + 校红行号 + 校样朱笔贴行 + 「■ 今声」款（不用朱印） */
function spineBack(g: ShareGeo, th: ThemeDef): string {
  return `<rect x="0" y="0" width="10" height="${g.H}" fill="${th.accent}"/>`;
}
function colophonMark(g: ShareGeo, th: ThemeDef): string {
  let out = '';
  for (let i = 0; i < g.n; i++) {
    const end = g.cx + (g.lineWidths[i] ?? 0) / 2 + 18; // 贴句尾，不浮空（同 17 贴行成谱）
    out += `<text x="${q(end)}" y="${g.lineTop + i * g.lineStep}" text-anchor="middle" font-size="18" fill="${th.accent2}">${proofMarkOf(i)}</text>`;
  }
  return out + `<text x="${g.sealAt.x + 64}" y="${g.sealAt.y + 42}" text-anchor="end" font-size="18" fill="${th.accent}" letter-spacing="4">■ 今声</text>`;
}

/* 20 云笺：Notes 白页卡（发丝描边 + 柔影） */
function cardBack(g: ShareGeo, th: ThemeDef): string {
  return (
    `<defs><filter id="soft" x="-20%" y="-20%" width="140%" height="140%">` +
    `<feDropShadow dx="0" dy="8" stdDeviation="12" flood-opacity="0.08"/></filter></defs>` +
    `<rect x="40" y="40" width="${g.W - 80}" height="${g.H - 80}" rx="12" fill="${th.paper2}" stroke="${th.line}" stroke-width="1" filter="url(#soft)"/>`
  );
}

/* 21 玄璃：极光底 + 磨砂玻璃卡（夜空成景：四团釉光＋两级星，形一处定 lib/forms/aurora.ts，
   对账钉锁两面同天）——星先画釉光再罩（DOM 背景栈同序），磨砂卡压星野 */
function auroraBack(g: ShareGeo, th: ThemeDef, cardFill: string, cardOp: string): string {
  const w = g.W, h = g.H;
  let defs = `<defs>`;
  AURORA_GLOWS.forEach((gl, i) => {
    defs +=
      `<radialGradient id="g${i}"><stop offset="0" stop-color="rgb(${gl.rgb})" stop-opacity="${gl.op}"/>` +
      `<stop offset="1" stop-color="rgb(${gl.rgb})" stop-opacity="0"/></radialGradient>`;
  });
  defs +=
    `<linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${th.accent}" stop-opacity="0.3"/>` +
    `<stop offset="0.5" stop-color="${th.accent2}" stop-opacity="0.34"/><stop offset="1" stop-color="${th.accent}" stop-opacity="0.2"/></linearGradient></defs>`;
  let out = defs;
  for (const s of AURORA_STARS) {
    out += `<circle cx="${q(w * s.x)}" cy="${q(h * s.y)}" r="${s.r}" fill="${th.ink}" fill-opacity="${s.op}"/>`;
  }
  AURORA_GLOWS.forEach((gl, i) => {
    out +=
      `<ellipse cx="${q((w * gl.xPct) / 100)}" cy="${q((h * gl.yPct) / 100)}" rx="${q(w * gl.rx)}" ry="${q(h * gl.ry)}" fill="url(#g${i})"/>`;
  });
  out += `<rect x="48" y="48" width="${w - 96}" height="${h - 96}" rx="24" fill="${cardFill}" fill-opacity="${cardOp}" stroke="url(#ring)" stroke-width="1"/>`;
  return out;
}

/* 22 霜璃：晨光渐层＋霜花角（结霜的晨窗）——20 是素白页、21 是夜极光，22 是晨光里结霜的玻璃。
   「白玻璃为席，晨光渐进为檐」：晨光自右上斜入（暖→冷渐层）、霜花只咬角（霜从边缘结起），中腹留给诗 */
function frostBack(g: ShareGeo, th: ThemeDef): string {
  const w = g.W, h = g.H;
  // 一枝霜蕨＝真蕨三骨（主茎收梢/羽枝互生递减/梢端细齿）＋晶体三层画法（蓝影错位/白芯实体/细蓝脉），
  // 形一处定 lib/forms/frost.ts（DOM data-URI 同吃，对账钉锁两面同形）；落角由 <use> 变换定
  let out =
    `<defs><linearGradient id="dawn" x1="1" y1="0" x2="0" y2="1">` + // 晨光渐层：右上暖橙→中段透亮→左下冷蓝
    `<stop offset="0" stop-color="#FFC496" stop-opacity="0.42"/>` +
    `<stop offset="0.3" stop-color="#FFE7D2" stop-opacity="0.16"/>` +
    `<stop offset="0.52" stop-color="#FFFFFF" stop-opacity="0"/>` +
    `<stop offset="1" stop-color="#8FB4E6" stop-opacity="0.3"/></linearGradient>` +
    `<linearGradient id="frost-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${th.accent}" stop-opacity="0.3"/>` +
    `<stop offset="0.5" stop-color="${th.accent2}" stop-opacity="0.34"/><stop offset="1" stop-color="${th.accent}" stop-opacity="0.2"/></linearGradient>` +
    frostDef(th.accent) + `</defs>` +
    `<rect width="${w}" height="${h}" fill="url(#dawn)"/>` +
    `<rect x="48" y="48" width="${w - 96}" height="${h - 96}" rx="24" fill="#ffffff" fill-opacity="0.6" stroke="url(#frost-ring)" stroke-width="1"/>`;
  // 霜花咬玻璃卡角：左下大、左上中、右上小（不对称＝生长不是贴花）；
  // 右下角整块让给落款印——印不压霜枝，霜枝不穿印（同色相叠＝脏）
  out += `<use href="#frost" transform="translate(70 ${q(h - 80)}) rotate(-84) scale(${q(w * 0.0018)})"/>`;
  out += `<use href="#frost" transform="translate(66 66) scale(${q(w * 0.0013)})"/>`;
  out += `<use href="#frost" transform="translate(${q(w - 66)} 66) rotate(90) scale(${q(w * 0.001)})"/>`;
  return out;
}

/* 14 书法字影（杜甫集式）：下半纸面吃掉朱场＋题首字大字影当图——字影衬底，诗行压顶 */
function shuBack(g: ShareGeo, th: ThemeDef): string {
  const topH = Math.round(g.H * 0.36);
  const ch = (g.title ?? '').trim()[0]; // 题首字随题走（空题不出影）
  return (
    `<rect x="0" y="${topH}" width="${g.W}" height="${q(g.H - topH)}" fill="${th.paper}"/>` +
    (ch
      ? `<text x="${q(g.W * 0.56)}" y="${q(g.H * 0.96)}" text-anchor="middle" font-family="${SERIF}" font-size="${q(g.H * 0.52)}" fill="${th.ink}" fill-opacity="0.07">${esc(ch)}</text>`
      : '')
  );
}

/* 14 行墨字：行落纸面用墨字（纸字只归题/信息压朱场），字影衬底不压行 */
const inkLine: LineRenderer = (line, x, y, size, _fill, spacing, th) =>
  `<text x="${x}" y="${y}" text-anchor="start" font-size="${size}" fill="${th.ink}" letter-spacing="${spacing}">${esc(line)}</text>`;

/* 04 朱丝栏（案A 竖排钞本真形）：朱红竖界行一根一栏（栏线淡于字、匀停，无横格） */
function zhuBack(g: ShareGeo, th: ThemeDef): string {
  const xs = g.colXs ?? [];
  if (!xs.length) return '';
  const top = g.lineTop - 26;
  const bot = g.H - g.lineTop + 26;
  let out = '';
  for (const x of xs) {
    const lx = q(x - g.lineStep / 2);
    out += `<line x1="${lx}" y1="${top}" x2="${lx}" y2="${bot}" stroke="${th.accent}" stroke-opacity="0.32" stroke-width="1"/>`;
  }
  return out;
}

/* 26 团扇（横排）：正圆绢面＋扇骨辐线十二根＋轴心＋扇柄（团扇真形：圆面辐骨） */
function shanBack(g: ShareGeo, th: ThemeDef): string {
  const cx = g.W / 2, cy = g.H * 0.46, r = Math.min(g.W, g.H) * 0.42;
  let out = `<circle cx="${cx}" cy="${q(cy)}" r="${q(r)}" fill="${th.paper2}" fill-opacity="0.62" stroke="${th.accent2}" stroke-opacity="0.55" stroke-width="2"/>`;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    out += `<line x1="${q(cx + Math.cos(a) * r * 0.12)}" y1="${q(cy + Math.sin(a) * r * 0.12)}" x2="${q(cx + Math.cos(a) * r * 0.97)}" y2="${q(cy + Math.sin(a) * r * 0.97)}" stroke="${th.accent2}" stroke-opacity="0.2" stroke-width="1.5"/>`; // 扇骨
  }
  out += `<circle cx="${cx}" cy="${q(cy)}" r="${q(r * 0.1)}" fill="${th.accent2}" fill-opacity="0.35"/>`; // 轴心
  out += `<rect x="${q(cx - 7)}" y="${q(cy + r - 4)}" width="14" height="${q(Math.max(30, g.H - cy - r + 26))}" rx="6" fill="${th.accent2}" fill-opacity="0.6"/>`; // 扇柄
  return out;
}

/* 27 题壁（横排）：粉壁剥蚀渍＋壁缝横线（题壁真形：字挾风霜写在墙上） */
function biBack(g: ShareGeo, th: ThemeDef): string {
  let out = '';
  for (let k = 0; k < 7; k++) {
    out += `<ellipse cx="${q(((k * 271) % (g.W - 200)) + 100)}" cy="${q(((k * 419) % (g.H - 200)) + 100)}" rx="${q(60 + (k % 3) * 30)}" ry="${q(40 + (k % 2) * 26)}" fill="${th.ink}" fill-opacity="0.035"/>`; // 剥蚀渍
  }
  out += `<rect x="0" y="${q(g.H * 0.66)}" width="${g.W}" height="3" fill="${th.ink2}" fill-opacity="0.18"/>`; // 壁缝
  return out;
}

/* 28 折扇（横排）：弧带扇面＋扇骨七根自枢出（摺扇真形：长弧九格） */
function zheBack(g: ShareGeo, th: ThemeDef): string {
  const cx = g.W / 2, hy = g.H + 210, r0 = 250, r1 = 560;
  const pt = (a: number, r: number) => `${q(cx + Math.sin(a) * r)} ${q(hy - Math.cos(a) * r)}`;
  let out = `<path d="M ${pt(-0.72, r1)} A ${r1} ${r1} 0 0 1 ${pt(0.72, r1)} L ${pt(0.72, r0)} A ${r0} ${r0} 0 0 0 ${pt(-0.72, r0)} Z" fill="${th.paper2}" fill-opacity="0.55" stroke="${th.accent2}" stroke-opacity="0.5" stroke-width="2"/>`;
  for (let k = -3; k <= 3; k++) {
    const a = k * 0.2;
    out += `<line x1="${q(cx + Math.sin(a) * r0)}" y1="${q(hy - Math.cos(a) * r0)}" x2="${q(cx + Math.sin(a) * r1)}" y2="${q(hy - Math.cos(a) * r1)}" stroke="${th.accent2}" stroke-opacity="0.22" stroke-width="1.5"/>`;
  }
  return out;
}

/* 29 回文锦（横排）：经纬织格＋四角回纹＋锦边（回文真形：织锦回环） */
function jinBack(g: ShareGeo, th: ThemeDef): string {
  let out = '';
  for (let x = 30; x < g.W; x += 46) out += `<line x1="${q(x)}" y1="20" x2="${q(x)}" y2="${q(g.H - 20)}" stroke="${th.ink2}" stroke-opacity="0.07" stroke-width="1"/>`; // 经
  for (let y = 30; y < g.H; y += 46) out += `<line x1="20" y1="${q(y)}" x2="${q(g.W - 20)}" y2="${q(y)}" stroke="${th.ink2}" stroke-opacity="0.07" stroke-width="1"/>`; // 纬
  const hui = (x: number, y: number) => {
    let s = '';
    for (let k = 0; k < 3; k++) {
      const o = k * 7;
      s += `<path d="M ${q(x + o)} ${q(y + o)} h ${q(28 - 2 * o)} v ${q(28 - 2 * o)} h ${q(-(18 - 2 * o))} v ${q(-(12 - 2 * o))}" fill="none" stroke="${th.accent2}" stroke-opacity="0.7" stroke-width="2.5"/>`;
    }
    return s;
  };
  out += hui(38, 38) + hui(g.W - 66, 38) + hui(38, g.H - 66) + hui(g.W - 66, g.H - 66); // 回纹四角
  out += `<rect x="20" y="20" width="${q(g.W - 40)}" height="${q(g.H - 40)}" fill="none" stroke="${th.accent}" stroke-opacity="0.45" stroke-width="2"/>`;
  return out;
}

/* 30 瓷铭（横排）：开光椭圆＋青花双边＋四角缠枝（瓷铭真形：青花白釉开光题诗） */
function ciBack(g: ShareGeo, th: ThemeDef): string {
  const cx = g.W / 2, cy = g.H / 2;
  let out = `<ellipse cx="${cx}" cy="${q(cy)}" rx="${q(g.W * 0.42)}" ry="${q(g.H * 0.38)}" fill="${th.paper2}" fill-opacity="0.5" stroke="${th.accent}" stroke-opacity="0.5" stroke-width="2"/>`; // 开光
  out += `<rect x="18" y="18" width="${q(g.W - 36)}" height="${q(g.H - 36)}" fill="none" stroke="${th.accent}" stroke-opacity="0.55" stroke-width="2"/>`;
  out += `<rect x="28" y="28" width="${q(g.W - 56)}" height="${q(g.H - 56)}" fill="none" stroke="${th.accent}" stroke-opacity="0.3" stroke-width="1"/>`; // 青花双边
  const vine = (x: number, y: number, sx: number, sy: number) =>
    `<path d="M ${q(x)} ${q(y)} q ${q(sx * 30)} ${q(-sy * 26)} ${q(sx * 62)} ${q(-sy * 6)} q ${q(sx * 30)} ${q(sy * 18)} ${q(sx * 8)} ${q(sy * 42)}" fill="none" stroke="${th.accent}" stroke-opacity="0.5" stroke-width="2"/>`;
  out += vine(46, 66, 1, 1) + vine(g.W - 46, 66, -1, 1) + vine(46, g.H - 66, 1, -1) + vine(g.W - 46, g.H - 66, -1, -1); // 缠枝四角
  return out;
}

/* 31 签诗（横排）：签条居中＋签头朱带等第＋朱丝栏两道（诗诗籤真形：籤中藏命判在朱书） */
function qianBack(g: ShareGeo, th: ThemeDef): string {
  const sw = 320, sx = g.W / 2 - sw / 2, sy = 36, sh = g.H - 72;
  let out = `<rect x="${q(sx)}" y="${sy}" width="${sw}" height="${q(sh)}" fill="${th.paper2}" stroke="${th.ink2}" stroke-opacity="0.35" stroke-width="1.5"/>`; // 签条
  out += `<rect x="${q(sx)}" y="${sy}" width="${sw}" height="48" fill="${th.accent}" fill-opacity="0.8"/>`; // 签头朱带
  out += `<text x="${g.W / 2}" y="${q(sy + 33)}" text-anchor="middle" font-size="24" fill="${th.paper}" letter-spacing="4">上上签</text>`;
  out += `<line x1="${q(sx + 44)}" y1="${q(sy + 68)}" x2="${q(sx + 44)}" y2="${q(sy + sh - 26)}" stroke="${th.accent}" stroke-opacity="0.4"/>`; // 朱丝栏
  out += `<line x1="${q(sx + sw - 44)}" y1="${q(sy + 68)}" x2="${q(sx + sw - 44)}" y2="${q(sy + sh - 26)}" stroke="${th.accent}" stroke-opacity="0.4"/>`;
  return out;
}

/* 32 液态玻璃（横排）：液面流光铺底＋玻璃笺浮其上——frost 白面＋rim 双描边高光＋顶光带
   （SVG 无 backdrop，折射以流带错位＋rim 光代——DOM GlassCard 真折射，两面同语言不同像素） */
function glassBack(g: ShareGeo, th: ThemeDef): string {
  // 液面＝高饱和流体壁纸（DOM .liquid-back 同语言）：深靛底＋青/紫/蓝流团——素底显不出折射
  let out = `<defs><linearGradient id="lgA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16265E"/><stop offset="0.5" stop-color="#1E3F8F"/><stop offset="1" stop-color="#233A8E"/></linearGradient></defs>`;
  out += `<rect width="${g.W}" height="${g.H}" fill="url(#lgA)"/>`;
  out += `<ellipse cx="${q(g.W * 0.16)}" cy="${q(g.H * 0.22)}" rx="${q(g.W * 0.36)}" ry="${q(g.H * 0.34)}" fill="#2ED3E0" fill-opacity="0.55"/>`;
  out += `<ellipse cx="${q(g.W * 0.86)}" cy="${q(g.H * 0.28)}" rx="${q(g.W * 0.32)}" ry="${q(g.H * 0.3)}" fill="#8A6BF0" fill-opacity="0.5"/>`;
  out += `<ellipse cx="${q(g.W * 0.7)}" cy="${q(g.H * 0.92)}" rx="${q(g.W * 0.42)}" ry="${q(g.H * 0.34)}" fill="#2B7FE0" fill-opacity="0.55"/>`;
  out += `<ellipse cx="${q(g.W * 0.24)}" cy="${q(g.H * 0.88)}" rx="${q(g.W * 0.3)}" ry="${q(g.H * 0.26)}" fill="#14C8C8" fill-opacity="0.5"/>`;
  // 玻璃笺：低 tint 清玻璃＋透镜 rim——白外光＋青/紫错位细线（色散彩虹边）＋顶光带
  const rx = 70, ry = 56;
  out += `<rect x="${rx}" y="${ry}" width="${q(g.W - 2 * rx)}" height="${q(g.H - 2 * ry)}" rx="28" fill="#FFFFFF" fill-opacity="0.55"/>`;
  out += `<rect x="${rx}" y="${ry}" width="${q(g.W - 2 * rx)}" height="${q(g.H - 2 * ry)}" rx="28" fill="none" stroke="#FFFFFF" stroke-opacity="0.95" stroke-width="2.4"/>`; // rim 外光
  out += `<rect x="${rx - 1.5}" y="${ry - 1.5}" width="${q(g.W - 2 * rx + 3)}" height="${q(g.H - 2 * ry + 3)}" rx="29" fill="none" stroke="#2ED3E0" stroke-opacity="0.5" stroke-width="1"/>`; // 色散青
  out += `<rect x="${rx + 1.5}" y="${ry + 1.5}" width="${q(g.W - 2 * rx - 3)}" height="${q(g.H - 2 * ry - 3)}" rx="27" fill="none" stroke="#8A6BF0" stroke-opacity="0.45" stroke-width="1"/>`; // 色散紫
  out += `<path d="M ${rx + 26} ${ry + 3} H ${q(g.W * 0.52)}" stroke="#FFFFFF" stroke-opacity="0.8" stroke-width="3.5" stroke-linecap="round"/>`; // 顶光带
  return out;
}

const DECOR: Record<string, Decor> = {
  '01': { back: silkBack, marks: suMark },
  // 04 竖排朱丝栏钞本形（定稿）：朱红竖界行＋红框双线（frame box＋boxInnerMark）＋题入首栏同格＋字满栏
  '04': { back: zhuBack, marks: boxInnerMark, noLabelCol: true, vLine: 46, vGap: 72, lineSpacing: 3, vTop: 110, vHeight: 660, padRight: 132 },
  // '05' 册页真叶走专属 ceye()（shareImage）：版框界行/款印/签条全在渲染器里，DECOR 不掺
  '06': {
    back: kebenBack, marks: (g, th) => kebenMark(g, th) + kbDots(g, th) + kbGrain(g, th), lineSize: 50, lineSpacing: 6,
    padRight: 20, noLabelCol: true, noSeal: true, // 版心随开走（小字+印+页次都在栏里）；右缘留白收紧（120＝左缘死区偏坠）
    vHeight: 900, vTop: 130, vLine: 84, inkBleed: 0.7, // 满版收形：版框收随内容＋句列字径顶格收放；刀口微晕（字口不生）
  },
  '07': { back: snowBack },
  '08': { back: inkBack, lineSize: 50, lineSpacing: 16 },
  '09': { back: rulerBack, marks: nowMark, num: numMono, titleFont: SANS },
  '10': { back: mountainBack },
  '11': { back: rubBack, lineRender: rubLine, marks: rubMark, emFactor: 1.42 },
  '13': { back: foldBack, marks: letterMark, titleFont: KAI, poemFont: KAI },
  '14': {
    // 书法字影（杜甫集式）：上朱场巨题、下纸面墨字行文＋题首字影当图——字即图
    titleSize: 150, titleSpacing: 6, titleWeight: 700, // 巨题压朱场
    lineSize: 84, lineSpacing: 4, lineStep: 170, // 行字落纸面（细档）
    flushLeft: true, stagger: [0], // 齐左一顺（贴 130 轴）
    fieldInvert: true, labelTiny: true, sealInvert: false, // 题/信息纸字压朱场＋朱文印收纸面
    back: shuBack,
    lineRender: inkLine,
  }, // 书法字影：两档制（巨题/字影 ≥84、行字 84、极小 ≤30），家具/线件全撤
  '15': { titleFont: KAI, poemFont: KAI, noSeal: true }, // 诗塘题诗（真挂轴『诗塘』）：楷书题跋手记（KAI）；挂裱堆栈归 huajuan 自画（题诗住画上方自己的纸带，画心零压字）；款印收块尾（块自画，随字径见方）
  '16': { back: trayBack, lineRender: blockLine, emFactor: 1.28, lineStep: 76 }, // 格带贴排（行距收紧）
  // 案2 竖排双谱：大字曲词列＋工尺小字双行贴列（yueBack）＋板眼点圈；题入首列
  '17': { back: yueBack, noLabelCol: true, vLine: 58, vGap: 240, lineSpacing: 5, vTop: 130, vHeight: 700 },
  '19': {
    back: spineBack, marks: colophonMark, noSeal: true, num: numRed,
    titleFont: SANS, lineSize: 44, lineSpacing: 4, lineStep: 104,
  },
  '20': { back: cardBack, titleFont: APPLE, poemFont: APPLE },
  '21': {
    back: (g, th) => auroraBack(g, th, '#120c16', '0.45'),
    titleFont: APPLE, poemFont: APPLE,
  },
  '22': {
    back: frostBack, // 晨光渐层＋霜花角（与 20 白页卡、21 夜极光拆脸）
    titleFont: APPLE, poemFont: APPLE,
  },
  '26': { back: shanBack, lineStep: 84, lineSpacing: 8, titleSize: 58 },
  // 新题五案 demo：27 题壁（大字剥蚀）/28 折扇（弧带扇骨）/29 回文锦（织格回纹）/30 瓷铭（开光缠枝）/31 签诗（签条朱带）
  '27': { back: biBack, lineSize: 88, lineSpacing: 10, lineStep: 128, titleSize: 104 },
  '28': { back: zheBack, lineSize: 40, lineSpacing: 6, lineStep: 76, titleSize: 52 },
  '29': { back: jinBack, lineSize: 44, lineSpacing: 6, lineStep: 84, titleSize: 56, titleFont: KAI, poemFont: KAI },
  '30': { back: ciBack, lineSize: 46, lineSpacing: 6, lineStep: 88, titleSize: 58 },
  '31': { back: qianBack, lineSize: 38, lineSpacing: 4, lineStep: 66, titleSize: 46 },
  '32': { back: glassBack }, // 液态玻璃：液面流光＋玻璃笺（默认行档）
};

/** 拼出完整风格：基础画法 + 主题性格（未列出的主题＝素面衬线） */
export function styleOf(th: ThemeDef): ShareStyle {
  const d = DECOR[th.id] ?? {};
  return {
    titleFont: d.titleFont ?? SERIF,
    poemFont: d.poemFont ?? SERIF,
    titleSize: d.titleSize ?? 72,
    titleSpacing: d.titleSpacing ?? 8,
    lineSize: d.lineSize ?? 46,
    lineSpacing: d.lineSpacing ?? 10,
    lineStep: d.lineStep ?? 96,
    emFactor: d.emFactor ?? 1,
    lineRender: d.lineRender ?? plainLine,
    num: d.num,
    back: d.back ?? (() => ''),
    front: (g, t) =>
      (d.marks ? d.marks(g, t) : '') + (d.noSeal ? '' : sealAt(g.sealAt, t, d.sealChar ?? '斟韵', d.sealInvert)),
    padRight: d.padRight ?? 0,
    noLabelCol: d.noLabelCol ?? false,
    labelTiny: d.labelTiny ?? false,
    flushLeft: d.flushLeft ?? false,
    stagger: d.stagger,
    fieldInvert: d.fieldInvert ?? false,
    titleWeight: d.titleWeight,
    vHeight: d.vHeight,
    vTop: d.vTop,
    vLine: d.vLine,
    vGap: d.vGap,
    inkBleed: d.inkBleed,
  };
}
