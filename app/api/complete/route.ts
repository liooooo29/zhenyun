import { completeLine } from '@/lib/engine/PoetryEngine';
import { rhymeConstraintFor } from '@/lib/rhyme/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;

// 补全：句尾若为押韵位，合韵字集预注入 prompt（约束生成管线）
export async function POST(req: Request) {
  let body: { lines?: string[]; form?: 'jueju' | 'lvshi' | 'ci' | 'modern'; cipaiId?: string; index?: number; prefix?: string; targetLen?: number; book?: 'pingshui' | 'cilin' | 'xinyun'; prefer?: 'claude' | 'codex'; model?: string } = {};
  try { body = await req.json(); } catch { /* 空体 */ }
  const lines = Array.isArray(body.lines) ? body.lines : [];
  const form = body.form ?? 'jueju';
  const rawIndex = body.index;
  const index = typeof rawIndex === 'number' && Number.isInteger(rawIndex) ? rawIndex : 0;

  // 韵位推断：看位置不看行结果（空行待补也是韵位，锚组内已完成行）
  const constraint = rhymeConstraintFor(lines, form, index, { book: body.book, cipaiId: body.cipaiId });

  try {
    const { candidates, engine } = await completeLine({
      prefix: body.prefix ?? '',
      prevLine: index > 0 ? lines[index - 1] : undefined,
      nextLine: index + 1 < lines.length ? lines[index + 1] : undefined,
      targetLen: body.targetLen,
      rhymeConstraint: constraint,
      prefer: body.prefer,
      model: body.model,
    });
    // 后过滤：约束集内字优先；承诺的韵脚字必须在候选集中（demo 表容忍放宽）
    if (constraint && constraint.chars.length > 0) {
      const inSet = candidates.filter((c) => constraint.chars.includes([...c.line].pop() ?? ''));
      if (inSet.length > 0) {
        return Response.json({ engine, rhymeConstraint: constraint, candidates: dedupe(inSet).slice(0, 3) });
      }
    }
    return Response.json({ engine, rhymeConstraint: constraint, candidates: dedupe(candidates).slice(0, 3) });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}

function dedupe<T extends { line: string }>(arr: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const c of arr) {
    const k = c.line.trim();
    if (!seen.has(k)) { seen.add(k); out.push(c); }
  }
  return out;
}