// scripts/ink-assets.test.ts — 景窗取景（红→绿）
// 合同一句：构图单位＝「景窗」——卷中一整段（画家自己的水位/透视/比例都在窗内），
// 不再把同源剪件重新摆位（那会把三个画面空间拼进一框）。
// 选窗＝画随诗走（motif 族→景窗族，权重决胜）；取景（pan/透明度）＝种子。
// 自洽由构造保证：一窗铺满画框，永远不越框；窗内构图是画家摆好的，我们只做 reframing。
import { describe, expect, it } from 'bun:test';
import { EMPTY_MOTIFS, type MotifKind, type Motifs } from '../lib/ink/motifs.ts';
import { mohaiStrokes } from '../lib/ink/mohai.ts';
import { windowScene, type WindowPlacement } from '../lib/ink/assets.ts';

const solo = (k: MotifKind, w = 1): Motifs => ({ ...EMPTY_MOTIFS, [k]: w } as Motifs);
const W = 760, H = 464;
const scene = (m: Motifs, seed = 7, w = W, h = H) => windowScene(w, h, seed, m);

describe('景窗取景', () => {
  it('一窗铺满画框：x=0 y=0 w=W h=H——构图整体进窗，不存在窗外交接', () => {
    for (const m of [EMPTY_MOTIFS, solo('shan'), solo('zhou'), solo('yue'), { ...EMPTY_MOTIFS, shan: 1, shui: 1, zhou: 1, zhu: 1 } as Motifs]) {
      for (const seed of [1, 7, 12345]) {
        for (const [w, h] of [[760, 464], [380, 620], [1200, 300], [300, 300]] as const) {
          const p = scene(m, seed, w, h);
          expect(p.x).toBe(0);
          expect(p.y).toBe(0);
          expect(p.w).toBe(w);
          expect(p.h).toBe(h);
          expect(p.w).toBeGreaterThan(0);
          expect(p.h).toBeGreaterThan(0);
        }
      }
    }
  });

  it('画随诗走选窗：山→cliff、舟→river、水/月→water、竹→grove、花→village、风/基景→bridge', () => {
    expect(scene(solo('shan')).id).toBe('win-cliff');
    expect(scene(solo('zhou')).id).toBe('win-river');
    expect(scene(solo('shui')).id).toBe('win-water');
    expect(scene(solo('yue')).id).toBe('win-water');
    expect(scene(solo('zhu')).id).toBe('win-grove');
    expect(scene(solo('hua')).id).toBe('win-village');
    expect(scene(solo('feng')).id).toBe('win-bridge');
    expect(scene(EMPTY_MOTIFS).id).toBe('win-bridge');
    expect(scene(solo('yu')).id).toBe('win-bridge'); // 雨＝叠加层，不选窗
  });

  it('权重决胜：主导意象定窗（舟重取 river，山重取 cliff）', () => {
    expect(scene({ ...EMPTY_MOTIFS, shan: 0.2, zhou: 0.8 } as Motifs).id).toBe('win-river');
    expect(scene({ ...EMPTY_MOTIFS, shan: 0.9, zhou: 0.3 } as Motifs).id).toBe('win-cliff');
    // 叠加族（雨/风）不抢窗；同窗取景也不被叠加族挪动
    const a = scene({ ...EMPTY_MOTIFS, shan: 0.5, yu: 1, feng: 1 } as Motifs, 7);
    expect(a.id).toBe('win-cliff');
    expect(JSON.stringify({ pan: a.pan, opacity: a.opacity })).toEqual(
      JSON.stringify({ pan: scene(solo('shan'), 7).pan, opacity: scene(solo('shan'), 7).opacity }),
    );
  });

  it('确定性＋选窗不看种子：同文同画；换种子只换取景（pan/opacity），不换窗', () => {
    for (const m of [solo('shan'), solo('zhou'), EMPTY_MOTIFS]) {
      const a = scene(m, 3), b = scene(m, 3);
      expect(JSON.stringify(a)).toEqual(JSON.stringify(b));   // 同种子逐字节同
      for (const seed of [1, 42, 999]) {
        expect(scene(m, seed).id).toBe(a.id);                  // 换种子不换窗
      }
    }
  });

  it('取景吃种子：不同种子 pan/透明度有差异（景窗内取景变，窗不变）', () => {
    const pans = new Set<string>(), ops = new Set<number>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const p = scene(solo('shan'), seed);
      pans.add(p.pan);
      ops.add(p.opacity);
    }
    expect(pans.size).toBeGreaterThan(1);
    expect(ops.size).toBeGreaterThan(1);
  });

  it('取景不越窗：pan 只在 x 三分带取；y 锚随窗族——水景锚底（水位线在框里），山景锚腰（峰在框里），绝不锚顶', () => {
    for (const seed of [1, 7, 42]) {
      for (const m of [EMPTY_MOTIFS, solo('shan'), solo('zhou')]) {
        const p: WindowPlacement = scene(m, seed);
        expect(p.pan).toMatch(/^x(Min|Mid|Max)Y(Max|Mid) slice$/);
        expect(p.opacity).toBeGreaterThan(0);
        expect(p.opacity).toBeLessThanOrEqual(1);
      }
      expect(scene(solo('shan'), seed).pan.endsWith('YMid slice')).toBe(true); // cliff：峰腰
      expect(scene(solo('zhou'), seed).pan.endsWith('YMax slice')).toBe(true); // river：水位
      expect(scene(EMPTY_MOTIFS, seed).pan.endsWith('YMax slice')).toBe(true);
    }
  });
});

describe('assetForms 收形（素材场景的形由景窗带，程序化收起）', () => {
  it('素材接管的形（近石/舟/竹树）＋墨海大扫不再程序化画，衔接照旧', () => {
    for (const m of [solo('shan'), solo('zhou'), solo('zhu'), EMPTY_MOTIFS, solo('feng')]) {
      const proc = mohaiStrokes(500, 500, 2, m);
      const asset = mohaiStrokes(500, 500, 2, m, { assetForms: true });
      expect(asset.length).toBeLessThan(proc.length);
    }
    const asset = mohaiStrokes(500, 500, 2, EMPTY_MOTIFS, { assetForms: true });
    expect(asset.some((s) => s.blur)).toBe(true);          // 湿晕衔接在
    expect(asset.some((s) => s.tex)).toBe(true);           // 水纹/溅点在
  });

  it('assetForms 墨月画随诗走：诗无月不画月（真迹天光自带，恒在月痕＝涂鸦），诗有月才画月光', () => {
    // 月区＝右上 x>0.6W、y<0.35H（QA 抓到的涂鸦位）；素构图保留月淡＝基景恒在
    const inMoonZone = (s: { d: string }) => {
      const ns = (s.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      for (let i = 0; i + 1 < ns.length; i += 2) if (ns[i] > 300 && ns[i + 1] < 175) return true;
      return false;
    };
    expect(mohaiStrokes(500, 500, 2, EMPTY_MOTIFS, { assetForms: true }).some(inMoonZone)).toBe(false);
    expect(mohaiStrokes(500, 500, 2, solo('yue'), { assetForms: true }).some(inMoonZone)).toBe(true);
    expect(mohaiStrokes(500, 500, 2, EMPTY_MOTIFS).some(inMoonZone)).toBe(true);
  });

  it('assetForms 远山随窗收起：程序化山影不再横贯底边（窗内山与雾是画家摆好的，窗前又立一重山＝两个世界）', () => {
    // 横贯全幅（x 从 ≈0 到 ≈W）的底边剪影＝远山；湿晕/湿潮只到 0.06W..0.95W，不算
    const fullSpan = (s: { d: string }) => {
      const xs = (s.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 0);
      return xs.length > 0 && Math.min(...xs) <= 2 && Math.max(...xs) >= 498;
    };
    expect(mohaiStrokes(500, 500, 2, EMPTY_MOTIFS).some(fullSpan)).toBe(true);              // 素构图：远山垫底
    expect(mohaiStrokes(500, 500, 2, EMPTY_MOTIFS, { assetForms: true }).some(fullSpan)).toBe(false);
  });

  it('assetForms 雨线连续不断口：长线走细线真迹雨（《风雨行舟》），断口线在素材山水上读作划痕', () => {
    const tall = (s: { d: string }) => {
      const ys = (s.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 1);
      return Math.max(...ys) - Math.min(...ys) > 150;
    };
    const yu = solo('yu');
    const proc = mohaiStrokes(500, 500, 2, yu).filter(tall);
    const asset = mohaiStrokes(500, 500, 2, yu, { assetForms: true }).filter(tall);
    expect(proc.some((s) => s.tex)).toBe(true);            // 程序化：雨线带断口
    expect(asset.length).toBe(proc.length);                // 雨照下（画随诗走）
    expect(asset.every((s) => !s.tex)).toBe(true);         // assetForms：连续细线
  });
});
