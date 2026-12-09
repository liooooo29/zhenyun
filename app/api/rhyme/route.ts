import { checkPoem, defaultBookFor, needRhymeChars, BOOK_NAMES } from '@/lib/rhyme/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 韵脚校验：确定性规则即时返回（不经 AI）——「仅供参考，不作硬性判定」
export async function POST(req: Request) {
  let body: {
    lines?: string[]; form?: 'jueju' | 'lvshi' | 'ci' | 'modern'; cipaiId?: string;
    book?: 'pingshui' | 'cilin' | 'xinyun'; loneGoose?: 'off' | 'out' | 'in';
  } = {};
  try { body = await req.json(); } catch { /* 空体 */ }
  const lines = Array.isArray(body.lines) ? body.lines : [];
  const form = body.form ?? 'jueju';
  const book = body.book ?? defaultBookFor(form) ?? 'pingshui';
  const result = checkPoem(lines, form, { book, cipaiId: body.cipaiId, loneGoose: body.loneGoose ?? 'off' });
  // 出韵行的合韵候选字集（供校验面板「候选」chips；演示表取前 12 字）
  const sets: Record<number, string[]> = {};
  for (const l of result.lines) {
    if (l.status === '出韵' && l.groupName) {
      sets[l.index] = needRhymeChars(book, l.groupName).slice(0, 12);
    }
  }
  return Response.json({
    book,
    bookName: BOOK_NAMES[book],
    demo: result.demo,
    lines: result.lines,
    rhymeWords: result.rhymeWords,
    sets,
    note: '演示韵书为精简版；未收录字不作硬性判定，交由 AI 兜底',
  });
}