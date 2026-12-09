'use client';
// components/editor/ActsBar.tsx
// 动作条：〔用这稿〕〔再作〕〔详情〕——机器后台只有一个入口：详情（直呼其名，不藏在⋯里）。
// 近作只在侧栏一处（侧栏即集子），此处不再重复。
import { useCallback, useState } from 'react';
import type { Draft } from '@/lib/flow/drafts';
import { cipaiNameOf, faNoteOf, formLabel as formLabelOf, type FormKey } from '@/lib/flow/settings';
import { clockOf, usageNoteOf } from '@/lib/flow/stages';
import { getRef } from '@/lib/styles/recommend';
import { getShifeng } from '@/lib/styles/shifeng';

function refName(id: string): string {
  const r = getRef(id);
  if (!r) return id;
  return r.author ? `${r.author}《${r.title}》` : `《${r.title}》`;
}

export default function ActsBar({
  draft, kept, onKeep, onAgain, onRetry,
}: {
  draft: Draft;
  kept: boolean;
  onKeep: () => void;
  onAgain: () => void;
  onRetry: () => void;
}) {
  const [detail, setDetail] = useState(false);

  const formLabel = formLabelOf(draft.key as FormKey, cipaiNameOf(draft.cipaiId));
  const elapsedSec = draft.startedAt
    ? Math.max(0, Math.floor(((draft.endedAt ?? Date.now()) - draft.startedAt) / 1000))
    : 0;
  const usageNote = usageNoteOf(draft.usage);
  const rec = `这一稿${faNoteOf(draft.key, draft.styleIds[0] ?? null, draft.refIds[0] ?? null)}。`;

  return (
    <div className="acts-wrap">
      <div className="acts">
        {draft.status === 'done' && (
          <button className="btn-stamp" onClick={onKeep} disabled={kept}>
            {kept ? '已留下' : '用这稿'}
          </button>
        )}
        {draft.status === 'error' && (
          <button className="btn-stamp" onClick={onRetry}>再试</button>
        )}
        <button className="chip-paper" onClick={onAgain}>再作</button>
        <span className="grow" />
        <button className="mode-link" onClick={() => setDetail(true)}>详情</button>
      </div>

      {detail && (
        <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) setDetail(false); }}>
          <div className="sheet-card" role="dialog" aria-label="详情">
            <h3>详情</h3>
            <div className="rec">{rec}</div>
            <dl>
              <dt>主题</dt><dd>{draft.subject || '（空）'}</dd>
              <dt>体裁</dt><dd>{formLabel}</dd>
              <dt>诗风</dt><dd>{draft.styleIds[0] ? getShifeng(draft.styleIds[0])?.name ?? draft.styleIds[0] : '直抒胸臆（不注入）'}</dd>
              <dt>参考</dt><dd>{draft.refIds[0] ? refName(draft.refIds[0]) : '（不注入）'}</dd>
              <dt>韵</dt><dd>{draft.form === 'modern' ? '现代诗 · 不校韵' : draft.rhymeNote ?? '校韵中'}</dd>
              <dt>用时</dt><dd>{clockOf(elapsedSec)}</dd>
              {usageNote && (<><dt>用量</dt><dd>{usageNote}</dd></>)}
            </dl>
            <div className="close-row"><button className="chip-paper" onClick={() => setDetail(false)}>合上</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
