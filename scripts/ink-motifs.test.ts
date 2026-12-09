// scripts/ink-motifs.test.ts — 画随诗走：意象词→笔触家族（红→绿）
// 合同一句：不传＝显式零权重（三口同画）；一族一手势，满权重显形、零权重隐形，剪影一眼分得出；
// 笔势大开大合；意象进画不越框、可复现、一字只归一族、只认前 3 族
import { describe, expect, it } from 'bun:test';
import type { Pt } from '../lib/ink/brush.ts';
import { EMPTY_MOTIFS, KINDS, MOTIF_LEXICON, poemMotifs, topMotifs, type MotifKind, type Motifs } from '../lib/ink/motifs.ts';
import { mohaiStrokes, type InkStroke } from '../lib/ink/mohai.ts';

// SVG d 串里的数按 x,y 成对读回（与 ink-brush.test.ts 同规）
const nums = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const dPts = (d: string): Pt[] => {
  const n = nums(d);
  const out: Pt[] = [];
  for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]);
  return out;
};
const solo = (k: MotifKind, w = 1): Motifs => ({ ...EMPTY_MOTIFS, [k]: w } as Motifs);
// 显形探针：脊线高（第 0 笔＝远山）；晕层最大透明度／环宽（按 bbox 中心筛区）；主扫摆幅
const bboxH = (m: Motifs) => {
  const ys = dPts(mohaiStrokes(500, 500, 2, m)[0].d).map(([, y]) => y);
  return Math.max(...ys) - Math.min(...ys);
};
const bboxOf = (s: { d: string }) => {
  const xs = dPts(s.d).map(([x]) => x), ys = dPts(s.d).map(([, y]) => y);
  return { cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
const washMax = (m: Motifs, region: (cx: number, cy: number) => boolean) => {
  let best = 0;
  for (const s of mohaiStrokes(500, 500, 2, m)) {
    if (!s.blur || !s.fill) continue;
    const { cx, cy } = bboxOf(s);
    if (region(cx, cy)) best = Math.max(best, s.opacity);
  }
  return best;
};
// 组内点云纵向跨度（剪影高度探针）
const spanH = (ss: { d: string }[]) => {
  const ys = ss.flatMap((s) => dPts(s.d).map(([, y]) => y));
  return ys.length ? Math.max(...ys) - Math.min(...ys) : 0;
};
// 一族带来的笔＝与素构图逐字节对扣后剩下的（各自 PRNG 分组保证基画不动）
const extra = (m: Motifs) => {
  const base = new Map<string, number>();
  for (const s of mohaiStrokes(500, 500, 2, EMPTY_MOTIFS)) {
    const k = JSON.stringify(s);
    base.set(k, (base.get(k) ?? 0) + 1);
  }
  const out: InkStroke[] = [];
  for (const s of mohaiStrokes(500, 500, 2, m)) {
    const k = JSON.stringify(s);
    const n = base.get(k) ?? 0;
    if (n > 0) base.set(k, n - 1);
    else out.push(s);
  }
  return out;
};
// 墨月环宽：右上区唯一描笔（笔毛）的横向跨度
const ringW = (m: Motifs) => {
  for (const s of mohaiStrokes(500, 500, 2, m)) {
    if (!s.stroke || s.fill || s.blur) continue;
    const { cx, cy, w } = bboxOf(s);
    if (cx > 320 && cy < 180) return w;
  }
  return 0;
};
// 主扫摆幅：横贯全幅（bbox 宽 ≥ 半幅）的笔毛中线里，纵向跨度最大者（不含笔宽外轮廓）
const sweepSpan = (m: Motifs) => {
  let best = 0;
  for (const s of mohaiStrokes(500, 500, 2, m)) {
    if (s.blur || !s.stroke || s.fill) continue;
    const b = bboxOf(s);
    if (b.w >= 250) best = Math.max(best, b.h);
  }
  return best;
};

describe('意象提取 poemMotifs', () => {
  it('一字只归一族（词表无重复字）', () => {
    const seen = new Set<string>();
    for (const k of KINDS) for (const ch of MOTIF_LEXICON[k]) {
      expect(seen.has(ch)).toBe(false);
      seen.add(ch);
    }
  });

  it('空文本/无字命中全零', () => {
    expect(poemMotifs('')).toEqual(EMPTY_MOTIFS);
    expect(poemMotifs('一二三四')).toEqual(EMPTY_MOTIFS);
  });

  it('「空山新雨后」山＋雨命中，水月不沾', () => {
    const m = poemMotifs('空山新雨后');
    expect(m.shan).toBeGreaterThan(0);
    expect(m.yu).toBeGreaterThan(0);
    expect(m.shui).toBe(0);
    expect(m.yue).toBe(0);
  });

  it('权重随次数升、封顶 1（1 字 .5、2 字 1、再多不涨）', () => {
    expect(poemMotifs('山').shan).toBe(0.5);
    expect(poemMotifs('山山').shan).toBe(1);
    expect(poemMotifs('山山山山').shan).toBe(1);
    const m = poemMotifs('月落乌啼霜满天'); // 月→yue、霜→yu
    expect(m.yue).toBe(0.5);
    expect(m.yu).toBe(0.5);
  });

  it('「二月花」是月历不是月亮（数字/时令前缀的月不进 yue）', () => {
    expect(poemMotifs('霜叶红于二月花').yue).toBe(0);
    expect(poemMotifs('腊月正月').yue).toBe(0);
    expect(poemMotifs('上月下月').yue).toBe(0);
    expect(poemMotifs('明月来迟').yue).toBeGreaterThan(0);
    expect(poemMotifs('月上迟').yue).toBeGreaterThan(0); // 首字无前缀照算
    expect(poemMotifs('山月照人眉').yue).toBeGreaterThan(0);
  });
});

describe('topMotifs 只认前 3 族（意象再多墨海不糊）', () => {
  it('取权重前 3、其余归零；平手按族序', () => {
    const t = topMotifs({ ...EMPTY_MOTIFS, shan: 1, shui: 1, yue: 1, yu: 1 });
    expect(t).toEqual({ ...EMPTY_MOTIFS, shan: 1, shui: 1, yue: 1 });
  });

  it('权重高者先入；同权重族序定先后', () => {
    const t = topMotifs({ ...EMPTY_MOTIFS, zhou: 1, shan: 1 }, 1);
    expect(t.shan).toBe(1);
    expect(t.zhou).toBe(0);
    const t2 = topMotifs({ ...EMPTY_MOTIFS, zhou: 1, shan: 0.5 }, 1);
    expect(t2.zhou).toBe(1);
    expect(t2.shan).toBe(0);
  });
});

describe('mohaiStrokes 画随诗走', () => {
  const sizes: [number, number][] = [[320, 424], [500, 500], [1400, 400], [200, 300]];

  it('不传＝显式零权重：三口同画逐字节一致', () => {
    for (const [W, H] of sizes) {
      const base = JSON.stringify(mohaiStrokes(W, H, 2));
      expect(JSON.stringify(mohaiStrokes(W, H, 2, EMPTY_MOTIFS))).toBe(base);
      expect(JSON.stringify(mohaiStrokes(W, H, 2, poemMotifs('')))).toBe(base);
    }
  });

  it('同诗同画：提取→调制可复现', () => {
    const m = poemMotifs('山行 远上寒山石径斜');
    const a = JSON.stringify(mohaiStrokes(500, 500, 3, m));
    expect(JSON.stringify(mohaiStrokes(500, 500, 3, m))).toBe(a);
  });

  it('任一族满权重都改画（逐族与基画不同）', () => {
    const base = JSON.stringify(mohaiStrokes(500, 500, 2, EMPTY_MOTIFS));
    for (const k of KINDS) {
      expect(JSON.stringify(mohaiStrokes(500, 500, 2, solo(k)))).not.toBe(base);
    }
  });

  it('显形看得出：山满＝奇峰高立（脊线高 ≥4× 素构图）', () => {
    expect(bboxH(solo('shan'))).toBeGreaterThanOrEqual(bboxH(EMPTY_MOTIFS) * 4);
  });

  it('显形看得出：月满＝大环亮晕（环宽 ≥2.5×、晕亮 ≥1.8× 素构图）', () => {
    const region = (cx: number, cy: number) => cx > 320 && cy < 180;
    expect(ringW(solo('yue'))).toBeGreaterThanOrEqual(ringW(EMPTY_MOTIFS) * 2.5);
    expect(washMax(solo('yue'), region)).toBeGreaterThanOrEqual(washMax(EMPTY_MOTIFS, region) * 1.8);
  });

  it('显形看得出：水满＝涨海（下半晕层 ≥1.6× 素构图）', () => {
    const region = (cx: number, cy: number) => cy > 250;
    expect(washMax(solo('shui'), region)).toBeGreaterThanOrEqual(washMax(EMPTY_MOTIFS, region) * 1.6);
  });

  it('大开大合：主扫纵向摆幅 ≥22px（素构图也是狂草不是细波）', () => {
    expect(sweepSpan(EMPTY_MOTIFS)).toBeGreaterThanOrEqual(22);
    expect(sweepSpan(solo('feng'))).toBeGreaterThanOrEqual(32);
  });

  it('细节看得出：山满＝石苔＋脊米点（上半区焦墨小点 ≥8，素构图为 0）', () => {
    // 焦墨小点＝纯填充无晕、对角 <24、op ≥0.52（溅点/微溅 ≤0.5 不计）、且在微溅带之上
    const marks = (m: Motifs) => mohaiStrokes(500, 500, 2, m).filter((s) => {
      if (s.stroke || s.blur || !s.fill) return false;
      const b = bboxOf(s);
      return b.w < 24 && b.h < 24 && b.cy < 460 && s.opacity >= 0.52;
    }).length;
    expect(marks(EMPTY_MOTIFS)).toBe(0);
    expect(marks(solo('shan'))).toBeGreaterThanOrEqual(8);
  });

  it('构图级：山满＝近石崛起占一角（石剪影高 ≥0.55 幅高）', () => {
    const cliff = extra(solo('shan')).filter((s) => s.blur === 2);
    expect(spanH(cliff)).toBeGreaterThanOrEqual(275);
  });

  it('构图级：竹满＝竿叶通天（竹组高 ≥0.65 幅高）', () => {
    expect(spanH(extra(solo('zhu')))).toBeGreaterThanOrEqual(325);
  });

  it('构图级：雨满＝长线通天（单线纵长 ≥0.45 幅高）', () => {
    const lens = extra(solo('yu')).map((s) => spanH([s]));
    expect(Math.max(...lens)).toBeGreaterThanOrEqual(225);
  });

  it('勾皴结构：山满＝近石带勾笔（左区石廓描笔 ≥2、纵长 ≥60）', () => {
    const outline = mohaiStrokes(500, 500, 2, solo('shan')).filter((s) => {
      if (s.blur || s.fill || !s.stroke) return false;
      const b = bboxOf(s);
      return b.cx < 200 && b.cy > 250 && b.w < 200 && spanH([s]) >= 60;
    });
    expect(outline.length).toBeGreaterThanOrEqual(2);
  });

  it('构图级：素构图有中景（中部晕层 ≥1，画面不止前景＋天）', () => {
    const mid = mohaiStrokes(500, 500, 2, EMPTY_MOTIFS).filter((s) => {
      if (!s.blur || !s.fill) return false;
      const { cy } = bboxOf(s);
      return cy > 225 && cy < 325;
    });
    expect(mid.length).toBeGreaterThanOrEqual(1);
  });

  it('满权重逐族＋满堂都不越框（含笔宽半径）', () => {
    const full = { ...EMPTY_MOTIFS, shan: 1, shui: 1, yue: 1, yu: 1, zhu: 1, hua: 1, feng: 1, zhou: 1 } as Motifs;
    for (const [W, H] of sizes) {
      for (const m of [...KINDS.map((k) => solo(k)), full]) {
        for (const s of mohaiStrokes(W, H, 1, m)) {
          const mg = (s.strokeWidth ?? 0) / 2 + 0.61;
          for (const [x, y] of dPts(s.d)) {
            expect(x).toBeGreaterThanOrEqual(-mg);
            expect(x).toBeLessThanOrEqual(W + mg);
            expect(y).toBeGreaterThanOrEqual(-mg);
            expect(y).toBeLessThanOrEqual(H + mg);
          }
        }
      }
    }
  });

  it('构图只认前 3 族：第 4 族满权重不进画', () => {
    const four = { ...EMPTY_MOTIFS, shan: 1, shui: 1, yue: 1, yu: 1 };
    const three = { ...EMPTY_MOTIFS, shan: 1, shui: 1, yue: 1 };
    expect(JSON.stringify(mohaiStrokes(500, 500, 2, four))).toBe(JSON.stringify(mohaiStrokes(500, 500, 2, three)));
  });

  it('意象组各自加笔：雨斜/竹立/花点/舟叶（笔数只增）', () => {
    const n = (m: Motifs) => mohaiStrokes(500, 500, 2, m).length;
    const base = n(EMPTY_MOTIFS);
    expect(n(solo('yu'))).toBeGreaterThan(base);
    expect(n(solo('zhu'))).toBeGreaterThan(base);
    expect(n(solo('hua'))).toBeGreaterThan(base);
    expect(n(solo('zhou'))).toBeGreaterThan(base);
  });

  it('质感分层：湿晕不带断口、枯笔都带（blur 异或 tex）', () => {
    for (const [W, H] of sizes) {
      for (const s of mohaiStrokes(W, H, 2, solo('shan'))) {
        if (s.blur) expect(s.tex).toBeUndefined();
        else expect(s.tex).toBeGreaterThan(0);
      }
    }
  });

  it('断口分档：主扫 ≥4、雨线 ≤3（细笔不被啃碎）', () => {
    const rainTex = Math.max(...extra(solo('yu')).map((s) => s.tex ?? 0));
    expect(rainTex).toBeLessThanOrEqual(3);
    const sweepTex = Math.max(
      ...mohaiStrokes(500, 500, 2, solo('shan'))
        .filter((s) => !s.blur && bboxOf(s).w >= 250)
        .map((s) => s.tex ?? 0),
    );
    expect(sweepTex).toBeGreaterThanOrEqual(4);
  });
});
