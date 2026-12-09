import { judgeForm } from '@/lib/engine/PoetryEngine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;

// L2 体裁判定：心有所想 → form + 词牌 + 置信度 + 判词（L1 未命中时的前置判定）
export async function POST(req: Request) {
  let body: { text?: string; prefer?: 'claude' | 'codex'; model?: string } = {};
  try { body = await req.json(); } catch { /* 空体 */ }
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return Response.json({ error: '缺少心有所想' }, { status: 400 });

  try {
    const { hit, engine } = await judgeForm({ text, prefer: body.prefer, model: body.model });
    return Response.json({ ...hit, engine });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
