// lib/engine/drivers/codex.ts
// Codex CLI 驱动：codex exec --json -（stdin 喂 prompt）
// 输出 JSON：{ messages: [...] }，取最后一个 assistant 的 text 内容；
// 解析失败则原样返回，交由 extract 兜底
import { spawn } from 'node:child_process';

// argv 拼装（一处决定）：model 传了才带 -m，不传＝跟随 CLI 默认
export function codexArgs(model?: string): string[] {
  return model ? ['exec', '--json', '-m', model, '-'] : ['exec', '--json', '-'];
}

export interface CodexCall { text: string; parsed: unknown | null }

export function runCodex(
  codexPath: string,
  prompt: string,
  opts: { timeoutMs: number; signal?: AbortSignal; model?: string }, // model：透传 -m；空＝跟随 CLI 默认
): Promise<CodexCall> {
  return new Promise((resolve, reject) => {
    const child = spawn(codexPath, codexArgs(opts.model), { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let settled = false;
    const timer = setTimeout(() => child.kill('SIGTERM'), opts.timeoutMs);
    const killTimer = setTimeout(() => child.kill('SIGKILL'), opts.timeoutMs + 5000 + 20000);
    const onAbort = () => child.kill('SIGTERM');
    opts.signal?.addEventListener('abort', onAbort, { once: true });

    child.stdout.on('data', (c: Buffer) => { stdout += c.toString('utf8'); });
    child.stderr.on('data', () => {});
    child.on('error', (err) => {
      clearTimeout(timer); clearTimeout(killTimer);
      if (!settled) { settled = true; reject(new Error(`codex 启动失败：${err.message}`)); }
    });
    child.stdin.on('error', () => {});
    child.stdin.write(prompt);
    child.stdin.end();
    child.on('close', (code) => {
      clearTimeout(timer); clearTimeout(killTimer);
      if (settled) return;
      settled = true;
      if (code === null && !stdout.trim()) {
        reject(new Error('codex 被中断（无输出）'));
        return;
      }
      const parsed = tryParseCodex(stdout);
      const text = parsed?.text ?? stdout;
      resolve({ text, parsed: parsed?.json ?? null });
      opts.signal?.removeEventListener('abort', onAbort);
    });
  });
}

function tryParseCodex(stdout: string): { text: string; json: unknown } | null {
  try {
    const root = JSON.parse(stdout);
    const msgs = Array.isArray((root as Record<string, unknown>).messages)
      ? (root as Record<string, unknown>).messages as Record<string, unknown>[]
      : null;
    if (msgs) {
      const last = [...msgs].reverse().find((m) => m.role === 'assistant');
      if (last) {
        const c = last.content;
        if (typeof c === 'string' && c.trim()) return { text: c, json: root };
        if (Array.isArray(c)) {
          const t = c.filter((x): x is Record<string, unknown> => typeof x === 'object')
            .map((x) => (x as Record<string, unknown>).text).filter((x): x is string => typeof x === 'string')
            .join('');
          if (t.trim()) return { text: t, json: root };
        }
      }
    }
    return { text: '', json: root };
  } catch {
    return null;
  }
}