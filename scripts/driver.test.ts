// scripts/driver.test.ts
// 驱动纯逻辑（红→绿）：stream-json 帧解析（文本/思考/用量）+ 关闭错误分类（重试契约）
// 帧样本取自本机真实捕获（mimo 网关经 claude CLI stream-json）
import { describe, expect, it } from 'bun:test';
import { applyFrame, emptyFrameState, buildCloseError, type EngineUsage } from '../lib/engine/drivers/frames.ts';
import { claudeArgs } from '../lib/engine/drivers/claude.ts';
import { codexArgs } from '../lib/engine/drivers/codex.ts';

describe('CLI 参数拼装（model 透传：传了才带 flag，不传＝跟随 CLI 默认）', () => {
  it('claude：指定 model 带 --model <id>', () => {
    const args = claudeArgs('prompt', 'claude-opus-5-5');
    expect(args).toContain('--model');
    expect(args[args.indexOf('--model') + 1]).toBe('claude-opus-5-5');
  });

  it('claude：不指定 model 不带 --model', () => {
    expect(claudeArgs('prompt')).not.toContain('--model');
  });

  it('codex：指定 model 带 -m <id>', () => {
    const args = codexArgs('gpt-6.1-codex');
    expect(args).toContain('-m');
    expect(args[args.indexOf('-m') + 1]).toBe('gpt-6.1-codex');
  });

  it('codex：不指定 model 不带 -m', () => {
    expect(codexArgs()).not.toContain('-m');
  });
});

describe('stream-json 帧解析', () => {
  it('text_delta 累积文本并回调全量', () => {
    let seen = '';
    let s = emptyFrameState();
    s = applyFrame({ type: 'stream_event', event: { type: 'content_block_delta', delta: { delta: { text: '大漠' } } } }, s, (t) => { seen = t; });
    s = applyFrame({ type: 'stream_event', event: { type: 'content_block_delta', delta: { delta: { text: '风高' } } } }, s, (t) => { seen = t; });
    expect(s.acc).toBe('大漠风高');
    expect(seen).toBe('大漠风高');
  });

  it('assistant 全文帧整帧刷新（代理类 CLI 的行为）', () => {
    let seen = '';
    let s = emptyFrameState();
    s = applyFrame({ type: 'assistant', message: { content: [{ type: 'text', text: '{"title":"塞上' }] } }, s, (t) => { seen = t; });
    s = applyFrame({ type: 'assistant', message: { content: [{ type: 'text', text: '{"title":"塞上月夜"}' }] } }, s, (t) => { seen = t; });
    expect(s.acc).toBe('{"title":"塞上月夜"}');
    expect(seen).toBe('{"title":"塞上月夜"}');
  });

  it('thinking_tokens 帧累计思考估算并实时回调（进度可见的唯一数据源）', () => {
    const seen: number[] = [];
    let s = emptyFrameState();
    s = applyFrame({ type: 'system', subtype: 'thinking_tokens', estimated_tokens: 338 }, s, undefined, (n) => seen.push(n));
    s = applyFrame({ type: 'system', subtype: 'thinking_tokens', estimated_tokens: 1481 }, s, undefined, (n) => seen.push(n));
    expect(s.thinkingEst).toBe(1481);
    expect(seen).toEqual([338, 1481]);
  });

  it('result 帧取最终文本（字符串形态）', () => {
    const s = applyFrame({ type: 'result', result: '{"title":"x"}' }, emptyFrameState());
    expect(s.finalText).toBe('{"title":"x"}');
  });

  it('result 帧取最终文本（{result} 嵌套形态）', () => {
    const s = applyFrame({ type: 'result', result: { result: '{"title":"y"}' } }, emptyFrameState());
    expect(s.finalText).toBe('{"title":"y"}');
  });

  it('result 帧捕获用量（usage + total_cost_usd + duration_ms），思考估算随行', () => {
    let s = emptyFrameState();
    s = applyFrame({ type: 'system', subtype: 'thinking_tokens', estimated_tokens: 12609 }, s);
    s = applyFrame({
      type: 'result', result: 'x',
      usage: { input_tokens: 11717, output_tokens: 17012 },
      total_cost_usd: 0.491928, duration_ms: 427989,
    }, s);
    expect(s.usage).toEqual({
      input: 11717, output: 17012, costUsd: 0.491928, durationMs: 427989, thinkingEst: 12609,
    } as EngineUsage);
  });

  it('无用量字段的 result 不造账', () => {
    const s = applyFrame({ type: 'result', result: 'x' }, emptyFrameState());
    expect(s.usage).toBeNull();
  });
});

describe('关闭错误分类（useSession 的重试契约：仅含「退出码」可重试）', () => {
  it('空闲超时（我们杀的）不带「退出码」——不重试', () => {
    const e = buildCloseError({ code: null, idleKilled: true, aborted: false, hasOutput: false, stderrTail: '' });
    expect(e!.message).toContain('空闲超时');
    expect(e!.message).not.toContain('退出码');
  });

  it('用户取消不重试', () => {
    const e = buildCloseError({ code: null, idleKilled: false, aborted: true, hasOutput: false, stderrTail: '' });
    expect(e!.message).toContain('取消');
    expect(e!.message).not.toContain('退出码');
  });

  it('真实退出码（无输出）保留「退出码」——可重试', () => {
    const e = buildCloseError({ code: 1, idleKilled: false, aborted: false, hasOutput: false, stderrTail: 'boom' });
    expect(e!.message).toContain('退出码 1');
    expect(e!.message).toContain('boom'); // stderr 尾巴进错误（诊断不再黑盒）
  });

  it('非零退出但已有输出不算失败（代理类 CLI 的怪癖）', () => {
    expect(buildCloseError({ code: 1, idleKilled: false, aborted: false, hasOutput: true, stderrTail: '' })).toBeNull();
  });

  it('正常退出无输出＝失败并如实报码', () => {
    const e = buildCloseError({ code: 0, idleKilled: false, aborted: false, hasOutput: false, stderrTail: '' });
    expect(e!.message).toContain('退出码 0');
  });
});
