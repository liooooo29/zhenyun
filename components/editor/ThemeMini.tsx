'use client';
// components/editor/ThemeMini.tsx
// 主题宫格迷你版式预览（40px 小样）：每个主题的纸面签名缩微在色块里，
// 让全集在菜单里一眼可分——形状用 themes.css 共享类，纸/墨/朱 token 全内联（不受当前 data-theme 影响）
import type { CSSProperties } from 'react';
import type { ThemeDef } from '@/lib/themes/themes';

const CELLS: [number, number][] = [[4, 4], [21, 4], [4, 21], [21, 21]];

export default function ThemeMini({ th }: { th: ThemeDef }) {
  const { id, ink, accent, accent2: a2, line, paper } = th;
  const ink45 = `color-mix(in srgb, ${ink} 45%, transparent)`;

  // 纸底 + 特殊纹理（07 雪点 / 11 拓片细纹）
  const wrap: CSSProperties = { background: paper, borderColor: line };
  if (id === '07') {
    wrap.backgroundImage = [
      `radial-gradient(circle at 15% 30%, color-mix(in srgb, ${a2} 24%, transparent) 1px, transparent 2px)`,
      `radial-gradient(circle at 70% 62%, color-mix(in srgb, ${a2} 20%, transparent) 1px, transparent 2px)`,
      `radial-gradient(circle at 45% 85%, color-mix(in srgb, ${a2} 18%, transparent) 1px, transparent 2px)`,
      `radial-gradient(circle at 88% 22%, color-mix(in srgb, ${a2} 18%, transparent) 1px, transparent 2px)`,
    ].join(',');
  }
  if (id === '11') {
    wrap.backgroundImage = [
      `repeating-linear-gradient(0deg, color-mix(in srgb, ${ink} 4%, transparent) 0 1px, transparent 1px 6px)`,
      `repeating-linear-gradient(90deg, color-mix(in srgb, ${ink} 3%, transparent) 0 1px, transparent 1px 7px)`,
    ].join(',');
  }
  if (id === '19') {
    wrap.backgroundImage = `radial-gradient(circle, ${line} 0.7px, transparent 0.9px)`;
    wrap.backgroundSize = '7px 7px';
  }
  if (id === '20') {
    // 云笺系统：分组灰底由 paper token 自带，白卡 + 发丝线 + 蓝点即签名
  }
  if (id === '21') {
    // 玄璃渐进：窑变釉底玫瑰/天青双团雾光 + 玻璃卡（浅色发丝边）——blur 即身份
    wrap.backgroundImage = [
      'radial-gradient(70% 80% at 25% 15%, rgba(186, 110, 160, 0.38), transparent 60%)',
      'radial-gradient(60% 70% at 85% 85%, rgba(110, 130, 200, 0.40), transparent 65%)',
    ].join(',');
  }
  if (id === '22') {
    // 霜璃渐进：晨蓝/暖白双团雾光 + 白玻璃卡（银白高光）——玄璃的白昼孪生
    wrap.backgroundImage = [
      'radial-gradient(70% 80% at 25% 15%, rgba(120, 160, 255, 0.32), transparent 60%)',
      'radial-gradient(60% 70% at 85% 85%, rgba(255, 190, 150, 0.30), transparent 65%)',
    ].join(',');
  }

  return (
    <span className="theme-mini" style={wrap} aria-hidden>
      {id === '01' && (
        <>
          <i className="tm-vtext" style={{ color: ink }}>詩</i>
          <i className="tm-seal" style={{ background: accent, color: paper }}>斟</i>
        </>
      )}
      {id === '04' && CELLS.map(([l, t]) => (
        <i key={`${l}-${t}`} className="tm-cell" style={{ left: l, top: t, borderColor: accent }} />
      ))}
      {id === '05' && (
        <>
          <i className="tm-fold" style={{ background: line }} />
          <i className="tm-vtext" style={{ color: ink, right: 21, left: 'auto' }}>詩</i>
          <i className="tm-vtext" style={{ color: ink45, left: 6, right: 'auto' }}>詩</i>
        </>
      )}
      {id === '06' && (
        <>
          <i className="tm-dframe" style={{ borderColor: ink, boxShadow: `0 0 0 1.5px ${line}` }} />
          <i className="tm-yuwei" style={{ borderColor: ink, background: paper }} />
          <i className="tm-char" style={{ color: ink, fontSize: 13 }}>詩</i>
        </>
      )}
      {id === '07' && (
        <>
          <i className="tm-char" style={{ color: ink, fontSize: 13 }}>詩</i>
          <i className="tm-dot" style={{ background: accent, right: 6, top: 6 }} />
        </>
      )}
      {id === '08' && (
        <>
          <i className="tm-blob" style={{ background: `radial-gradient(closest-side, color-mix(in srgb, ${ink} 38%, transparent), transparent)` }} />
          <i className="tm-char" style={{ color: ink, fontSize: 13 }}>詩</i>
        </>
      )}
      {id === '09' && (
        <>
          <i className="tm-topline" style={{ background: ink }} />
          <i className="tm-char" style={{ color: ink, fontSize: 12 }}>字</i>
        </>
      )}
      {id === '10' && (
        <>
          <i className="tm-ridge" style={{ top: 3, background: accent }} />
          <i className="tm-ridge tm-ridge-b" style={{ top: 12, background: `color-mix(in srgb, ${accent} 42%, transparent)` }} />
          <i className="tm-dot" style={{ background: a2, right: 5, top: 4 }} />
        </>
      )}
      {id === '11' && <i className="tm-char" style={{ color: ink, fontSize: 13 }}>詩</i>}
      {id === '13' && (
        <>
          <i className="tm-tape" style={{ background: `color-mix(in srgb, ${a2} 42%, transparent)` }} />
          <i className="tm-char" style={{ color: ink, fontSize: 13 }}>詩</i>
          <i className="tm-circle" style={{ borderColor: accent, right: 5, top: 11 }} />
        </>
      )}
      {id === '14' && (
        <i className="tm-outline" style={{ WebkitTextStroke: `1px ${ink}`, color: 'transparent' }}>詩</i>
      )}
      {id === '15' && (
        <>
          <i className="tm-m" style={{ left: 2, width: '62%', height: 17, background: line, opacity: 0.85 }} />
          <i className="tm-m" style={{ right: 2, width: '54%', height: 13, background: a2, opacity: 0.7 }} />
          <i className="tm-dot" style={{ background: accent, right: 4, top: 3, width: 9, height: 9 }} />
        </>
      )}
      {id === '16' && (
        <i className="tm-char" style={{
          color: ink, fontSize: 13, inset: 6,
          background: `color-mix(in srgb, ${ink} 6%, transparent)`,
          border: `1px solid color-mix(in srgb, ${ink} 22%, transparent)`,
          boxShadow: `1px 2px 0 color-mix(in srgb, ${ink} 30%, transparent)`,
        }}>詩</i>
      )}
      {id === '17' && (
        <>
          <i className="tm-note" style={{ color: accent, right: 6, top: 3 }}>♪</i>
          <i className="tm-char" style={{ color: ink, fontSize: 12 }}>詩</i>
        </>
      )}
      {id === '18' && (
        <>
          <i className="tm-roller" style={{ background: a2 }} />
          <i className="tm-roller tm-roller-r" style={{ background: a2 }} />
          <i className="tm-char" style={{ color: ink, fontSize: 12 }}>詩</i>
        </>
      )}
      {id === '19' && (
        <>
          <i className="tm-roller" style={{ background: accent, width: 4 }} />
          <i className="tm-tline" style={{ left: 11, top: 10, width: 17, background: ink }} />
          <i className="tm-tline" style={{ left: 11, top: 18, width: 12, background: ink45 }} />
          <i className="tm-tline" style={{ left: 11, top: 26, width: 15, background: ink45 }} />
          <i className="tm-dot" style={{ background: a2, left: 30, top: 8, borderRadius: 1 }} />
        </>
      )}
      {id === '20' && (
        <>
          <i className="tm-glass" style={{ background: '#FFFFFF', borderColor: '#D1D1D6', boxShadow: '0 1px 2px rgba(0,0,0,0.1)' }} />
          <i className="tm-tline" style={{ left: 12, top: 11, width: 16, background: ink }} />
          <i className="tm-tline" style={{ left: 12, top: 19, width: 11, background: ink45 }} />
          <i className="tm-tline" style={{ left: 12, top: 27, width: 14, background: ink45 }} />
          <i className="tm-dot" style={{ background: accent, right: 8, top: 8, width: 6, height: 6 }} />
        </>
      )}
      {id === '21' && (
        <>
          <i className="tm-glass" style={{ background: 'rgba(18, 12, 22, 0.55)', borderColor: 'rgba(239, 232, 228, 0.32)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28)' }} />
          <i className="tm-tline" style={{ left: 12, top: 11, width: 16, background: ink }} />
          <i className="tm-tline" style={{ left: 12, top: 19, width: 11, background: ink45 }} />
          <i className="tm-tline" style={{ left: 12, top: 27, width: 14, background: ink45 }} />
          <i className="tm-dot" style={{ background: accent, right: 8, top: 8, width: 6, height: 6 }} />
        </>
      )}
      {id === '22' && (
        <>
          <i className="tm-glass" style={{ background: 'rgba(255, 255, 255, 0.62)', borderColor: 'rgba(255, 255, 255, 0.95)', boxShadow: '0 1px 3px rgba(30, 40, 60, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.95)' }} />
          <i className="tm-tline" style={{ left: 12, top: 11, width: 16, background: ink }} />
          <i className="tm-tline" style={{ left: 12, top: 19, width: 11, background: ink45 }} />
          <i className="tm-tline" style={{ left: 12, top: 27, width: 14, background: ink45 }} />
          <i className="tm-dot" style={{ background: accent, right: 8, top: 8, width: 6, height: 6 }} />
        </>
      )}
    </span>
  );
}
