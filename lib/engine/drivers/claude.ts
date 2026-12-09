// lib/engine/drivers/claude.ts
// Claude Code CLI 驱动：claude -p <prompt> --output-format stream-json --verbose
// （实测：--print 模式下 stream-json 必须配 --verbose；result 帧含最终完整文本）
//
// 裸配置 spawn（2026-11 实测）：默认会挂载本机全套装备（338 skills + 132 工具 + 5 MCP），
// 作诗这类纯补全任务被拖出 2–20 倍的长思考与混沌方差。引擎是纯文本补全，用专用空配置
// 目录 + 空 MCP 隔离之；交互式 claude 不受影响。
// 认证＝引擎专用配置目录里的登录态（selfcheck 引导 claude auth login），或 env 继承的
// ANTHROPIC_API_KEY；探测 probeAuth 与 spawn 同一口径。生成消耗该登录的套餐内用量额度。
//
// 契约备忘（2026-11 官方文档核实）：
// · --bare 是官方推荐的脚本/SDK 模式，未来将成为 -p 的默认——但 bare 不走订阅登录（仅认
//   ANTHROPIC_API_KEY）。届时若生成突然报未登录：显式保持非 bare（当前不加 --bare 即是），勿盲跟新默认。
// · usage（result 帧捕获）是 CLI 报告值：thinking 为估算（≈）、costUsd 为 CLI 计价，仅作参考账单。
//
// 超时＝空闲窗（idle）：帧还在流就不杀（思考帧 ~13 帧/秒也算活）；静默超过 timeoutMs 才终止。
// 硬顶由 queue.ts 的入队超时兜底。
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { applyFrame, emptyFrameState, buildCloseError, type EngineUsage } from './frames.ts';
import { ENGINE_CONFIG_DIR_REL } from '../selfcheck.ts';

// argv 拼装（一处决定）：model 传了才带 --model，不传＝跟随 CLI 默认
export function claudeArgs(prompt: string, model?: string): string[] {
  const args = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}'];
  if (model) args.push('--model', model);
  return args;
}

export interface ClaudeCall {
  text: string; // 累积流式文本（text_delta 拼接）
  parsed: unknown | null; // 从最终 result / 累积文本 提取的 JSON（可能为 null）
  usage: EngineUsage | null; // 用量账单（result 帧捕获；思考量为 CLI 估算 ≈）
}

export function runClaude(
  claudePath: string,
  prompt: string,
  opts: {
    timeoutMs: number; // 空闲窗：多久无任何输出帧算挂死
    signal?: AbortSignal;
    model?: string; // 指定模型（透传 --model）；空＝跟随 CLI 默认
    onPartial?: (text: string) => void;
    onThink?: (tokens: number) => void; // 思考流实时进度（估算 token 数）
  },
): Promise<ClaudeCall> {
  return new Promise((resolve, reject) => {
    const dir = engineConfigDir();
    const child = spawn(
      claudePath,
      claudeArgs(prompt, opts.model),
      { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, CLAUDE_CONFIG_DIR: dir } },
    );
    const state = emptyFrameState();
    let buf = '';
    let stderrTail = '';
    let settled = false;
    let idleKilled = false;

    // 空闲窗：任何输出帧（含思考帧）都算活，重置处决倒计时
    let timer = setTimeout(kill, opts.timeoutMs);
    let killTimer: ReturnType<typeof setTimeout> | null = null;
    function kill() {
      idleKilled = true;
      child.kill('SIGTERM');
      killTimer = setTimeout(() => child.kill('SIGKILL'), 5_000);
    }
    function poke() {
      clearTimeout(timer);
      timer = setTimeout(kill, opts.timeoutMs);
    }

    const onAbort = () => { child.kill('SIGTERM'); };
    opts.signal?.addEventListener('abort', onAbort, { once: true });

    child.stdout.on('data', (chunk: Buffer) => {
      poke();
      buf += chunk.toString('utf8');
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const raw = buf.slice(0, idx); buf = buf.slice(idx + 1);
        if (!raw.trim()) continue;
        let ev: Record<string, unknown>;
        try { ev = JSON.parse(raw); } catch { continue; }
        applyFrame(ev, state, opts.onPartial, opts.onThink);
      }
    });
    // stderr 静默收尾（避免 CLI 警告打扰用户），失败时尾巴进错误消息——诊断不再黑盒
    child.stderr.on('data', (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString('utf8')).slice(-2000);
    });
    child.on('error', (err) => {
      clearTimeout(timer); if (killTimer) clearTimeout(killTimer);
      if (!settled) { settled = true; reject(new Error(`claude 启动失败：${err.message}`)); }
    });
    child.on('close', (code) => {
      clearTimeout(timer); if (killTimer) clearTimeout(killTimer);
      if (settled) return;
      settled = true;
      let acc = state.acc;
      const hasOutput = !!(acc || state.finalText);
      const err = buildCloseError({
        code,
        idleKilled,
        aborted: opts.signal?.aborted ?? false,
        hasOutput,
        stderrTail,
      });
      if (err) { reject(err); return; }
      if (acc.endsWith('\n')) acc = acc.slice(0, -1);
      // 优先 final result；失败则从累积文本提取
      const text = state.finalText ?? acc;
      resolve({ text, parsed: safeParse(text), usage: state.usage });
      opts.signal?.removeEventListener('abort', onAbort);
    });
  });
}

// 引擎专用配置目录：与用户交互环境完全隔离（skills/plugins/hooks 一概不带）。
// 路径常量在 selfcheck.ts（纯词汇表，客户端可引用）；探测（detect probeAuth）与登录引导同吃这一个决定。
export function engineConfigDir(): string {
  const dir = join(homedir(), ENGINE_CONFIG_DIR_REL);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function safeParse(text: string): unknown | null {
  try {
    const t = text.trim();
    if (!t) return null;
    return JSON.parse(t);
  } catch {
    return null;
  }
}
