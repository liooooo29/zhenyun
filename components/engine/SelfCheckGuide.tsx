'use client';
// components/engine/SelfCheckGuide.tsx
// 自检向导（PRD §10 首条）：CLI 检测结果 + 安装/登录引导 + 生成禁用解释。
// 不装 CLI 也能进主界面——只禁生成入口（Hero「写」/「生成整首草稿」），编辑与格律校验照常。
import { selfcheckRows, blockedReason, BILLING_NOTE, type EnginesState } from '@/lib/engine/selfcheck';

export default function SelfCheckGuide({ state, onRefresh }: { state: EnginesState; onRefresh: () => void }) {
  const rows = selfcheckRows(state);
  return (
    <section className="warn-banner px-4 py-2.5 text-xs tracking-[0.08em]" aria-label="自检向导">
      <div className="mx-auto max-w-[52rem] text-left leading-relaxed">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <b>自检向导</b>
          <span>{blockedReason(state)}</span>
          <button onClick={onRefresh} className="mode-link !ml-auto !text-xs" title="重新检测本机 CLI">
            重新检测
          </button>
        </div>
        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.id}>
              <span>
                {r.name}：<b>{r.label}</b>
              </span>
              {r.steps.length > 0 && (
                <ol className="mt-0.5 list-decimal pl-4 opacity-80">
                  {r.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
        <p className="mt-1.5 opacity-70">{BILLING_NOTE}</p>
      </div>
    </section>
  );
}
