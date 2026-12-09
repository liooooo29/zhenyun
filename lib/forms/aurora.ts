// lib/forms/aurora.ts — 21 玄璃夜空形：四团釉光＋两级星（一处定形，两面同语言）
// 釉光核心（团心/釉色/声量）一处定：share auroraBack 消费；DOM .paper-grain 手写同一组 rgba 字面
// （对账钉锁两面同天：css 块含 `rgba(rgb, op)`＋`at xPct% yPct%`，share defs 含同 rgb）。
// 星野＝share 侧确定性手排星点（同文同画）；DOM 星格是 CSS 网点两级——同语言不同像素（07 飘雪同例）。
// yPct>100＝出底缘只露上弧（紫底同 DOM at 25% 112%）；DOM 辐面用 vw、share 用画幅分比，各随各的场。

export interface AuroraGlow {
  xPct: number; // 团心（DOM `at x% y%` 字面，share 除以 100 走画幅分比）
  yPct: number;
  rx: number; // share 椭圆半径（画幅分比）
  ry: number;
  rgb: string; // 'R, G, B'——两面共用字面
  op: number;
}

export const AURORA_GLOWS: AuroraGlow[] = [
  { xPct: 22, yPct: 12, rx: 0.52, ry: 0.34, rgb: '186, 110, 160', op: 0.28 }, // 玫瑰釉
  { xPct: 88, yPct: 22, rx: 0.46, ry: 0.32, rgb: '110, 130, 200', op: 0.26 }, // 天青釉
  { xPct: 55, yPct: 62, rx: 0.42, ry: 0.3, rgb: '230, 200, 170', op: 0.2 }, // 暖米心
  { xPct: 25, yPct: 112, rx: 0.4, ry: 0.3, rgb: '120, 70, 140', op: 0.18 }, // 紫底（出底缘只露上弧）
];

export interface AuroraStar {
  x: number; // 画幅分比
  y: number;
  r: number;
  op: number; // 两级：亮 0.5 / 暗 0.25（2:1 主次＝星野有骨）
}

// 星野 28 颗（亮 10 暗 18）——确定性手排散布（同文同画）；不走格（满格网点＝纱窗不是星）
export const AURORA_STARS: AuroraStar[] = [
  // 亮星
  { x: 0.07, y: 0.12, r: 2.6, op: 0.5 },
  { x: 0.19, y: 0.31, r: 2.2, op: 0.5 },
  { x: 0.31, y: 0.09, r: 2.8, op: 0.5 },
  { x: 0.44, y: 0.22, r: 2.3, op: 0.5 },
  { x: 0.56, y: 0.07, r: 2.5, op: 0.5 },
  { x: 0.68, y: 0.28, r: 2.2, op: 0.5 },
  { x: 0.81, y: 0.11, r: 2.7, op: 0.5 },
  { x: 0.92, y: 0.33, r: 2.3, op: 0.5 },
  { x: 0.13, y: 0.55, r: 2.4, op: 0.5 },
  { x: 0.87, y: 0.58, r: 2.5, op: 0.5 },
  // 暗星
  { x: 0.04, y: 0.25, r: 1.4, op: 0.25 },
  { x: 0.15, y: 0.05, r: 1.2, op: 0.25 },
  { x: 0.25, y: 0.43, r: 1.5, op: 0.25 },
  { x: 0.36, y: 0.31, r: 1.3, op: 0.25 },
  { x: 0.48, y: 0.45, r: 1.4, op: 0.25 },
  { x: 0.62, y: 0.37, r: 1.2, op: 0.25 },
  { x: 0.73, y: 0.05, r: 1.5, op: 0.25 },
  { x: 0.84, y: 0.19, r: 1.3, op: 0.25 },
  { x: 0.95, y: 0.07, r: 1.4, op: 0.25 },
  { x: 0.09, y: 0.39, r: 1.2, op: 0.25 },
  { x: 0.29, y: 0.18, r: 1.3, op: 0.25 },
  { x: 0.41, y: 0.13, r: 1.4, op: 0.25 },
  { x: 0.53, y: 0.31, r: 1.2, op: 0.25 },
  { x: 0.65, y: 0.15, r: 1.5, op: 0.25 },
  { x: 0.77, y: 0.39, r: 1.3, op: 0.25 },
  { x: 0.9, y: 0.25, r: 1.2, op: 0.25 },
  { x: 0.21, y: 0.64, r: 1.4, op: 0.25 },
  { x: 0.7, y: 0.53, r: 1.3, op: 0.25 },
];
