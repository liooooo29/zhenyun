// lib/ink/mohai.ts — 08「墨海」构图：把 brush() 笔触摆进画框
// 一处决定：08 的「笔」画什么、摆哪里＝这里；墨场密度晕染仍走 themes.css 渐变（晕染是渐变的正当工具）。
// 布局合同：底部墨海带（frame padding 底 96px 专用区）＋右上墨月＋卫星溅点；
// 一切坐标随框实测缩放、内缩安全边距，笔触永不越框（有测试钉死）。
import { brushStroke, catmullRom, mulberry32, type BrushStroke, type Pt } from './brush';
import { EMPTY_MOTIFS, topMotifs, type Motifs } from './motifs';

export type InkStroke = {
  d: string;
  fill?: string;          // 笔芯（填充）
  stroke?: string;        // 笔毛（描边）
  strokeWidth?: number;
  opacity: number;
  blur?: number;          // 湿渲染：高斯晕半径（InkSeaLayer 配 SVG filter）
  tex?: number;           // 干笔断口强度（滤镜位移 px）；湿晕（blur）不带，blur 异或 tex
};

const clamp = (lo: number, v: number, hi: number) => Math.max(lo, Math.min(v, hi));

// 题名哈希（FNV-1a）：流式中题名不变，笔形稳定不闪
export function seedFromText(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function toStrokes(bs: BrushStroke, tex = 5): InkStroke[] {
  // 笔毛比笔芯淡一档：断口和实段的反差小，丝丝露纸而不是条码砖块
  // tex＝断口强度分档：5 大扫 / 3.5 结构枯笔 / 2.5 细笔（滤镜断口只啃该啃的）
  return [
    { d: bs.ribbon, fill: 'var(--ink)', opacity: Math.round(bs.tone * 0.72 * 100) / 100, tex },
    { d: bs.bristles, stroke: 'var(--ink)', strokeWidth: bs.bristleWidth, opacity: Math.round(bs.tone * 0.62 * 100) / 100, tex },
  ];
}

// 湿笔：只要笔芯带晕（笔毛是枯笔的事）
const toWet = (bs: BrushStroke, blur: number): InkStroke =>
  ({ d: bs.ribbon, fill: 'var(--ink)', opacity: Math.round(bs.tone * 0.72 * 100) / 100, blur });

export const blobD = (pts: Pt[]) =>
  `M${pts.map(([x, y]) => `${Math.round(x * 100) / 100},${Math.round(y * 100) / 100}`).join('L')}Z`;

// 开放折线（不闭合）：木纹/谱线/刻痕走这里
export const openD = (pts: Pt[]) =>
  `M${pts.map(([x, y]) => `${Math.round(x * 100) / 100},${Math.round(y * 100) / 100}`).join('L')}`;

// 湿渲染团：不规则软边墨块（闭合光滑多边形，渲染时配 blur 即成晕染）
export function washBlob(cx: number, cy: number, rx: number, ry: number, seed: number): Pt[] {
  const s = mulberry32(seed);
  const ring: Pt[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const rr = 0.74 + s() * 0.4;
    ring.push([cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr]);
  }
  ring.push(ring[0]); // 闭合
  return catmullRom(ring, 6);
}

// 08 构图：远山垫底＋海线主扫＋回扫（墨海带）＋墨月（题区右上）＋溅点＋细节层
// 画随诗走：motifs 调制各族（前 3 族之外归零），一族一手势，剪影一眼分得出两首诗。
// 造型词汇对照宋画重建（2026-11-12，/tmp/inkref）：远山＝没骨软波（夏圭《风雨行舟》远山）、
// 近石＝马远大石＋斧劈皴短斫（《风雨归舟》《竹涧焚香》）、竹＝带节细竿＋个字叶簇、
// 舟＝上翘船身＋篷弧＋篙三笔、月＝留白月光＋断口月边（《洞庭秋月》不画月画光）、
// 雨＝疏长细线约 12° 斜通天落。零权重＝素构图（远山隐、月淡、海平）。
// 三远补全（2026-11-16）：近石先勾后皴＋阴面染（石有骨有面）、远山三层递淡、
// 中景小洲点苔以点代远树——三远留白：雾不画雾，层与层之间的空就是雾。
// assetForms：素材件（lib/ink/assets.ts）接管的形（近石/舟）不再程序化画——
// 溅点/水纹/湿潮等衔接照旧；未接管组逐字节不动（测试钉死）。
export function mohaiStrokes(W: number, H: number, seed: number, motifs?: Motifs, opts?: { assetForms?: boolean }): InkStroke[] {
  const M = topMotifs(motifs ?? EMPTY_MOTIFS);
  const s = mulberry32(seed);
  const jit = (amp: number) => (s() - 0.5) * amp;
  const out: InkStroke[] = [];

  // ── 远山 ×2：没骨软波剪影坐进雾里（基脚埋进浓雾底边才不显线），最底一层 ──
  // 自带 PRNG，不动 s() 序列——加细节不改既有笔形（同种子换版本只有增量）
  // ridgeCrest 只算脊线点（供脊上米点定位），ridgeD = 脊线＋底边闭合成山影——同数学，输出不变
  const ridgeCrest = (yBase: number, amp: number, ph: number, sd: number): Pt[] => {
    const sr = mulberry32(seed ^ sd);
    const pts: Pt[] = [];
    for (let i = 0; i <= 28; i++) {
      const k = i / 28;
      // 两道不同周期的缓波叠加＝没骨远山（不是尖峰）
      const roll = 0.5 + 0.5 * Math.sin(k * Math.PI * 1.7 + ph + sr() * 0.15);
      const roll2 = 0.5 + 0.5 * Math.sin(k * Math.PI * 3.3 + ph * 1.6 + sr() * 0.15);
      pts.push([k * W, yBase - amp * (0.35 * roll + 0.65 * roll2 * roll)]);
    }
    return pts;
  };
  const ridgeD = (yBase: number, amp: number, ph: number, sd: number) =>
    blobD([...ridgeCrest(yBase, amp, ph, sd), [W, yBase + 6], [0, yBase + 6]]);
  // 山：素＝一痕远山没入雾里，满＝层峦起伏压海（amp ×0.18..×1，影深一档）
  // 三层递淡（远→近）：blur 12/10/8、影 0.05/0.07/0.1 ——远山推远靠淡，不靠小
  // assetForms：山与雾随窗（窗内远山是画家摆好的）——程序化远山＝窗前又立一重山
  if (!opts?.assetForms) {
    out.push({ d: ridgeD(H - 126, Math.min(120, H * 0.34) * (0.18 + 0.82 * M.shan), 4.1, 0x77a1c3d5), fill: 'var(--ink)', opacity: 0.05 * (0.55 + 1.5 * M.shan), blur: 12 });
    out.push({ d: ridgeD(H - 74, Math.min(150, H * 0.42) * (0.18 + 0.82 * M.shan), 0.6, 0x3a67b21d), fill: 'var(--ink)', opacity: 0.07 * (0.55 + 1.5 * M.shan), blur: 10 });
    out.push({ d: ridgeD(H - 62, Math.min(110, H * 0.3) * (0.18 + 0.82 * M.shan), 2.4, 0x55e2c80f), fill: 'var(--ink)', opacity: 0.1 * (0.55 + 1.5 * M.shan), blur: 8 });
  }
  // 中景小洲：右中景一小洲（晕影）＋点苔三五粒以点代远树——层与层之间留白即雾
  // assetForms：洲形随素材件（xs-islet）走——程序化洲晕浮在素材水面上读作污渍
  if (!opts?.assetForms) {
    const is = mulberry32(seed ^ 0x69736c65);
    const irx = clamp(40, W * 0.11, 120), iry = clamp(16, H * 0.045, 40);
    const ix = clamp(irx * 1.6, W * (0.62 + is() * 0.12), W - irx * 1.6);
    const iy = clamp(iry * 1.8, H * (0.54 + is() * 0.06), H - iry * 1.8);
    out.push({ d: blobD(washBlob(ix, iy, irx, iry, seed ^ 0x69736c65)), fill: 'var(--ink)', opacity: 0.13, blur: 2 });
    for (let i = 0; i < 3; i++) {
      const dx = clamp(6, ix + (is() - 0.5) * irx * 1.3, W - 6);
      const dy = clamp(6, iy - iry * 0.5 - is() * H * 0.05, H - 6);
      out.push({ d: blobD(washBlob(dx, dy, 2.2 + is() * 1.6, 1.6 + is() * 1.2, seed ^ (0x69736c65 + i))), fill: 'var(--ink)', opacity: Math.round((0.32 + is() * 0.16) * 100) / 100, tex: 1.5 });
    }
  }

  // ── 湿渲染（水墨之「水」）：淡墨海团＋湿潮铺底，枯笔画在其上——枯湿相生 ──
  const wet = 0xd1b54a35;
  const seaBlob = (cxR: number, dy: number, rxR: number, ry: number, op: number, blur: number, sd: number) => {
    const rx = clamp(50, W * rxR, 220);
    const RY = ry * (0.75 + 0.55 * M.shui); // 水满＝涨海鼓浪，水落＝海平
    const cx = clamp(rx * 1.2, W * cxR, W - rx * 1.2);
    const cy = clamp(RY * 1.2, H - dy, H - RY * 1.2);
    out.push({ d: blobD(washBlob(cx, cy, rx, RY, seed ^ sd)), fill: 'var(--ink)', opacity: op * (0.7 + 0.9 * M.shui), blur });
  };
  seaBlob(0.34, 34, 0.26, 30, 0.13, 16, wet);              // 海染 A（清）
  seaBlob(0.74, 30, 0.22, 26, 0.1, 14, wet ^ 0x5bd1e995);  // 海染 B（清），错位叠；核抬出底缘渐隐区
  seaBlob(0.52, 40, 0.16, 18, 0.19, 9, wet ^ 0x77d2a4b3);  // 海染 C（淡）：扫笔接触处墨淤，湿中见深
  // 湿潮：宽扁湿笔（dry .15）铺在两道枯扫之下，大晕融进雾里（不是皮带）；水满潮阔
  out.push(toWet(brushStroke([
    [W * 0.06 + jit(W * 0.01), H - 50 + jit(4)],
    [W * 0.3, H - 55 + jit(4)],
    [W * 0.55, H - 48 + jit(4)],
    [W * 0.8, H - 53 + jit(4)],
    [W * 0.95 + jit(W * 0.01), H - 49 + jit(4)],
  ], { w: clamp(24, W * 0.08, 48) * (0.75 + 0.85 * M.shui), tone: 0.17, dry: 0.15, head: 0.18, tail: 0.3, seed: seed ^ wet, bristles: 2 }), 5));

  // 海线主扫：大 S 扫笔——大开大合（摆幅 ±25 起步），起笔沉、越写越干、干尾飞白；风＝势更狂
  // assetForms：大扫属程序化墨海的形，素材场景的水＝留白＋水纹——大扫收起（衔接仍走湿晕/溅点/水纹）
  const wnd = 0.55 + 1.75 * M.feng;
  const y = H - 58;
  if (!opts?.assetForms) {
    out.push(...toStrokes(brushStroke([
      [W * 0.06 + jit(W * 0.012), y + 10 * wnd + jit(5)],
      [W * 0.28, y - 24 * wnd + jit(5)],
      [W * 0.52, y + 12 * wnd + jit(5)],
      [W * 0.76, y - 26 * wnd + jit(5)],
      [W * 0.95 + jit(W * 0.012), y + 8 * wnd + jit(5)],
    ], { w: clamp(16, W * 0.055, 32), tone: 0.58, dry: 0.6, head: 0.1, tail: 0.36, seed: seed ^ 0x9e3779b9, bristles: 12 })));

    // 回扫：反向余势（dry .85），与主扫相交＝大开大合的「合」
    const y2 = H - 40;
    out.push(...toStrokes(brushStroke([
      [W * 0.14 + jit(W * 0.01), y2 - 12 * wnd + jit(4)],
      [W * 0.4, y2 + 8 * wnd + jit(4)],
      [W * 0.66, y2 - 10 * wnd + jit(4)],
      [W * 0.88 + jit(W * 0.01), y2 + 5 * wnd + jit(4)],
    ], { w: clamp(7, W * 0.022, 13), tone: 0.35, dry: 0.85, head: 0.14, tail: 0.32, seed: seed ^ 0x85ebca6b, bristles: 8 })));
  }

  // 湿盖枯：一道淡湿扫覆在枯扫上（湿中见枯）——笔触坐进雾里，不是搁在纸上
  const wm = mulberry32(seed ^ 0xbe3a27d1);
  const wj3 = (amp: number) => (wm() - 0.5) * amp;
  out.push(toWet(brushStroke([
    [W * 0.2 + wj3(W * 0.04), H - 60 + wj3(6)],
    [W * 0.5, H - 52 + wj3(6)],
    [W * 0.8 + wj3(W * 0.04), H - 58 + wj3(6)],
  ], { w: clamp(30, W * 0.1, 64), tone: 0.13, dry: 0.2, head: 0.3, tail: 0.35, seed: seed ^ 0xbe3a27d1, bristles: 2 }), 9));

  // 墨月：题区右上——不画月、画月光（《洞庭秋月》）：大晕＝光，断口月边一笔；
  // 月隐则小光一点，月满则光盛月边清楚（半径 ×0.5..×2，径 ≤0.21 短边防越框）
  // assetForms：画随诗走——诗里的月才画（真迹自带天光，无诗的恒在月痕＝涂鸦）；素构图月是基景恒在
  if (!opts?.assetForms || M.yue > 0) {
    const r = Math.min(clamp(16, Math.min(W, H) * 0.075, 40) * (0.5 + 1.5 * M.yue), Math.min(W, H) * 0.21);
    const cx = Math.min(W * 0.85, W - r - 4);
    const cy = Math.max(H * 0.16, r + 4);
    const rx2 = Math.min(r * 2.6, Math.min(cx, W - cx) / 1.15);
    const ry2 = Math.min(r * 2.4, Math.min(cy, H - cy) / 1.15);
    out.push({ d: blobD(washBlob(cx, cy, rx2, ry2, seed ^ (wet ^ 0x2545f491))), fill: 'var(--ink)', opacity: 0.11 * (0.4 + 2.6 * M.yue), blur: 12 });
    // 月边：断口弧（只画 268°、留 1.6 rad 缺口）——干笔残边，不是机械整圆
    const ring: Pt[] = [];
    for (let a = 0.4; a <= Math.PI * 2 - 1.2; a += 0.22) ring.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    out.push(...toStrokes(brushStroke(ring, { w: 4, tone: 0.35 + 0.55 * M.yue, dry: 0.68, head: 0.18, tail: 0.35, seed: seed ^ 0xc2b2ae35, bristles: 5 }), 3.5));

    // 细节·月云：一缕淡云横过墨月（湿笔 blur，画在环上＝云遮月）
    const wj = mulberry32(seed ^ 0x61f27c4d);
    const wy = (base: number) => base + (wj() - 0.5) * 3;
    out.push(toWet(brushStroke([
      [clamp(6, cx - r * 1.5, W - 6), wy(cy - r * 0.25)],
      [clamp(6, cx - r * 0.2, W - 6), wy(cy - r * 0.5)],
      [clamp(6, cx + r * 1.5, W - 6), wy(cy - r * 0.2)],
    ], { w: clamp(5, r * 0.55, 10), tone: 0.16, dry: 0.3, head: 0.25, tail: 0.35, seed: seed ^ 0x61f27c4d, bristles: 2 }), 3));
  }

  // ── 画随诗走·意象组：各自 PRNG（加细节不改既有笔形），命中才进画 ──
  if (M.shan > 0 && !opts?.assetForms) {
    // 近石：马远大石——左陡右缓的岩体自左下崛起，占画一角（山满＝近景主角，构图级剪影）
    const cq = mulberry32(seed ^ 0x636c6966);
    const ch = H * 0.62 * (0.35 + 0.65 * M.shan);
    const cw = W * (0.2 + 0.16 * M.shan);
    const x0 = W * 0.045 + cq() * W * 0.035;
    const y0 = H - 12;
    const cliff: Pt[] = [
      [x0, y0],
      [x0 + cw * 0.05 + cq() * 6, y0 - ch * 0.42],
      [x0 + cw * 0.02 + cq() * 6, y0 - ch * 0.62],
      [x0 + cw * 0.12 + cq() * 6, y0 - ch * 0.9],
      [x0 + cw * 0.3, y0 - ch],
      [x0 + cw * 0.54, y0 - ch * 0.72],
      [x0 + cw * 0.74, y0 - ch * 0.46],
      [x0 + cw * 0.9, y0 - ch * 0.18],
      [x0 + cw, y0],
    ];
    out.push({ d: blobD(cliff), fill: 'var(--ink)', opacity: 0.22 * (0.55 + 0.75 * M.shan), blur: 2 });
    // 阴面染：陡面一侧淡墨晕（石有面）——只染不勾，骨在下面
    out.push({ d: blobD(washBlob(x0 + cw * 0.16, y0 - ch * 0.5, cw * 0.14, ch * 0.38, seed ^ 0x73686164)), fill: 'var(--ink)', opacity: 0.1 * (0.55 + 0.75 * M.shan), blur: 3 });
    // 斧劈皴 ×5：沿陡面斜下短斫（干笔、平行错落）——斫要见锋，不是绒毛
    for (let i = 0; i < 5; i++) {
      const hx = x0 + cw * (0.08 + (i % 3) * 0.12) + cq() * 8;
      const hy = y0 - ch * (0.22 + i * 0.13) - cq() * 8;
      out.push(...toStrokes(brushStroke([[hx, hy], [hx + 18 + cq() * 10, hy + 26 + cq() * 10]], {
        w: 8, tone: 0.68, dry: 0.72, head: 0.12, tail: 0.5, seed: seed ^ (0x636c6966 + i), bristles: 4,
      }), 3.5));
    }
    // 斧劈二层 ×4：右坡细斫补皴（更细更淡、密而不抢主斫）
    const cp2 = mulberry32(seed ^ 0x736c6f70);
    for (let i = 0; i < 4; i++) {
      const sx = x0 + cw * (0.42 + i * 0.13) + cp2() * 6;
      const sy = y0 - ch * (0.62 - i * 0.13) + cp2() * 6;
      out.push(...toStrokes(brushStroke([[sx, sy], [sx + 10 + cp2() * 8, sy + 16 + cp2() * 7]], {
        w: 3.5, tone: 0.42, dry: 0.75, head: 0.12, tail: 0.5, seed: seed ^ (0x736c6f70 + i), bristles: 3,
      }), 3.5));
    }
    // 石苔 ×5：崖棱上点苔（焦墨小点、纯填充不晕）——苔密在棱上，不是撒胡椒
    const mos = mulberry32(seed ^ 0x6d6f7373);
    for (const i of [1, 2, 3, 4, 5]) {
      const [mx, my] = cliff[i];
      const rr = 2.5 + mos() * 2;
      out.push({ d: blobD(washBlob(mx + mos() * 4 - 2, my + 1, rr * 1.25, rr, seed ^ (0x6d6f7373 + i))), fill: 'var(--ink)', opacity: Math.round((0.58 + mos() * 0.12) * 100) / 100, tex: 2 });
    }
    // 山米点 ×4：近岭脊上米点皴（横点小椭圆、纯填充不晕）——点要点在脊上
    const md = mulberry32(seed ^ 0x6d646961);
    const crest = ridgeCrest(H - 62, Math.min(110, H * 0.3) * (0.18 + 0.82 * M.shan), 2.4, 0x55e2c80f);
    for (const i of [6, 12, 18, 24]) {
      const [mx, my] = crest[i];
      out.push({ d: blobD(washBlob(mx + md() * 10 - 5, my + 2, 5 + md() * 3, 2.5 + md() * 1.5, seed ^ (0x6d646961 + i))), fill: 'var(--ink)', opacity: Math.round((0.35 + 0.25 * M.shan) * 100) / 100, tex: 2 });
    }
    // 勾皴 ×2：先勾骨——沿石廓描笔（左陡棱一段＋右缓坡一段），石有骨才立得住
    out.push(...toStrokes(brushStroke(cliff.slice(0, 5), { w: 4.5, tone: 0.55, dry: 0.55, head: 0.35, tail: 0.3, seed: seed ^ 0x676f7531, bristles: 3 }), 3.5));
    out.push(...toStrokes(brushStroke(cliff.slice(4), { w: 3.5, tone: 0.48, dry: 0.6, head: 0.3, tail: 0.35, seed: seed ^ 0x676f7532, bristles: 3 }), 3.5));
  }
  if (M.yu > 0) {
    // 雨雪：疏长细线约 12° 斜、通天落（夏圭《风雨行舟》的雨）——长线贯幅，雨满则帘密，一眼看得出
    // assetForms：连续细线（tex 归 0＝不断口）——真迹雨是顺滑细线，断口长线在素材山水上读作划痕
    const rainTex = opts?.assetForms ? 0 : 2.2;
    const rainW = opts?.assetForms ? 1.5 : 2.2;
    const rainTone = opts?.assetForms ? 0.2 : 0.28;
    const ry = mulberry32(seed ^ 0x7261696e);
    for (let i = 0, nRain = 6 + Math.round(M.yu * 5); i < nRain; i++) {
      const len = H * (0.42 + ry() * 0.4);
      const x0 = clamp(4, W * (0.05 + ry() * 0.86), W - len * 0.22 - 8);
      const y0 = clamp(4, H * (0.04 + ry() * 0.5), H - len - 6);
      out.push(...toStrokes(brushStroke([
        [x0, y0],
        [x0 + len * 0.11, y0 + len * 0.5],
        [x0 + len * 0.22, y0 + len],
      ], { w: rainW, tone: rainTone, dry: 0.75, head: 0.15, tail: 0.45, seed: seed ^ (0x7261696e + i), bristles: 2 }), rainTex));
    }
  }
  if (M.zhu > 0 && !opts?.assetForms) {
    // 竹木：左簇带节细竿 2..4 根（两段断笔＝竹节）＋每根两簇个字叶（3 撇一簇，宋画竹）
    // assetForms：竹树形随素材件（松）走——程序化竹竿与真迹笔墨语言打架
    const zb = mulberry32(seed ^ 0x7a687575);
    for (let i = 0, nZhu = 2 + Math.round(M.zhu * 2); i < nZhu; i++) {
      const bx = clamp(40, W * (0.08 + i * 0.05) + (zb() - 0.5) * 8, W - 30);
      const by0 = H * (0.06 + zb() * 0.06);
      const by1 = Math.min(H * 0.88, H - 70);
      const lean = 4 + zb() * 6;
      const mid = (by0 + by1) / 2;
      // 竿两段、节处留 3px 断口
      out.push(...toStrokes(brushStroke([[bx, by0], [bx + lean * 0.4 - 1, mid - 2]], {
        w: 6.2, tone: 0.62, dry: 0.72, head: 0.08, tail: 0.35, seed: seed ^ (0x7a687575 + i), bristles: 4,
      }), 3.5));
      out.push(...toStrokes(brushStroke([[bx + lean * 0.4 + 1, mid + 2], [bx + lean, by1]], {
        w: 5.2, tone: 0.58, dry: 0.72, head: 0.12, tail: 0.45, seed: seed ^ (0x7a687575 + 16 + i), bristles: 4,
      }), 3.5));
      // 个字叶簇 ×3：3 撇一簇、沿小枝错开附着、斜垂向左（各自 PRNG）——叶垂如个字，不是麦穗朝天
      const zb2 = mulberry32(seed ^ (0x6c656166 + i * 8));
      for (let j = 0; j < 3; j++) {
        const lx = bx + lean * (0.35 + j * 0.25);
        const ly = by0 + (by1 - by0) * (0.12 + j * 0.38) + zb2() * 12;
        const fan = j < 2 ? ([[0, 2.6], [1, 2.15], [2, 1.75]] as const) : ([[0, 2.75], [1, 2.3], [2, 1.9]] as const);
        for (const [k, ang0] of fan) {
          const ang = ang0 + (zb2() - 0.5) * 0.2;
          const l = 20 + zb2() * 12;
          const ox = lx + k * 2.2, oy = ly - k * 1.2; // 三撇沿小枝错开，不是同点发叉成箭羽
          out.push(...toStrokes(brushStroke([
            [ox, oy],
            [ox + Math.cos(ang) * l * 0.6, oy + Math.sin(ang) * l * 0.6 + 1],
            [ox + Math.cos(ang) * l, oy + Math.sin(ang) * l + 2],
          ], { w: 3.6, tone: 0.72, dry: 0.7, head: 0.08, tail: 0.55, seed: seed ^ (0x6c656166 + i * 8 + j * 3 + k), bristles: 2 }), 2.5));
        }
      }
    }
  }
  if (M.zhou > 0 && !opts?.assetForms) {
    // 舟：一叶扁舟三笔（上翘船身一弯＋篷弧＋篙）——宋画的船，构图级中景焦点（抬离扫笔带）
    const xb = mulberry32(seed ^ 0x7a6f7533);
    const len = clamp(88, W * 0.17, 168);
    const bx = clamp(20, W * (0.55 + xb() * 0.12), W - len - 34);
    const hy = H - 130;
    // 船身：两端上翘一弯（起收都高、中段压低）
    out.push(...toStrokes(brushStroke([
      [bx, hy - 7], [bx + len * 0.3, hy + 3], [bx + len * 0.7, hy + 3], [bx + len, hy - 8],
    ], { w: 7.5, tone: 0.62, dry: 0.5, head: 0.25, tail: 0.35, seed: seed ^ 0x7a6f7533, bristles: 5 }), 3.5));
    // 篷：中段小弧
    out.push(...toStrokes(brushStroke([[bx + len * 0.26, hy + 2], [bx + len * 0.5, hy - 17], [bx + len * 0.74, hy + 2]], {
      w: 4, tone: 0.5, dry: 0.55, head: 0.2, tail: 0.4, seed: seed ^ (0x7a6f7533 + 1), bristles: 3,
    }), 3.5));
    // 篙：细斜笔自船尾挑出
    out.push(...toStrokes(brushStroke([[bx + len * 0.62, hy - 1], [bx + len * 0.98, hy - 40]], {
      w: 3, tone: 0.55, dry: 0.5, head: 0.15, tail: 0.5, seed: seed ^ (0x7a6f7533 + 2), bristles: 2,
    }), 2.5));
    // 桨波 ×3：船侧水面细波（短横笔）——舟在水上要有水迹
    const rp = mulberry32(seed ^ 0x72697070);
    for (let i = 0; i < 3; i++) {
      const rx0 = bx + len * (0.1 + i * 0.28) + rp() * 6;
      const ry0 = hy + 10 + i * 7 + rp() * 3;
      out.push(...toStrokes(brushStroke([[rx0, ry0], [rx0 + 18 + rp() * 12, ry0 - 1]], {
        w: 2, tone: 0.42, dry: 0.7, head: 0.15, tail: 0.5, seed: seed ^ (0x72697070 + i), bristles: 2,
      }), 2.5));
    }
    // 船头人：一竖＋头点（豆人）——孤舟有人，画眼
    const fp = bx + len * 0.18;
    out.push(...toStrokes(brushStroke([[fp, hy - 3], [fp, hy - 13]], {
      w: 2.8, tone: 0.55, dry: 0.5, head: 0.2, tail: 0.3, seed: seed ^ (0x72697070 + 8), bristles: 2,
    }), 2.5));
    out.push({ d: blobD(washBlob(fp - 1, hy - 16, 2.4, 2, seed ^ (0x72697070 + 9))), fill: 'var(--ink)', opacity: 0.6, tex: 2 });
  }
  if (M.feng > 0) {
    // 风：横风痕 2..4 道（细枯笔横扫，飘在中上景）——风满则长痕掠过，横势一眼看得出
    const wf = mulberry32(seed ^ 0x77696e64);
    for (let i = 0, nWind = 2 + Math.round(M.feng * 2); i < nWind; i++) {
      const len = W * (0.32 + wf() * 0.24);
      const x0 = clamp(6, W * (0.1 + wf() * 0.55), W - len - 6);
      const yy = H * (0.12 + wf() * 0.32);
      out.push(...toStrokes(brushStroke([
        [x0, yy + 3],
        [x0 + len * 0.5, yy - 2],
        [x0 + len, yy + 1],
      ], { w: 3.5, tone: 0.2, dry: 0.75, head: 0.2, tail: 0.45, seed: seed ^ (0x77696e64 + i), bristles: 3 }), 2.5));
    }
  }
  if (M.hua > 0) {
    // 花：落花湿点 2..5 粒（淡晕，飘在中景）——花满则点大且多；每朵挑一飞撇（风里的花）
    const hd = mulberry32(seed ^ 0x68756131);
    const hf = mulberry32(seed ^ 0x70657461);
    for (let i = 0, nHua = 2 + Math.round(M.hua * 3); i < nHua; i++) {
      const rr = 8 + hd() * 6;
      const fx = clamp(rr * 1.6, W * (0.12 + hd() * 0.72), W - rr * 1.6);
      const fy = clamp(rr * 1.6, H * (0.2 + hd() * 0.36), H - rr * 1.6);
      out.push({ d: blobD(washBlob(fx, fy, rr * 1.25, rr, seed ^ (0x68756131 + i))), fill: 'var(--ink)', opacity: 0.22, blur: 3 });
      out.push(...toStrokes(brushStroke([[fx, fy], [fx + 5 + hf() * 5, fy - 8 - hf() * 5]], {
        w: 2, tone: 0.45, dry: 0.7, head: 0.15, tail: 0.5, seed: seed ^ (0x70657461 + i), bristles: 2,
      }), 2.5));
    }
  }

  // 溅点 ×6：短锋一甩（dy 自底计）；躲开扫线带（主扫 H-66..H-42、回扫 H-48..H-36），不砸在笔上
  const flicks: [number, number, number][] = [[0.12, 24, 5], [0.27, 30, 3], [0.63, 88, 6], [0.72, 150, 3.5], [0.81, 200, 3], [0.9, 78, 2.5]];
  const dirs: Pt[] = [[7, -3], [-4, 7], [8, 2], [-6, -5], [5, 6], [-7, 4]];
  flicks.forEach(([fx, dy, sz], i) => {
    const mg = sz * 2 + 6;
    const x0 = clamp(mg, W * fx, W - mg);
    const y0 = clamp(mg, H - Math.min(dy, H * 0.55), H - mg);
    const [dx, dy2] = dirs[i], k = sz / 5;
    out.push(...toStrokes(brushStroke([[x0, y0], [x0 + dx * k + jit(2), y0 + dy2 * k + jit(2)]], {
      w: sz * 2, tone: 0.7, dry: 0.4, head: 0.02, tail: 0.55, seed: seed ^ (0x27d4eb2f + i), bristles: 5,
    }), 3));
  });

  // 湿点 ×2：泡沫区圆润墨点（湿），与干溅并置＝枯湿并置
  const dabs: [number, number, number][] = [[0.18, 24, 6], [0.32, 14, 4.5]];
  dabs.forEach(([fx, dy, rr], i) => {
    const rx = rr * 1.3, ry = rr;
    const dax = clamp(rx * 1.2, W * fx, W - rx * 1.2);
    const day = clamp(ry * 1.2, H - dy, H - ry * 1.2);
    out.push({ d: blobD(washBlob(dax, day, rx, ry, seed ^ (wet ^ (0x9d2c5be1 + i)))), fill: 'var(--ink)', opacity: 0.16, blur: 4 });
  });

  // ── 细节·水纹 ×3（水族满权重 ×5）：细波线（细枯笔）——散开错落，并排三道＝又一条胶带边 ──
  const sw = mulberry32(seed ^ 0x8f4a7c21);
  const wj2 = (amp: number) => (sw() - 0.5) * amp;
  const waves: [number, number, number][] = [[0.1, H - 78, 0.14], [0.55, H - 30, 0.18], [0.3, H - 14, 0.15], [0.72, H - 60, 0.12], [0.2, H - 44, 0.1]];
  waves.slice(0, 3 + Math.round(M.shui * 2)).forEach(([xr, yy, lr], i) => {
    const len = W * lr;
    const x0 = clamp(4, W * xr, W * 0.97 - len);
    out.push(...toStrokes(brushStroke([
      [x0, yy + wj2(3)],
      [x0 + len * 0.55, yy - 2.5 + wj2(3)],
      [x0 + len, yy + wj2(3)],
    ], { w: 2, tone: 0.26, dry: 0.75, head: 0.15, tail: 0.35, seed: seed ^ (0x8f4a7c21 + i), bristles: 3 }), 2.5));
  });

  // ── 细节·微溅 ×10：焦墨小点（不晕）——喷雾的碎，最上一层 ──
  const sp = mulberry32(seed ^ 0xa4e3b2f1);
  for (let i = 0; i < 10; i++) {
    const rr = 0.8 + sp() * 1.4;
    const x = clamp(rr + 2, W * (0.07 + sp() * 0.86), W - rr - 2);
    const y = clamp(rr + 2, H - 8 - sp() * 26, H - rr - 2);
    out.push({ d: blobD(washBlob(x, y, rr * 1.25, rr, seed ^ (0xa4e3b2f1 + i))), fill: 'var(--ink)', opacity: Math.round((0.28 + sp() * 0.22) * 100) / 100, tex: 1.5 });
  }

  return out;
}
