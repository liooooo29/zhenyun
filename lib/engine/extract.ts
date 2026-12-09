// lib/engine/extract.ts
// JSON 契约解析：直接 parse → 失败则取首个平衡花括号块 → 仍失败返回 null（由调用方兜底）
export function extractJson(text: string | null | undefined): unknown | null {
  if (!text) return null;
  const t = text.trim();
  try {
    return JSON.parse(t);
  } catch { /* 继续 */ }
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start >= 0 && end > start) {
    const block = t.slice(start, end + 1);
    try {
      return JSON.parse(block);
    } catch { /* 继续 */ }
  }
  const s2 = t.indexOf('[');
  const e2 = t.lastIndexOf(']');
  if (s2 >= 0 && e2 > s2) {
    try {
      return JSON.parse(t.slice(s2, e2 + 1));
    } catch { /* 继续 */ }
  }
  return null;
}

/** 从解析结果（或兜底文本）提取 行数组 */
export function pickLines(parsed: unknown, fromText?: string): string[] | null {
  if (parsed && typeof parsed === 'object') {
    const o = parsed as Record<string, unknown>;
    for (const key of ['lines', 'poem', 'text', 'content']) {
      const v = o[key];
      if (Array.isArray(v)) {
        const arr = v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
        if (arr.length > 0) return arr;
      }
      if (typeof v === 'string' && v.includes('\n')) {
        const arr = v.split('\n').map((s) => s.trim()).filter((s) => s.length > 0);
        if (arr.length > 0) return arr;
      }
    }
  }
  if (fromText) {
    const arr = fromText.split('\n').map((s) => s.trim().replace(/^\d+[.、）)]?\s*/, ''))
      .filter((s) => s.length > 0 && !/^[{\[“"]/.test(s));
    if (arr.length > 0) return arr;
  }
  return null;
}

/** 落句合并：每闭合一句立刻落纸；整包解析成功时以整包为准（曾三处重复，归一于此） */
export function landedLines(text: string | null | undefined): string[] {
  const inc = pickLinesIncremental(text);
  const full = pickLines(extractJson(text));
  const lines = full && full.length >= inc.lines.length ? full : inc.lines;
  return lines.filter((l) => l.trim().length > 0);
}

/** 流式增量提句：JSON 未闭合也能取出 lines/poem 数组里已闭合的串，尾串未闭合即「正在写的半句」 */
export function pickLinesIncremental(text: string | null | undefined): { lines: string[]; tail: string } {
  if (!text) return { lines: [], tail: '' };
  const m = /"(?:lines|poem)"\s*:\s*\[/.exec(text);
  if (!m) return { lines: [], tail: '' };
  const start = m.index + m[0].length;
  const close = text.indexOf(']', start); // 数组闭合后不再看后面字段
  const region = close >= 0 ? text.slice(start, close) : text.slice(start);

  const lines: string[] = [];
  let tail = '';
  let i = 0;
  while (i < region.length) {
    if (region[i] !== '"') { i++; continue; }
    // 扫一个 JSON 串的边界（处理转义）：闭合→入行；未闭合→尾串（正在写的半句）
    let j = i + 1, esc = false, closed = false;
    for (; j < region.length; j++) {
      const c = region[j];
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (c === '"') { closed = true; break; }
    }
    if (closed) {
      const raw = region.slice(i, j + 1);
      let inner = raw;
      try { inner = JSON.parse(raw) as string; } catch { inner = raw.slice(1, -1); }
      if (inner.trim().length > 0) lines.push(inner);
      i = j + 1;
    } else {
      tail = region.slice(i + 1).replace(/\\$/, '');
      break;
    }
  }
  return { lines, tail };
}

/** 从解析结果提取 3 候选（line 字段） */
export function pickCandidates(parsed: unknown, fallback?: string[]): { line: string; intent?: string }[] {
  if (parsed && typeof parsed === 'object') {
    const o = parsed as Record<string, unknown>;
    const src = Array.isArray(o.candidates)
      ? (o.candidates as unknown[])
      : Array.isArray(o.lines) ? (o.lines as unknown[]) : null;
    if (src) {
      const out: { line: string; intent?: string }[] = [];
      for (const c of src) {
        if (typeof c === 'string' && c.trim()) { out.push({ line: c }); continue; }
        if (c && typeof c === 'object') {
          const cc = c as Record<string, unknown>;
          if (typeof cc.line === 'string' && cc.line.trim()) out.push({ line: cc.line, intent: typeof cc.intent === 'string' ? cc.intent : undefined });
        }
      }
      if (out.length > 0) return out.slice(0, 3);
    }
  }
  return (fallback ?? []).filter((line) => line.trim()).slice(0, 3).map((line) => ({ line }));
}