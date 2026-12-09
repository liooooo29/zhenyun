'use client';
// components/editor/FlowStrip.tsx
// 生成流程条：定题 → 定法 → 落笔 → 校韵，一次只显当前段——主行给描述，其余收成痕迹小标。
// 只演真实事件（状态与展示注都来自 flowStages 单一决策，主行由 focusOf 挑），一步不问、不弹确认。
import { useEffect, useState } from 'react';
import { flowStages, focusOf, type FlowInput, type StageState } from '@/lib/flow/stages';

// 痕迹小标的字形：成 ✓ 走 ● 待 ○ 败 ✕（悬停小标还能看该段注文）
const MARK: Record<StageState, string> = { done: '✓', active: '●', pending: '○', failed: '✕' };

export default function FlowStrip({ makeInput }: { makeInput: () => FlowInput }) {
  // 秒针：仅流式中走字（落成后 elapsedSec 由 endedAt 定格，不再走）
  const [, setTick] = useState(0);
  const input = makeInput();
  useEffect(() => {
    if (!input.streaming) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.streaming]);

  const stages = flowStages(input);
  const focus = focusOf(stages);

  return (
    <div className="border-t border-[var(--line)]/60 pt-2" role="status" aria-label="生成流程">
      {/* 主行：当前段 · 注（一次只显一段的描述） */}
      <div className={`flex items-baseline gap-1.5 text-sm ${focus.state === 'failed' ? 'text-[var(--bad)]' : ''}`}>
        <span className="shrink-0 tracking-[0.16em] text-[var(--accent)]">{focus.label}</span>
        <span aria-hidden className="shrink-0 opacity-50">·</span>
        <span className="min-w-0 truncate opacity-80" title={focus.note}>
          {focus.note}
        </span>
      </div>
      {/* 痕迹行：四段小标（成 ✓ 走 ● 待 ○ 败 ✕），悬停看注文 */}
      <div className="mt-1 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-xs">
        {stages.map((s) => (
          <span key={s.key} className="flex items-baseline gap-1.5" title={s.note}>
            <i
              aria-hidden
              className={`not-italic ${
                s.state === 'failed' ? 'text-[var(--bad)]'
                : s.state === 'pending' ? 'text-[var(--line)]'
                : 'text-[var(--accent)]'
              } ${s.state === 'active' ? 'animate-pulse' : ''}`}
            >
              {MARK[s.state]}
            </i>
            <span className={`shrink-0 tracking-[0.16em] ${s.state === 'pending' ? 'opacity-50' : 'opacity-80'}`}>
              {s.label}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
