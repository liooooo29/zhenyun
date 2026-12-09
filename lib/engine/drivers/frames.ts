// lib/engine/drivers/frames.ts
// claude CLI stream-json 帧解析（纯函数）：文本累积 / 思考进度 / 用量账单 + 关闭错误分类
// 重试契约：错误消息含「退出码」＝CLI 报真实退出码（瞬时故障，useSession 可重试一次）；
// 空闲超时/取消是我们自己的决定，消息不得含「退出码」——两边注释互指，勿单改一处

export interface EngineUsage {
  input: number;       // 输入 token
  output: number;      // 输出 token（网关不拆思考，含在内）
  costUsd: number;
  durationMs: number;
  thinkingEst: number; // CLI 思考估算（≈，网关 usage.thinkingTokens 恒为 0）
}

export interface FrameState {
  acc: string;
  finalText: string | null;
  thinkingEst: number;
  usage: EngineUsage | null;
}

export function emptyFrameState(): FrameState {
  return { acc: '', finalText: null, thinkingEst: 0, usage: null };
}

// 帧进状态出（单写者：驱动的读循环是唯一调用方）
export function applyFrame(
  ev: Record<string, unknown>,
  s: FrameState,
  onPartial?: (text: string) => void,
  onThink?: (tokens: number) => void,
): FrameState {
  if (ev.type === 'stream_event' && ev.event) {
    const e = ev.event as Record<string, unknown>;
    if (e.type === 'content_block_delta') {
      const delta = (e.delta ?? {}) as Record<string, unknown>;
      const d = (delta.delta ?? delta) as Record<string, unknown>;
      if (typeof d.text === 'string' && d.text) {
        s.acc += d.text;
        onPartial?.(s.acc);
      }
    }
  } else if (ev.type === 'assistant' && ev.message) {
    // 代理类 CLI（如本机 mimo 路由）不发 stream_event，直接发完整 message 帧；全量刷新
    const blocks = (ev.message as Record<string, unknown>).content as Record<string, unknown>[] | undefined;
    const txt = (blocks ?? [])
      .filter((b) => b.type === 'text' && typeof b.text === 'string')
      .map((b) => String(b.text))
      .join('');
    if (txt && txt !== s.acc) {
      s.acc = txt;
      onPartial?.(s.acc);
    }
  } else if (ev.type === 'system' && ev.subtype === 'thinking_tokens') {
    // 思考流（~13 帧/秒）：进度可见的唯一数据源；落正文前用户看到的就是它
    if (typeof ev.estimated_tokens === 'number') {
      s.thinkingEst = ev.estimated_tokens;
      onThink?.(s.thinkingEst);
    }
  } else if (ev.type === 'result') {
    const r = ev.result as unknown;
    const t = typeof r === 'string' ? r : (r as Record<string, unknown> | null | undefined)?.result;
    if (typeof t === 'string') s.finalText = t;
    const u = ev.usage as Record<string, unknown> | null | undefined;
    if (u && typeof u.input_tokens === 'number' && typeof u.output_tokens === 'number') {
      s.usage = {
        input: u.input_tokens,
        output: u.output_tokens,
        costUsd: typeof ev.total_cost_usd === 'number' ? ev.total_cost_usd : 0,
        durationMs: typeof ev.duration_ms === 'number' ? ev.duration_ms : 0,
        thinkingEst: s.thinkingEst,
      };
    }
  }
  return s;
}

// 关闭时刻的失败分类：null＝可接受（有输出即算成，代理类 CLI 可能非零退出但文本完整）
export function buildCloseError(c: {
  code: number | null;
  idleKilled: boolean;
  aborted: boolean;
  hasOutput: boolean;
  stderrTail: string;
}): Error | null {
  const tail = c.stderrTail.trim();
  const tailPart = tail ? `\nstderr 尾部：${tail.slice(-400)}` : '';
  if (c.hasOutput) return null; // 有输出即算成（代理类 CLI 可能非零退出但文本完整）
  if (c.aborted) return new Error('生成已取消');
  if (c.idleKilled) return new Error('引擎空闲超时（长时间无输出，已终止）');
  return new Error(`claude 退出码 ${c.code ?? 'SIGTERM'}（无输出）${tailPart}`);
}
