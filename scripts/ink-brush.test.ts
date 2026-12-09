// scripts/ink-brush.test.ts — 08 墨海笔刷引擎（C 路线）：17_ink 配方 brush() 纯几何 + 08 构图
// 红→绿：lib/ink/brush.ts + lib/ink/mohai.ts
// 合同：同种子同形态（可复现）、笔压起收/干尾变窄/笔毛断裂＝飞白、笔触永不越框（frame 高先量再放）
import { describe, expect, it } from 'bun:test';
import { brushStroke, catmullRom, mulberry32, resample, type Pt } from '../lib/ink/brush.ts';
import { mohaiStrokes, seedFromText } from '../lib/ink/mohai.ts';

// SVG d 串里的数按 x,y 成对读回（两位小数，够做形态/边界断言）
const nums = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const dPts = (d: string): Pt[] => {
  const n = nums(d);
  const out: Pt[] = [];
  for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]);
  return out;
};
const gap = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('种子随机', () => {
  it('同种子同序列，值域 [0,1)', () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 50; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(mulberry32(43)()).not.toBe(mulberry32(42)());
  });
});

describe('笔路重采样', () => {
  it('等弧长 4px：间距不超步长、首尾保点', () => {
    const p: Pt[] = [[0, 0], [100, 0]];
    const r = resample(p, 4);
    expect(r[0]).toEqual([0, 0]);
    expect(r[r.length - 1]).toEqual([100, 0]);
    for (let i = 1; i < r.length; i++) expect(gap(r[i - 1], r[i])).toBeLessThanOrEqual(4.01);
  });
  it('重复点不死循环（回归：起点不推进的采样环）', () => {
    const r = resample([[0, 0], [0, 0], [10, 0], [10, 0]], 4);
    expect(r.length).toBeLessThan(10);
    expect(r[r.length - 1]).toEqual([10, 0]);
  });
  it('Catmull-Rom 加密且保首尾', () => {
    const c = catmullRom([[0, 0], [50, 30], [100, 0]], 8);
    expect(c.length).toBeGreaterThan(10);
    expect(c[0]).toEqual([0, 0]);
    expect(c[c.length - 1]).toEqual([100, 0]);
  });
});

describe('brush() 笔触形态', () => {
  const line: Pt[] = [[0, 50], [40, 50], [80, 50], [120, 50]];

  it('同参数同种子＝同一形态；换种子＝不同飞白', () => {
    const a = brushStroke(line, { seed: 7 }), b = brushStroke(line, { seed: 7 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(brushStroke(line, { seed: 8 }).bristles).not.toBe(a.bristles);
  });

  it('笔压剖面：起收笔窄、中段宽；全宽不超 w', () => {
    // dry: 0 湿笔测剖面——枯笔笔芯会断段，剖面形态是湿笔的性质（断芯另测）
    const { ribbon } = brushStroke(line, { w: 20, dry: 0, head: 0.12, tail: 0.25, seed: 3, bristles: 2 });
    const p = dPts(ribbon);
    // 子路径结构：左缘 K＋断口中缝＋右缘 K＋断口中缝；对径＝左[k]↔右[K-1-k]＝p[k]↔p[2K-k]
    const K = (p.length - 2) / 2;
    const cap = (i: number) => gap(p[i], p[2 * K - i]);
    const mid = cap(Math.floor(K / 2));
    expect(cap(0)).toBeLessThan(mid * 0.5);       // 起笔
    expect(cap(K - 1)).toBeLessThan(mid * 0.5);   // 收笔
    for (let i = 0; i < K; i++) expect(cap(i)).toBeLessThanOrEqual(20.01);
  });

  it('干尾变窄：dry 越大后段越细', () => {
    const wAt = (dry: number, q: number) => {
      // 枯笔 ribbon 断段：取最长一段量对径（结构：左缘 K＋中缝＋右缘 K＋中缝）
      const rib = brushStroke(line, { w: 20, dry, seed: 5, bristles: 2 }).ribbon;
      const seg = rib.split('M').filter(Boolean).sort((a, b) => b.length - a.length)[0];
      const p = dPts(seg);
      const K = (p.length - 2) / 2;
      return gap(p[Math.floor(K * q)], p[2 * K - Math.floor(K * q)]);
    };
    expect(wAt(0.85, 0.8)).toBeLessThan(wAt(0, 0.8));
  });

  it('飞白：枯笔笔毛覆盖率远低于湿笔（露纸多）', () => {
    // M 段数不是好指标——断得太碎时单点段不画，段数反降；飞白本体＝覆盖率下降
    const cover = (dry: number) => {
      const s = brushStroke(line, { dry, seed: 11 });
      const N = dPts(s.ribbon).length / 2;
      return dPts(s.bristles).length / (9 * N);
    };
    expect(cover(0.85)).toBeLessThan(cover(0.05) * 0.8);
  });

  it('飞白断口错位：笔毛不在同一处断（断口对齐＝砖缝）', () => {
    // 每段 M 子路径起点的 x＝断口位置；同一 x 叠多根笔毛＝横排砖块纹
    const { bristles } = brushStroke(line, { w: 20, dry: 0.8, seed: 9, bristles: 12 });
    const starts = bristles.split('M').filter(Boolean).map((seg) => {
      const n = (seg.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      return Math.round(n[0] / 2) * 2;
    }).filter((x) => x > 2); // 起笔处全体笔毛同起点，不算断口
    const tally = new Map<number, number>();
    for (const x of starts) tally.set(x, (tally.get(x) ?? 0) + 1);
    const maxStack = Math.max(...tally.values());
    expect(maxStack).toBeLessThan(6); // 12 根笔毛断在同一 x 的根数要少
  });

  it('枯笔笔芯也飞白：dry 高 ribbon 断段露纸，湿笔一笔整', () => {
    // 只有笔毛断、笔芯不断＝干处糊着一块灰板（塑料皮）
    const wet = brushStroke(line, { w: 20, dry: 0.1, seed: 9 }).ribbon;
    const dry = brushStroke(line, { w: 20, dry: 0.85, seed: 9 }).ribbon;
    expect(wet.split('M').length - 1).toBe(1);
    expect(dry.split('M').length - 1).toBeGreaterThanOrEqual(2);
  });

  it('断口毛边：枯笔芯断口不直切（角点错位），起收笔端＝笔锋不毛边', () => {
    // 子路径结构恒定：左缘 K＋断口中缝＋右缘 K＋断口中缝；断口两角的 x 落差（测试笔路是水平线）
    const capSpreads = (rib: string) => rib.split('M').filter(Boolean).map((seg) => {
      const p = dPts(seg);
      const K = (p.length - 2) / 2;
      return Math.max(Math.abs(p[0][0] - p[2 * K][0]), Math.abs(p[K - 1][0] - p[K + 1][0]));
    });
    const dryS = capSpreads(brushStroke(line, { w: 20, dry: 0.85, seed: 9 }).ribbon);
    expect(Math.max(...dryS)).toBeGreaterThan(1); // 断口斜切/毛边，不是一刀齐
    const wetS = capSpreads(brushStroke(line, { w: 20, dry: 0.1, seed: 9 }).ribbon);
    expect(Math.max(...wetS)).toBeLessThan(0.5);  // 起收笔是笔锋，不毛边
  });

  it('极短笔（溅点级）不炸、输出有限', () => {
    const s = brushStroke([[10, 10], [18, 13]], { w: 6, head: 0.02, tail: 0.55, seed: 2, bristles: 4 });
    for (const n of nums(s.ribbon + s.bristles)) expect(Number.isFinite(n)).toBe(true);
  });
});

describe('08 墨海构图', () => {
  const sizes: [number, number][] = [[320, 424], [500, 500], [1400, 400], [200, 300]];

  it('笔触永不越框：一切坐标在框内（含笔宽半径）', () => {
    for (const [W, H] of sizes) {
      for (const s of mohaiStrokes(W, H, 1)) {
        const m = (s.strokeWidth ?? 0) / 2 + 0.61; // 描边外扩半宽＋两位小数圆整余量
        for (const [x, y] of dPts(s.d)) {
          expect(x).toBeGreaterThanOrEqual(-m);
          expect(x).toBeLessThanOrEqual(W + m);
          expect(y).toBeGreaterThanOrEqual(-m);
          expect(y).toBeLessThanOrEqual(H + m);
        }
      }
    }
  });

  it('同种子同构图，换种子变溅点/飞白', () => {
    const a = JSON.stringify(mohaiStrokes(500, 500, 3));
    expect(JSON.stringify(mohaiStrokes(500, 500, 3))).toBe(a);
    expect(JSON.stringify(mohaiStrokes(500, 500, 4))).not.toBe(a);
  });

  it('结构：主扫＋回扫＋墨月环＋溅点，填笔与描笔俱全', () => {
    const st = mohaiStrokes(500, 424, 2);
    expect(st.length).toBeGreaterThanOrEqual(30); // 枯湿笔＋远山×2＋水纹×3×2＋月云＋微溅×10
    expect(st.some((s) => s.fill)).toBe(true);
    expect(st.some((s) => s.stroke && s.strokeWidth)).toBe(true);
  });

  it('湿渲染：晕染团带 blur、清/淡透明，枯湿俱全', () => {
    // 水墨之「水」：大团淡墨（海染/湿潮/月晕/湿点/远山/月云）配高斯晕铺底，枯笔画在其上
    const st = mohaiStrokes(500, 424, 2);
    const washes = st.filter((s) => s.blur);
    expect(washes.length).toBeGreaterThanOrEqual(8); // 海染×3＋湿潮＋月晕＋湿点×2＋远山×2＋月云
    for (const w of washes) {
      expect(w.blur!).toBeGreaterThan(0);
      expect(w.opacity).toBeLessThanOrEqual(0.35); // 湿＝清/淡档，不抢枯笔
      expect(w.fill).toBe('var(--ink)');
    }
    expect(st.some((s) => s.stroke)).toBe(true); // 枯笔仍在（枯湿相生）
  });

  it('细节层：微溅焦墨小点在（不晕、够小够深）', () => {
    // 细节密度＝喷雾小点：小（对角 <8px）＋深（≥.25）＋不带晕
    const st = mohaiStrokes(500, 424, 2);
    const specks = st.filter((s) => {
      if (!s.fill || s.blur) return false;
      const p = dPts(s.d);
      const xs = p.map(([x]) => x), ys = p.map(([, y]) => y);
      const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      return diag < 8 && s.opacity >= 0.25;
    });
    expect(specks.length).toBeGreaterThanOrEqual(8);
  });

  it('题名种子：稳定、可区分', () => {
    expect(seedFromText('山寺晚钟')).toBe(seedFromText('山寺晚钟'));
    expect(seedFromText('山寺晚钟')).not.toBe(seedFromText('自由行'));
  });
});
