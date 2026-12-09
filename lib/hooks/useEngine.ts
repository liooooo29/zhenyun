'use client';
// lib/hooks/useEngine.ts
// /api/* 调用封装：生成（SSE 流式）、判定、校验、引擎自检
import { useCallback, useEffect, useState } from 'react';
import type { Form } from './usePoemState';

export interface EngineStatus {
  claude: import('@/lib/engine/selfcheck').EngineState;
  codex: import('@/lib/engine/selfcheck').EngineState;
  busy: boolean;
  hint?: string;
}

export interface GenResult {
  title: string;
  lines: string[];
  engine: string;
  check: unknown | null;
  usage: import('@/lib/engine/drivers/frames').EngineUsage | null; // 用量账单（详情卡「量·用量」）
}

/** 生成整首：SSE 逐帧回调文本增量与思考进度；resolve 返回产物 */
export async function generatePoem(
  body: { form: Form; cipaiId?: string | null; title?: string; styleIds?: string[]; refIds?: string[]; extra?: string; book?: string; model?: string },
  onDelta: (text: string) => void,
  onThink?: (tokens: number) => void,
): Promise<GenResult> {
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) throw new Error(`生成请求失败（${res.status}）`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let text = '';
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const frame = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      if (!frame.startsWith('data: ')) continue;
      let ev: { type: string; text?: string; tokens?: number; error?: string; title?: string; lines?: string[]; engine?: string; check?: unknown; usage?: GenResult['usage'] };
      try { ev = JSON.parse(frame.slice(6)); } catch { continue; }
      if (ev.type === 'delta' && ev.text) {
        text += ev.text;
        onDelta(text);
      } else if (ev.type === 'think' && typeof ev.tokens === 'number') {
        onThink?.(ev.tokens);
      } else if (ev.type === 'done') {
        return { title: ev.title ?? '', lines: ev.lines ?? [], engine: ev.engine ?? '', check: ev.check ?? null, usage: ev.usage ?? null };
      } else if (ev.type === 'error') {
        throw new Error(ev.error ?? '生成失败');
      }
    }
  }
  throw new Error('连接中断，生成未完成');
}

// L2 体裁判定（L1 未命中时）：form + 判词 + 置信度
export async function judgeForm(body: { text: string; model?: string }): Promise<{
  form: Form; cipaiId: string | null; confidence: 'high' | 'low'; reason: string; engine: string;
}> {
  const res = await fetch('/api/judge', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => null) as { error?: string } | null;
    throw new Error(d?.error || '判定请求失败');
  }
  return res.json();
}

export interface CheckLine { index: number; isRhyme: boolean; endChar: string; groupName: string | null; status: string; note?: string }
/** 校验结果（/api/rhyme 全量）：行判 + 合韵候选字集（出韵换字用） */
export interface RhymeResult {
  book: string;
  bookName: string;
  demo: boolean;
  lines: CheckLine[];
  rhymeWords: string[];
  sets: Record<number, string[]>;
  note?: string;
}
export async function checkRhyme(body: {
  lines: string[]; form: Form; cipaiId?: string | null; book?: string; loneGoose?: 'off' | 'out' | 'in';
}): Promise<RhymeResult> {
  const res = await fetch('/api/rhyme', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('校验请求失败');
  return res.json();
}

export function useEngineStatus() {
  const [status, setStatus] = useState<EngineStatus>({ claude: 'missing', codex: 'missing', busy: false });
  // fresh=true（「重新检测」）→ /api/health?fresh=1 服务端清缓存真重探
  const refresh = useCallback((fresh = false) => {
    fetch(fresh ? '/api/health?fresh=1' : '/api/health')
      .then((r) => r.json())
      .then((d: { engines?: { claude?: { state?: EngineStatus['claude'] }; codex?: { state?: EngineStatus['codex'] } }; busy?: boolean }) =>
        setStatus({
          claude: d.engines?.claude?.state ?? 'missing',
          codex: d.engines?.codex?.state ?? 'missing',
          busy: !!d.busy,
        }),
      )
      // 请求失败≠未安装：保持上次状态，不误报「未检测」
      .catch(() => {});
  }, []);
  useEffect(() => { refresh(); const t = setInterval(() => refresh(), 15_000); return () => clearInterval(t); }, [refresh]);
  return { status, refresh };
}