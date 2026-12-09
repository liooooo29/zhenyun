'use client';
// components/editor/Sidebar.tsx
// 侧栏即集子（intent-first 入口 v3）：斟韵 + ＋新作 + 近作倒序（点击载入）；空态「还没有旧作」
import { useCallback, useEffect, useState } from 'react';
import type { WorkLike } from '@/lib/hooks/useSession';

/** 近作一条：/api/save 的载荷面（subject 为「题」全文，旧档没有则退用 title） */
export type WorkItem = WorkLike & { updatedAt: number };

const FORM_LABEL: Record<string, string> = {
  jueju: '七绝',
  lvshi: '七律',
  ci: '词',
  modern: '现代诗',
};

function fmtDate(ts: number) {
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export default function Sidebar({
  currentId, onLoad, onNew,
}: {
  currentId: string | null;
  onLoad: (w: WorkItem) => void;
  onNew: () => void;
}) {
  const [works, setWorks] = useState<WorkItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => {
    fetch('/api/save')
      .then((r) => (r.ok ? r.json() : { works: [] }))
      .then((d: { works?: WorkItem[] }) => setWorks(d.works ?? []))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    refresh();
    const on = () => refresh();
    window.addEventListener('works:changed', on);
    return () => window.removeEventListener('works:changed', on);
  }, [refresh]);

  return (
    <aside className="side paper-grain" aria-label="近作">
      <div className="side-head">
        <div className="side-brand">
          <div className="side-logo">斟韵</div>
          <b className="side-seal side-seal-top" aria-hidden>斟韵</b>
        </div>
        <div className="side-tag">斟酌之间 · 诗意自成</div>
      </div>
      <button className="btn-stamp side-new" onClick={onNew} title="开一篇新的">
        ＋新作
      </button>
      <div className="side-sec"><span>近 作</span></div>
      <ul className="side-works">
        {!loaded && <li className="side-empty">…</li>}
        {loaded && works.length === 0 && (
          <li className="side-empty">
            还没有旧作
            <small>写下的每一首，自动收在这里</small>
          </li>
        )}
        {works.map((w) => (
          <li key={w.id}>
            <button
              onClick={() => onLoad(w)}
              className={`side-work${w.id === currentId ? ' on' : ''}`}
              title={`${w.title || '未题'} · ${w.variant ?? FORM_LABEL[w.form] ?? ''} · ${fmtDate(w.updatedAt)}`}
            >
              <span className="side-work-t">{w.title || '未题'}</span>
              <span className="side-work-m">{w.variant ?? FORM_LABEL[w.form] ?? ''} · {fmtDate(w.updatedAt)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="side-foot">
        <span>共 {works.length} 篇 · 自动收好</span>
      </div>
    </aside>
  );
}
