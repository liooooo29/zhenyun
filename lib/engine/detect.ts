// lib/engine/detect.ts
// CLI 探测：claude / codex（进程内缓存，clearDetectCache 显式失效）
// dev server 进程 PATH 常不含用户安装目录（~/.local/bin、nvm…）→ which 之外按已知位置兜底
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { EngineState } from './selfcheck.ts';
import { engineConfigDir } from './drivers/claude.ts';

const pexec = promisify(execFile);

export interface EngineInfo { state: EngineState; path: string | null; version: string | null; error?: string }

const cache = new Map<string, EngineInfo>();

// 「重新检测」的实现：清缓存后下次 detectCli 真重探
export function clearDetectCache(): void {
  cache.clear();
}

export async function detectCli(name: 'claude' | 'codex'): Promise<EngineInfo> {
  const hit = cache.get(name);
  if (hit) return hit;
  const info = await probe(name);
  cache.set(name, info);
  return info;
}

// which 查找用的 PATH：原 PATH 优先，其后按已知安装位置兜底（单一查找决策）
export function augmentPath(pathVar: string, home: string, nvmVersions: string[]): string {
  const extras = [
    join(home, '.local/bin'),
    join(home, '.bun/bin'),
    join(home, '.local/share/pnpm'),
    ...[...nvmVersions]
      .sort((a, b) => verNum(b) - verNum(a))
      .map((v) => join(home, '.nvm/versions/node', v, 'bin')),
    '/usr/local/bin',
    '/opt/homebrew/bin',
  ];
  return [...pathVar.split(':').filter(Boolean), ...extras].join(':');
}

function verNum(v: string): number {
  return parseInt(v.replace(/^v/, ''), 10) || 0;
}

function nvmVersions(home: string): string[] {
  try {
    return readdirSync(join(home, '.nvm/versions/node'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  } catch {
    return [];
  }
}

async function probe(name: 'claude' | 'codex'): Promise<EngineInfo> {
  try {
    const env = {
      ...process.env,
      PATH: augmentPath(process.env.PATH ?? '', homedir(), nvmVersions(homedir())),
    };
    const which = await pexec('which', [name], { env, timeout: 4000 });
    const path = which.stdout.trim();
    if (!path) return { state: 'missing', path: null, version: null, error: '未找到命令' };
    let version: string | null = null;
    try {
      const v = await pexec(path, ['--version'], { env, timeout: 8000 });
      version = v.stdout.trim().split('\n')[0] ?? null;
    } catch { /* 版本探测失败不影响就绪 */ }
    const authed = await probeAuth(name, path, env);
    return { state: authed ? 'ready' : 'no-auth', path, version };
  } catch (e) {
    return { state: 'missing', path: null, version: null, error: e instanceof Error ? e.message : String(e) };
  }
}

// 登录态探测：与驱动同一 spawn 上下文（claude 走引擎专用配置目录；codex 走默认），
// 探的就是「生成时真正会用的那份登录」。探测失败按未登录处理——引导的登录命令两种情况都管用。
async function probeAuth(name: 'claude' | 'codex', path: string, env: NodeJS.ProcessEnv): Promise<boolean> {
  if (name === 'claude') {
    try {
      const r = await pexec(path, ['auth', 'status'], {
        env: { ...env, CLAUDE_CONFIG_DIR: engineConfigDir() },
        timeout: 8000,
      });
      // 输出 JSON（loggedIn 字段为准）：退出码不可靠（隔离目录下未登录也 exit 0）
      const out = r.stdout.trim();
      try { return !!(JSON.parse(out) as { loggedIn?: boolean }).loggedIn; } catch { /* 退文本匹配 */ }
      return /"loggedIn"\s*:\s*true/.test(out);
    } catch {
      return false;
    }
  }
  try {
    await pexec(path, ['login', 'status'], { env, timeout: 8000 }); // exit 0 ＝ 已登录
    return true;
  } catch {
    return false;
  }
}

export async function detectAll(): Promise<Record<'claude' | 'codex', EngineInfo>> {
  const [claude, codex] = await Promise.all([detectCli('claude'), detectCli('codex')]);
  return { claude, codex };
}
