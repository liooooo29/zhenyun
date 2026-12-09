'use client';
// components/editor/SelectInk.tsx
// 主题化下拉：闭合态沿用 input-ink 纸墨下划线，展开用 panel-sign 玻璃浮层
// （原生 <select> 的 option 弹层由系统绘制，跟不到 data-theme——故自绘）
// searchable：词牌一体一项（2000+ 项）时顶部出过滤框，按 label/keywords（牌名/别名/拼音）过滤；
// 命中多于 100 只显前 100，提示继续输入——2000+ 按钮一次铺开会卡。
import { useEffect, useRef, useState } from 'react';

export interface SelectInkOption {
  value: string;
  label: string;
  keywords?: string; // 供过滤的附加字串（不显示）
  meta?: string; // 右列小字（如「30字·6句·2片」），无则单列
}

const CAP = 100;

export default function SelectInk({
  value,
  options,
  onChange,
  ariaLabel,
  title,
  className,
  searchable,
  width,
  openSignal,
}: {
  value: string;
  options: SelectInkOption[];
  onChange: (v: string) => void;
  ariaLabel: string;
  title?: string;
  className?: string;
  searchable?: boolean;
  width?: number; // 弹层定宽（px）——内容驱动宽度会被长体名带歪
  openSignal?: number; // 递增强 1 强制弹开（如点「词」还没选过词牌时直弹下拉）
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLSpanElement>(null);

  // 外部信号弹开（信号值变化即弹）
  useEffect(() => {
    if (openSignal) setOpen(true);
  }, [openSignal]);

  // 点外收起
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

  // 收起即清过滤词（下次打开是全表）
  useEffect(() => {
    if (!open) setQ('');
  }, [open]);

  const current = options.find((o) => o.value === value) ?? options[0];

  const needle = q.trim().toLowerCase();
  const shown = needle
    ? options.filter((o) => `${o.label} ${o.keywords ?? ''}`.toLowerCase().includes(needle))
    : options;
  const visible = shown.slice(0, CAP);

  return (
    <span className={`select-ink ${className ?? ''}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="input-ink !py-0.5 !pl-2 !pr-7 !text-xs"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={title}
      >
        {current?.label}{current?.meta ? `（${current.meta}）` : ''}
      </button>
      {open && (
        <span
          className="panel-sign select-pop"
          role="listbox"
          aria-label={ariaLabel}
          style={width ? { width, maxWidth: 'calc(100vw - 2rem)' } : undefined}
        >
          {searchable && (
            <input
              className="input-ink !py-0.5 !pl-2 !text-xs"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜牌名 / 别名 / 拼音"
              aria-label={`过滤${ariaLabel}`}
              autoFocus
            />
          )}
          <span style={{ display: 'block', maxHeight: 320, overflowY: 'auto' }}>
            {visible.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={o.value === value ? 'on' : ''}
              >
                <span className="select-opt">
                  <span>{o.label}</span>
                  {o.meta && <span className="select-opt-meta">{o.meta}</span>}
                </span>
              </button>
            ))}
            {shown.length > CAP && (
              <span className="manual-hint" style={{ display: 'block' }}>
                共 {shown.length} 项，继续输入缩小范围
              </span>
            )}
            {shown.length === 0 && (
              <span className="manual-hint" style={{ display: 'block' }}>无命中</span>
            )}
          </span>
        </span>
      )}
    </span>
  );
}
