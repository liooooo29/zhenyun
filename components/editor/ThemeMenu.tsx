'use client';
// components/editor/ThemeMenu.tsx
// 主题切换：纸签浮层 + 主题宫格（受控组件，状态与持久化由 AppShell 托管）
import { useEffect, useRef, useState } from 'react';
import { THEMES, getTheme } from '@/lib/themes/themes';
import ThemeMini from './ThemeMini';

export default function ThemeMenu({
  current, onSelect,
}: {
  current: string;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  // Esc 收起
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const t = getTheme(current);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="chip-paper flex items-center gap-2 !py-1.5 !text-xs"
        title="切换主题"
        aria-expanded={open}
      >
        <span
          className="inline-block size-3 rounded-[2px] border border-[var(--line)]"
          style={{ background: t.accent }}
        />
        {t.name}
        <span aria-hidden className="text-[10px] text-[var(--ink-2)]">
          {open ? '▴' : '▾'}
        </span>
      </button>

      {open && (
        <div className="panel-sign absolute right-0 top-full z-40 mt-2 w-96 max-w-[calc(100vw-2rem)] p-4" aria-label="选择主题">
          <div className="mb-3 text-xs tracking-[0.3em] text-[var(--accent-2)]">
            纸色 · 版式 · {THEMES.length} 款
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {THEMES.map((th) => (
              <button
                key={th.id}
                onClick={() => { onSelect(th.id); setOpen(false); }}
                aria-pressed={current === th.id}
                className={`flex flex-col items-stretch gap-1.5 rounded-[2px] border p-1.5 text-left transition-colors ${
                  current === th.id
                    ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                    : 'border-transparent hover:border-[var(--line)]'
                }`}
                title={th.note}
              >
                {/* 迷你版式预览：每主题的纸面签名（绢纹朱印/宫格/中缝/双框/雪点/墨晕/青绿/拓片/便签/海报/山峦/铅块/音符/卷轴/蓝脊/云笺/玄璃） */}
                <ThemeMini th={th} />
                <span className={`truncate text-[11px] tracking-[0.05em] ${current === th.id ? 'text-[var(--ink)]' : 'text-[var(--ink-2)]'}`}>
                  {th.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
