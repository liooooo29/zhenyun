'use client';
// components/editor/VersionTrail.tsx
// 改笔史（句级回退）：最近改笔一览，「回此笔」把该行复原到动笔前（同行更晚的笔一并撤销）
import type { VersionOp } from '@/lib/poem/versions';

export default function VersionTrail({ versions, onRevert }: {
  versions: VersionOp[];
  onRevert: (at: number) => void;
}) {
  const recent = [...versions].reverse().slice(0, 8);
  return (
    <div className="version-trail" aria-label="改笔史">
      <div className="version-head">改笔 · {versions.length}</div>
      {recent.map((v, k) => (
        <div key={`${v.at}-${k}`} className="version-row">
          <span className="version-no">第 {v.index + 1} 句</span>
          <span className="version-diff" title={v.before ? `原句：${v.before}` : '原句（空）'}>
            <s>{v.before || '（空）'}</s> → <b>{v.after}</b>
          </span>
          <button
            className="mode-link !text-xs"
            onClick={() => onRevert(v.at)}
            title={`回此笔：第 ${v.index + 1} 句复原为「${v.before || '（空）'}」`}
          >
            回此笔
          </button>
        </div>
      ))}
    </div>
  );
}
