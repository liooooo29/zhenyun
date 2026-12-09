// lib/ink/brush.ts — 17_ink 配方的毛笔模型（纯几何 → SVG 路径，不碰画布）
// 一处决定：一笔「笔触」长什么样＝配方三件事——笔压剖面（起收渐细）、干尾变窄、笔毛噪声断裂＝飞白。
// 种子决定形态、可复现；渲染层（08 笔层/分享图/以后的主题）只吃 d 串，各画各的。
// 坑（移植自试笔）：重采样推进点必须跟着「当前末点」走，否则收敛成定点死循环；
// 笔毛是连续折线＋butt cap——分段 stroke＋round cap 会叠出竹节（配方明写）。
export type Pt = [number, number];

// 同种子同序列的轻量 PRNG
export function mulberry32(a: number): () => number {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 一维值噪声：笔毛断裂、笔压抖动都吃它
function makeNoise1D(seed: number): (x: number) => number {
  const r = mulberry32(seed);
  const tab: number[] = [];
  for (let i = 0; i < 512; i++) tab.push(r());
  return (x: number) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return tab[i & 511] * (1 - u) + tab[(i + 1) & 511] * u;
  };
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Catmull-Rom 折线加密（平滑笔路）
export function catmullRom(pts: Pt[], per = 8): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// 等弧长重采样（步长 4px）：采样点从「当前末点」推进
export function resample(pts: Pt[], step = 4): Pt[] {
  const out: Pt[] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    let [x0, y0] = out[out.length - 1];
    const [x1, y1] = pts[i];
    let d = Math.hypot(x1 - x0, y1 - y0);
    while (acc + d >= step) {
      const t = (step - acc) / d;
      const nx = x0 + (x1 - x0) * t, ny = y0 + (y1 - y0) * t;
      out.push([nx, ny]);
      x0 = nx;
      y0 = ny;
      acc = 0;
      d = Math.hypot(x1 - x0, y1 - y0);
    }
    acc += d;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export type BrushOpts = {
  w?: number;       // 笔宽
  tone?: number;    // 五色墨浓度：焦 .9 / 浓 .8 / 重 .6 / 淡 .35 / 清 .15
  dry?: number;     // 干度：0 湿笔 → 1 枯笔（干尾变窄＋飞白）
  head?: number;    // 起笔剖面（0..1 行程占比）
  tail?: number;    // 收笔剖面
  seed?: number;
  bristles?: number;
};

export type BrushStroke = {
  ribbon: string;        // 湿笔芯多边形（fill）
  bristles: string;      // 笔毛折线多段（stroke，M 断口＝飞白）
  bristleWidth: number;
  tone: number;
};

const f = (n: number) => Math.round(n * 100) / 100;

// 一笔：pts 是笔路骨架，返回 SVG 路径几何
export function brushStroke(pts: Pt[], opts: BrushOpts = {}): BrushStroke {
  const { w = 12, tone = 0.8, dry = 0.5, head = 0.12, tail = 0.25, seed = 1, bristles = 9 } = opts;
  const P = resample(catmullRom(pts), 4);
  const N = P.length;
  if (N < 2) return { ribbon: '', bristles: '', bristleWidth: 0, tone };

  const noiseP = makeNoise1D(seed * 7919 + 11);
  const noiseB = makeNoise1D(seed * 104729 + 37);
  const prof = new Array<number>(N);
  const nor: Pt[] = new Array(N);
  for (let i = 0; i < N; i++) {
    const q = i / (N - 1);
    prof[i] = smoothstep(0, head, q) * (1 - 0.7 * smoothstep(1 - tail, 1, q)) * (0.85 + 0.15 * noiseP(i * 0.09));
    const [x0, y0] = P[Math.max(0, i - 1)], [x1, y1] = P[Math.min(N - 1, i + 1)];
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    nor[i] = [-dy / L, dx / L];
  }
  const half = (i: number) => (w * prof[i] * (1 - 0.85 * dry * Math.pow(i / (N - 1), 0.8))) / 2;

  // 湿笔芯：左缘正走＋右缘倒走，湿段一封闭多边形（结构恒定：左缘 K＋中缝＋右缘 K＋中缝）。
  // 枯段笔芯也断（芯级飞白）：只有笔毛断、笔芯不断＝干处糊着一块灰板（塑料皮）。
  // 断口门槛比笔毛高（芯是湿墨，枯到深处才断），断口相位独立（不跟笔毛对齐成砖缝）。
  // 断口毛边：角点沿笔路错位（两侧缩量独立＝斜切）＋中缝锯齿——直切＝剪刀剪的纸边；起收笔端＝笔锋不毛边。
  const noiseC = makeNoise1D(seed * 3299 + 71);
  let ribbon = '';
  let runC: number[] = [];
  const flushCore = () => {
    const K = runC.length;
    if (K >= 2) {
      const i0 = runC[0], i1 = runC[K - 1];
      const t0: Pt = [nor[i0][1], -nor[i0][0]], t1: Pt = [nor[i1][1], -nor[i1][0]];
      const j = (tag: number) => 0.8 + noiseC(tag) * 2.4;
      const jLs = i0 > 0 ? j(i0 * 0.71 + 1.1) : 0;   // 断口才毛边（起笔＝笔锋）
      const jRs = i0 > 0 ? j(i0 * 0.71 + 2.3) : 0;
      const jLe = i1 < N - 1 ? j(i1 * 0.71 + 3.7) : 0; // 收笔＝笔锋
      const jRe = i1 < N - 1 ? j(i1 * 0.71 + 5.9) : 0;
      const lp = (k: number): Pt => {
        const i = runC[k], h = half(i);
        const x = P[i][0] + nor[i][0] * h, y = P[i][1] + nor[i][1] * h;
        return k === 0 ? [x - t0[0] * jLs, y - t0[1] * jLs] : k === K - 1 ? [x + t1[0] * jLe, y + t1[1] * jLe] : [x, y];
      };
      const rp = (k: number): Pt => {
        const i = runC[k], h = half(i);
        const x = P[i][0] - nor[i][0] * h, y = P[i][1] - nor[i][1] * h;
        return k === 0 ? [x - t0[0] * jRs, y - t0[1] * jRs] : k === K - 1 ? [x + t1[0] * jRe, y + t1[1] * jRe] : [x, y];
      };
      const seam = (a: Pt, b: Pt, t: Pt, z: number) => {
        ribbon += `L ${f((a[0] + b[0]) / 2 + t[0] * z)} ${f((a[1] + b[1]) / 2 + t[1] * z)} `;
      };
      for (let k = 0; k < K; k++) {
        const p = lp(k);
        ribbon += `${k === 0 ? 'M' : 'L'} ${f(p[0])} ${f(p[1])} `;
      }
      seam(lp(K - 1), rp(K - 1), t1, i1 < N - 1 ? (noiseC(i1 * 0.37 + 7.7) - 0.5) * 1.8 : 0);
      for (let k = K - 1; k >= 0; k--) {
        const p = rp(k);
        ribbon += `L ${f(p[0])} ${f(p[1])} `;
      }
      seam(rp(0), lp(0), t0, i0 > 0 ? (0.5 - noiseC(i0 * 0.37 + 8.3)) * 1.8 : 0);
      ribbon += 'Z ';
    }
    runC = [];
  };
  for (let i = 0; i < N; i++) {
    const q = i / (N - 1);
    if (noiseB(q * 24 + 0.95) < (dry - 0.4) * Math.pow(q, 1.2) * 1.4) flushCore();
    else runC.push(i);
  }
  flushCore();
  ribbon = ribbon.trim();

  // 笔毛：每根一条连续折线，噪声低于干度阈值处断开（露纸＝飞白）。
  // 笔毛横向游走（wobble）：等距匀排＝梳齿横纹（砖块感），游走＋偶有杂毛＝毛感。
  const bristleWidth = Math.max(0.6, (w / bristles) * 0.72);
  const noiseW = makeNoise1D(seed * 65537 + 53);
  let bristleD = '';
  for (let b = 0; b < bristles; b++) {
    let run: Pt[] = [];
    const flush = () => {
      if (run.length > 1) {
        bristleD += `M ${f(run[0][0])} ${f(run[0][1])} `;
        for (let k = 1; k < run.length; k++) bristleD += `L ${f(run[k][0])} ${f(run[k][1])} `;
      }
      run = [];
    };
    for (let i = 0; i < N; i++) {
      const q = i / (N - 1);
      const wob = (noiseW(b * 37.7 + i * 0.12) - 0.5) * 0.34;
      const lat = (b / (bristles - 1) - 0.5) * 0.95 + wob;
      const h = half(i) * lat * 2;
      const x = P[i][0] + nor[i][0] * h, y = P[i][1] + nor[i][1] * h;
      if (noiseB(b * 1.9 + q * 24) < dry * Math.pow(q, 1.2) * 0.95 + 0.05) flush();
      else run.push([x, y]);
    }
    flush();
  }

  return { ribbon: ribbon.trim(), bristles: bristleD.trim(), bristleWidth, tone };
}
