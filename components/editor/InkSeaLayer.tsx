'use client';
// components/editor/InkSeaLayer.tsx — 08 墨海的画层：景窗山水＋笔触衔接
// 一处决定：形＝lib/ink/assets.ts 景窗取景（夏圭《溪山清远图》整段景窗——构图/水位是画家的，
// 我们只 reframing 不重组）；衔接笔＝lib/ink/mohai.ts assetForms（雨/月/风/水纹/溅点）。
// 主题翻色：景窗是平墨 alpha 图，mask-type:alpha 蒙版＋var(--ink) 填充——主题 11/21 深底浅墨照走。
// 种子取题名（流式中题名不变，形笔不闪）；尺寸实测驱动重算，一窗铺满画框（lib 测试钉死）。
// 画随诗走：motifText（题＋行）提意象族选景窗；同诗两面传同文＝同画。
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { mohaiStrokes, seedFromText } from '@/lib/ink/mohai';
import { windowScene } from '@/lib/ink/assets';
import { poemMotifs } from '@/lib/ink/motifs';

export default function InkSeaLayer({ seedText, motifText }: { seedText: string; motifText?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  // 量父框（canvas-frame）：内容增高框就长，笔触跟着重排；ResizeObserver 跟住
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!parent) return;
    const measure = () => {
      const r = parent.getBoundingClientRect();
      setSize((s) => (s && Math.abs(s.w - r.width) < 1 && Math.abs(s.h - r.height) < 1 ? s : { w: r.width, h: r.height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  const motifs = useMemo(() => poemMotifs(motifText ?? ''), [motifText]);
  const seed = seedFromText(seedText);
  const strokes = size ? mohaiStrokes(size.w, size.h, seed, motifs, { assetForms: true }) : null;
  // 景窗：一窗铺满画框（选窗看诗、取景看种子——lib 测试钉死）
  const win = size ? windowScene(size.w, size.h, seed, motifs) : null;
  // 湿渲染的晕＝SVG 高斯 filter（blur 半径在用户单位＝px，viewBox 1:1 实测框）
  const blurs = [...new Set((strokes ?? []).map((s) => s.blur).filter((b): b is number => !!b))];
  // 干笔断口＝turbulence 位移＋颗粒打孔（tex＝位移强度档；blur 异或 tex，合同由 lib 测试钉死）
  const texs = [...new Set((strokes ?? []).map((s) => s.tex).filter((t): t is number => !!t))];
  const fx = (b?: number) => (b ? `url(#ink-blur-${String(b).replace('.', '_')})` : undefined);
  const fxt = (t?: number) => (t ? `url(#ink-tex-${String(t).replace('.', '_')})` : undefined);
  return (
    <svg
      ref={ref}
      className="ink-sea-layer"
      aria-hidden
      viewBox={size ? `0 0 ${size.w} ${size.h}` : '0 0 1 1'}
      preserveAspectRatio="none"
    >
      {(blurs.length > 0 || texs.length > 0) && (
        <defs>
          {blurs.map((b) => (
            <filter key={b} id={`ink-blur-${String(b).replace('.', '_')}`} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation={b} />
            </filter>
          ))}
          {/* 干笔断口滤镜：位移撕边（顺形不顺方向）＋颗粒打孔（孔少而狠，只撕低噪区）。
              配方＝2026-11-16 选参台 V10（freq .12/oct3 位移＋4R−.88 打孔）；tex 档＝位移 scale */}
          {texs.map((t) => (
            <filter key={t} id={`ink-tex-${String(t).replace('.', '_')}`} x="-30%" y="-30%" width="160%" height="160%">
              <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="3" seed="7" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale={t} xChannelSelector="R" yChannelSelector="G" result="d" />
              <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="13" result="g" />
              <feColorMatrix in="g" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 4 0 0 0 -0.88" result="ga" />
              <feComposite in="d" in2="ga" operator="in" />
            </filter>
          ))}
          {/* 底缘渐隐：湿晕被画框底缘硬裁＝粗暴一刀边；渐隐到 0 裁切线处就无线。
              只罩湿晕（blur）——枯笔/微溅不晕不受影响；每笔各挂一层 g＝笔序（画序）不变 */}
          <linearGradient id="ink-fade-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.85" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id="ink-fade" maskUnits="userSpaceOnUse" x="0" y="0" width={size?.w ?? 1} height={size?.h ?? 1}>
            <rect x="0" y="0" width={size?.w ?? 1} height={size?.h ?? 1} fill="url(#ink-fade-grad)" />
          </mask>
          {/* 侧缘渐隐（同理左右侧）：晕团 blur 尾被画框左右硬裁＝竖切线；两端渐隐到 0。
              与底缘遮罩嵌套＝天然交集（不碰 mask-composite 的并集坑） */}
          <linearGradient id="ink-fade-x-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" />
            <stop offset="0.08" stopColor="#fff" />
            <stop offset="0.92" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id="ink-fade-x" maskUnits="userSpaceOnUse" x="0" y="0" width={size?.w ?? 1} height={size?.h ?? 1}>
            <rect x="0" y="0" width={size?.w ?? 1} height={size?.h ?? 1} fill="url(#ink-fade-x-grad)" />
          </mask>
        </defs>
      )}
      {/* 景窗：平墨 alpha 窗图作 alpha 蒙版，var(--ink) 实心块透形——主题翻色不烧死墨色；
          preserveAspectRatio slice＝窗内取景（锚点由 windowScene 定，测试钉死） */}
      {win && (
        <defs>
          <mask id="ink-window" maskUnits="userSpaceOnUse" x={0} y={0} width={win.w} height={win.h} style={{ maskType: 'alpha' }}>
            <image href={win.src} x={0} y={0} width={win.w} height={win.h} preserveAspectRatio={win.pan} opacity={win.opacity} />
          </mask>
        </defs>
      )}
      {win && <rect x={0} y={0} width={win.w} height={win.h} fill="var(--ink)" mask="url(#ink-window)" />}
      {strokes?.map((s, i) =>
        s.fill ? (
          s.blur ? (
            // 湿晕：底缘＋侧缘双遮罩嵌套（交集）——任何密度撞裁切线＝一刀边
            <g key={i} mask="url(#ink-fade)">
              <g mask="url(#ink-fade-x)">
                <path d={s.d} fill={s.fill} opacity={s.opacity} filter={fx(s.blur)} />
              </g>
            </g>
          ) : (
            <path key={i} d={s.d} fill={s.fill} opacity={s.opacity} filter={fxt(s.tex)} />
          )
        ) : (
          <path key={i} d={s.d} fill="none" stroke={s.stroke} strokeWidth={s.strokeWidth} strokeLinecap="butt" opacity={s.opacity} filter={fxt(s.tex)} />
        )
      )}
    </svg>
  );
}
