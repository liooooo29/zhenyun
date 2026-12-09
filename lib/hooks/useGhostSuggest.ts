'use client';
// lib/hooks/useGhostSuggest.ts
// 灰字续写（视图态）：停顿 600ms 后取建议——空行浮整句（/api/suggest），打一半浮尾巴（/api/complete 就地续尾）；
// 未采纳绝不进 PoemState，失败/超时静默
import { useCallback, useEffect, useRef, useState } from 'react';
import { ghostTarget, ghostSuffix, lineTargetLen, type GhostTyping } from '@/lib/engine/suggest';
import type { Form } from '@/lib/hooks/usePoemState';

export interface Ghost { index: number; text: string } // text＝完整句（续尾时含已打部分，灰字只浮尾巴）

export function useGhostSuggest(
  ctx: {
    lines: string[];
    form: Form;
    cipaiId: string | null;
    book: 'pingshui' | 'cilin' | 'xinyun';
    styleIds: string[]; // 荐法已采纳的诗风/参考才进 prompt（不静默注入）
    refIds: string[];
    variant?: string | null; // 绝/律五七变体（定目标字数）
    typing?: GhostTyping | null; // 打字现场（未落盘草稿）：有则半句续尾，无则空行整句
  },
  onCommit: (index: number, text: string) => void,
  enabled = true,
): { ghost: Ghost | null; dismiss: () => void; accept: () => void } {
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  // 内容键：任何诗稿/打字现场/荐法改动都作废旧灰字并重算（随写随正）
  const key = JSON.stringify([ctx.lines, ctx.form, ctx.cipaiId, ctx.book, ctx.styleIds, ctx.refIds, ctx.variant, ctx.typing]);

  useEffect(() => {
    setGhost(null);
    if (!enabled) return;
    const c = ctxRef.current;
    const target = ghostTarget(c.lines, c.typing ?? null);
    if (!target) return;
    const ac = new AbortController();
    const t = setTimeout(() => {
      // 收句：空行整句直取；续尾必须接在已打字后（接不上/没得续不浮）
      const settle = (raw: unknown) => {
        const line = typeof raw === 'string' ? raw.trim() : '';
        if (!line) return;
        if (target.prefix && !ghostSuffix(line, target.prefix)) return;
        setGhost({ index: target.index, text: line });
      };
      if (target.prefix) {
        fetch('/api/complete', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            lines: c.lines, form: c.form, cipaiId: c.cipaiId ?? undefined, index: target.index,
            prefix: target.prefix, book: c.book,
            targetLen: lineTargetLen(c.form, c.cipaiId ?? undefined, target.index, c.variant),
          }),
          signal: ac.signal,
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { candidates?: { line: string }[] } | null) => settle(d?.candidates?.[0]?.line))
          .catch(() => { /* 静默：无建议 */ });
      } else {
        fetch('/api/suggest', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            lines: c.lines, form: c.form, cipaiId: c.cipaiId ?? undefined, book: c.book,
            styleIds: c.styleIds, refIds: c.refIds, variant: c.variant ?? undefined,
          }),
          signal: ac.signal,
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { suggestion?: { line: string } | null } | null) => settle(d?.suggestion?.line))
          .catch(() => { /* 静默：无建议 */ });
      }
    }, 600);
    return () => { clearTimeout(t); ac.abort(); };
  }, [key, enabled]);

  const dismiss = useCallback(() => setGhost(null), []);
  const accept = useCallback(() => {
    if (!ghost) return;
    commitRef.current(ghost.index, ghost.text);
    setGhost(null);
  }, [ghost]);

  // 键盘：灰字可见时 Tab/→ 采纳、Esc 清除（→ 不抢输入框光标）
  useEffect(() => {
    if (!ghost) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setGhost(null); return; }
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); accept(); return; }
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.isContentEditable);
      if (e.key === 'ArrowRight' && !typing) { e.preventDefault(); accept(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [ghost, accept]);

  return { ghost, dismiss, accept };
}
