// lib/poem/versions.ts
// 句级改笔史：纯函数（记录/回退裁剪），usePoemState 消费、smoke 单测
// 回退语义：复原该笔的行到 before；裁掉本笔 + 同行更晚的笔（保持栈自洽），他行的笔不动
export interface VersionOp { index: number; before: string; after: string; at: number }

export const VERSION_CAP = 50;

/** 记一笔改笔（上限 50，滚出最旧） */
export function recordOp(versions: VersionOp[], op: VersionOp): VersionOp[] {
  return [...versions, op].slice(-VERSION_CAP);
}

/** 回此笔：{ 行号, 复原文本, 裁剪后的改笔史 }；at 不存在 → null */
export function revertOp(versions: VersionOp[], at: number): { index: number; before: string; versions: VersionOp[] } | null {
  const idx = versions.findIndex((v) => v.at === at);
  if (idx < 0) return null;
  const op = versions[idx];
  return {
    index: op.index,
    before: op.before,
    versions: versions.filter((v, k) => k !== idx && !(k > idx && v.index === op.index)),
  };
}
