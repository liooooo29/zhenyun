'use client';
// components/editor/CheckPanel.tsx
// 韵印浮标＋点开浮层（纯展示校验）：右下「韵」字印常驻——无事素印、出韵亮红点计数；
// 点开浮层出韵部色带（换韵分组各一条）＋出韵换字＋韵书/孤雁出群，Esc 收起。
// 校验由调用方跑好递进来（自写台一处跑，行尾韵印与本浮层共吃一份结果）；现代诗免韵整套不显
import { useEffect, useState } from 'react';
import type { PoemState } from '@/lib/hooks/usePoemState';
import type { RhymeResult } from '@/lib/hooks/useEngine';
import SelectInk from './SelectInk';

export default function CheckPanel({
  state, result, err, onPatch,
}: {
  state: PoemState;
  result: RhymeResult | null;
  err: string;
  onPatch: (p: Partial<PoemState>) => void;
}) {
  const [open, setOpen] = useState(false);
  // Esc 收起（开着才挂监听）
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (state.form === 'modern') return null;

  const badLines = (result?.lines ?? []).filter((l) => l.status === '出韵');
  // 韵脚按换韵分组：同部连成一条带（换韵＝换带）；行号随珠做小字
  const segments: { name: string; items: { index: number; endChar: string }[] }[] = [];
  for (const l of result?.lines ?? []) {
    if (!l.isRhyme || !l.endChar || l.status === '出韵') continue;
    const name = l.groupName ?? '';
    const seg = segments[segments.length - 1];
    if (seg && seg.name === name) seg.items.push({ index: l.index, endChar: l.endChar });
    else segments.push({ name, items: [{ index: l.index, endChar: l.endChar }] });
  }
  const bookName = state.book === 'pingshui' ? '平水韵' : state.book === 'cilin' ? '词林正韵' : '中华新韵';
  const replaceLast = (index: number, ch: string) =>
    onPatch({ lines: state.lines.map((ln, i) => (i === index ? `${[...ln].slice(0, -1).join('')}${ch}` : ln)) });

  return (
    <>
      <button
        type="button"
        className="check-seal"
        aria-expanded={open}
        aria-label={badLines.length ? `韵部校验：出韵 ${badLines.length} 处` : '韵部校验'}
        title={badLines.length ? `出韵 ${badLines.length} 处 · 点开换字` : '韵部校验 · 点开看色带'}
        onClick={() => setOpen((o) => !o)}
      >
        韵
        {badLines.length > 0 && <i className="check-seal-dot">{badLines.length}</i>}
      </button>

      {open && (
        <div className="check-panel-float" role="region" aria-label="韵部校验">
          {segments.length || badLines.length ? (
            <div className="check-ribbons">
              {segments.map((seg, i) => (
                <div key={i} className="check-ribbon">
                  <span className="check-tag">{seg.name || '韵脚'}</span>
                  <div className="check-glyphs">
                    {seg.items.map((it) => (
                      <span key={it.index} className="check-glyph" title={`第 ${it.index + 1} 句 · ${it.endChar}`}>
                        {it.endChar}
                        <small>{it.index + 1}</small>
                      </span>
                    ))}
                  </div>
                  <span className="check-meta">{bookName} · {seg.items.length} 脚</span>
                </div>
              ))}
              {badLines.map((l) => (
                <div key={l.index} className="check-ribbon is-out">
                  <span className="check-tag">出韵</span>
                  <div className="check-glyphs">
                    <span className="check-glyph is-bad" title={`第 ${l.index + 1} 句 · ${l.endChar}`}>
                      {l.endChar}
                      <small>{l.index + 1}</small>
                    </span>
                  </div>
                  <div className="check-fix">
                    <span className="warn">{l.groupName ? `应入 ${l.groupName}　` : ''}换</span>
                    {result?.sets[l.index]?.length ? (
                      result.sets[l.index].slice(0, 6).map((ch) => (
                        <button
                          key={ch}
                          onClick={() => replaceLast(l.index, ch)}
                          className="cand cand-dot !mx-0.5 !px-1.5 !text-[15px]"
                          title="以此字替换末字"
                        >
                          {ch}
                        </button>
                      ))
                    ) : (
                      <span className="opacity-60">暂无合韵候选</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div>
              韵脚
              <span className="ml-2 opacity-60">—</span>
            </div>
          )}

          <div className="check-panel-ctl">
            <SelectInk
              value={state.book}
              onChange={(v) => onPatch({ book: v as PoemState['book'] })}
              ariaLabel="韵书"
              title="韵书切换即时重算"
              options={[
                { value: 'pingshui', label: '平水韵' },
                { value: 'cilin', label: '词林正韵' },
                { value: 'xinyun', label: '中华新韵' },
              ]}
            />

            <label className="flex cursor-pointer items-center gap-1.5 text-xs tracking-[0.1em] text-[var(--ink-2)] select-none" title="首句可借邻韵">
              <input
                type="checkbox"
                checked={state.loneGoose !== 'off'}
                onChange={(e) => onPatch({ loneGoose: e.target.checked ? 'out' : 'off' })}
              />
              孤雁出群
            </label>

            {result?.demo && <span className="text-[12px] opacity-70">演示韵书精简版</span>}
            <span className="check-note" title="韵部判定供参考，落笔由你">仅供参考</span>
          </div>
          {err && <div className="text-xs text-[var(--bad)]">{err}</div>}
        </div>
      )}
    </>
  );
}
