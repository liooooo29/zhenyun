import { generatePoem } from '@/lib/engine/PoetryEngine';
import { defaultBookFor, checkPoem } from '@/lib/rhyme/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 600; // 对齐引擎硬顶（HARD_CAP）；生成实测最长 428s，300s 会拦腰砍

interface Body {
  form?: 'jueju' | 'lvshi' | 'ci' | 'modern';
  cipaiId?: string;
  title?: string;
  styleIds?: string[];
  refIds?: string[];
  extra?: string;
  book?: 'pingshui' | 'cilin' | 'xinyun';
  prefer?: 'claude' | 'codex';
  model?: string; // 指定模型（--model/-m 透传）；空＝跟随 CLI 默认
}

export async function POST(req: Request) {
  let body: Body = {};
  try { body = await req.json(); } catch { /* 空体 */ }
  const form = body.form ?? 'jueju';
  if (!['jueju', 'lvshi', 'ci', 'modern'].includes(form)) {
    return Response.json({ error: '不支持的体类' }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      try {
        let lastText = '';
        let lastThink = 0;
        send({ type: 'start', form, title: body.title ?? null });
        const result = await generatePoem(
          {
            form,
            cipaiId: body.cipaiId,
            title: body.title,
            styleIds: body.styleIds,
            refIds: body.refIds,
            extra: body.extra,
            book: body.book ?? defaultBookFor(form) ?? 'pingshui',
            prefer: body.prefer,
            model: body.model,
          },
          (text) => {
            const delta = text.slice(lastText.length);
            lastText = text;
            if (delta) send({ type: 'delta', text: delta });
          },
          (tokens) => {
            // 思考流 ~13 帧/秒：节流到 ~2 帧/秒，够看也不刷屏
            const now = Date.now();
            if (now - lastThink >= 500) { lastThink = now; send({ type: 'think', tokens }); }
          },
        );
        const check = form === 'modern'
          ? null
          : checkPoem(result.lines, form, { book: body.book ?? defaultBookFor(form) ?? 'pingshui', cipaiId: body.cipaiId });
        send({ type: 'done', title: result.title, lines: result.lines, engine: result.engine, check, usage: result.usage });
        controller.close();
      } catch (e) {
        send({ type: 'error', error: e instanceof Error ? e.message : String(e) });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}