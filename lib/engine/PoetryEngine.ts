// lib/engine/PoetryEngine.ts
// 引擎门面：claude 首选 / codex 备选（PRD 5.2 简化同构）
// 生成走流式事件，补全/续写/判定走 JSON；全部经 lib/engine/queue.ts 单并发
import { detectAll, type EngineInfo } from './detect.ts';
import { runClaude } from './drivers/claude.ts';
import { runCodex } from './drivers/codex.ts';
import { enqueue, engineBusy } from './queue.ts';
import { extractJson, pickLines, pickCandidates } from './extract.ts';
import {
  buildGenerate, buildComplete, buildSuggestNext, buildJudgePrompt,
  type GenerateArgs, type CompleteArgs, type SuggestArgs, type JudgeArgs,
} from './prompts/templates.ts';
import { parseL2, type L2Hit } from '../judgment/l2.ts';

const TIMEOUT = { generate: 240_000, complete: 240_000, suggest: 240_000, judge: 120_000 }; // 空闲窗（帧流不杀）：静默超过此时长才算挂死。生成实测裸 spawn 后 128–300s（思考帧持续流动），空闲窗只管「死水」
const HARD_CAP = 600_000; // 防僵死硬顶（覆盖最慢实测 428s + 余量）；正常路径靠空闲窗，这里只是保险

let claudePath: string | null = null;
let codexPath: string | null = null;

async function ensureEngines(): Promise<void> {
  // 不做第二层缓存：detect.ts 的缓存（可被「重新检测」失效）是唯一决策源
  const all = await detectAll();
  claudePath = all.claude.state === 'ready' ? all.claude.path : null;
  codexPath = all.codex.state === 'ready' ? all.codex.path : null;
}

export async function engineStatus(): Promise<{ claude: EngineInfo; codex: EngineInfo; busy: boolean }> {
  const [claude, codex] = [await query('claude'), await query('codex')];
  return { claude, codex, busy: engineBusy() };
}

async function query(name: 'claude' | 'codex'): Promise<EngineInfo> {
  const all = await detectAll();
  return all[name];
}

async function pickEngine(prefer?: 'claude' | 'codex'): Promise<'claude' | 'codex'> {
  await ensureEngines();
  if (prefer === 'codex' && codexPath) return 'codex';
  if (claudePath) return 'claude';
  if (codexPath) return 'codex';
  throw new Error('未检测到可用引擎：请先登录本机 Claude Code 或 Codex CLI（claude / codex 命令可用）');
}

export interface GenerateResult {
  title: string;
  lines: string[];
  engine: 'claude' | 'codex';
  usage: import('./drivers/frames.ts').EngineUsage | null; // 用量账单（done 帧/详情卡「量·用量」用）
}

export async function generatePoem(
  args: GenerateArgs,
  onPartial?: (text: string) => void,
  onThink?: (tokens: number) => void, // 思考流实时进度（≈估算 token）
): Promise<GenerateResult> {
  const prompt = buildGenerate(args);
  const engine = await pickEngine(args.prefer);
  const out = await enqueue(async (signal) => {
    if (engine === 'claude') {
      return runClaude(claudePath!, prompt, { timeoutMs: TIMEOUT.generate, signal, model: args.model, onPartial, onThink });
    }
    const c = await runCodex(codexPath!, prompt, { timeoutMs: TIMEOUT.generate, signal, model: args.model });
    return { ...c, usage: null }; // codex 不捕获账单；两分支同形，usage 读取无需收窄
  }, HARD_CAP);
  const parsed = out.parsed ?? extractJson(out.text);
  const lines = pickLines(parsed, out.text);
  if (!lines) throw new Error('引擎输出无法解析为诗句，请重试');
  const title = (typeof (parsed as { title?: unknown } | null)?.title === 'string')
    ? (parsed as { title: string }).title.trim()
    : args.title ?? '';
  return { title, lines, engine, usage: out.usage ?? null };
}

export interface Candidate { line: string; intent?: string; endChar?: string }

export async function completeLine(args: CompleteArgs): Promise<{ candidates: Candidate[]; engine: 'claude' | 'codex' }> {
  const prompt = buildComplete(args);
  const engine = await pickEngine(args.prefer);
  const out = await enqueue(async (signal) => {
    if (engine === 'claude') return runClaude(claudePath!, prompt, { timeoutMs: TIMEOUT.complete, signal, model: args.model });
    return runCodex(codexPath!, prompt, { timeoutMs: TIMEOUT.complete, signal, model: args.model });
  }, HARD_CAP);
  const parsed = out.parsed ?? extractJson(out.text);
  const candidates = pickCandidates(parsed);
  if (candidates.length === 0) throw new Error('引擎未返回可用的补全候选');
  return { candidates, engine };
}

// 行内灰字续写：只出下一行；失败抛错（路由/客户端静默兜底）
export async function suggestNext(args: SuggestArgs): Promise<{ line: string; engine: 'claude' | 'codex' }> {
  const prompt = buildSuggestNext(args);
  const engine = await pickEngine(args.prefer);
  const out = await enqueue(async (signal) => {
    if (engine === 'claude') return runClaude(claudePath!, prompt, { timeoutMs: TIMEOUT.suggest, signal, model: args.model });
    return runCodex(codexPath!, prompt, { timeoutMs: TIMEOUT.suggest, signal, model: args.model });
  }, HARD_CAP);
  const parsed = out.parsed ?? extractJson(out.text);
  const raw = (parsed as { line?: unknown } | null)?.line;
  const line = typeof raw === 'string' && raw.trim() ? raw.trim() : out.text.trim();
  if (!line) throw new Error('引擎未返回下一句建议');
  return { line, engine };
}

// L2 体裁判定：小 prompt 单发 → { form, cipaiId, confidence, reason }；解析失败抛错（路由/客户端兜底）
export async function judgeForm(args: JudgeArgs): Promise<{ hit: L2Hit; engine: 'claude' | 'codex' }> {
  const prompt = buildJudgePrompt(args);
  const engine = await pickEngine(args.prefer);
  const out = await enqueue(async (signal) => {
    if (engine === 'claude') return runClaude(claudePath!, prompt, { timeoutMs: TIMEOUT.judge, signal, model: args.model });
    return runCodex(codexPath!, prompt, { timeoutMs: TIMEOUT.judge, signal, model: args.model });
  }, HARD_CAP);
  const parsed = out.parsed ?? extractJson(out.text);
  const hit = parseL2(parsed);
  if (!hit) throw new Error('引擎输出无法解析为体裁判定');
  return { hit, engine };
}