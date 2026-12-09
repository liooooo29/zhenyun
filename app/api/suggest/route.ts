import { suggestNext } from '@/lib/engine/PoetryEngine';
import { rhymeConstraintFor } from '@/lib/rhyme/engine';
import { nextSuggestionIndex, lineTargetLen } from '@/lib/engine/suggest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;

// 灰字续写：下一行建议（只输出一行）。失败/超时返回 502，客户端静默。
export async function POST(req: Request) {
  let body: { lines?: string[]; form?: 'jueju' | 'lvshi' | 'ci' | 'modern'; variant?: string; cipaiId?: string; book?: 'pingshui' | 'cilin' | 'xinyun'; styleIds?: string[]; refIds?: string[]; prefer?: 'claude' | 'codex'; model?: string } = {};
  try { body = await req.json(); } catch { /* 空体 */ }
  const lines = Array.isArray(body.lines) ? body.lines : [];
  const form = body.form ?? 'jueju';
  const index = nextSuggestionIndex(lines);
  if (index === null) return Response.json({ suggestion: null });

  const written = lines.slice(0, index).filter((l) => l.trim() !== '');
  try {
    const { line, engine } = await suggestNext({
      written,
      form,
      cipaiId: body.cipaiId,
      targetLen: lineTargetLen(form, body.cipaiId, index, body.variant),
      styleIds: body.styleIds,
      refIds: body.refIds,
      rhymeConstraint: rhymeConstraintFor(lines, form, index, { book: body.book, cipaiId: body.cipaiId }),
      prefer: body.prefer,
      model: body.model,
    });
    return Response.json({ suggestion: { line }, engine });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
