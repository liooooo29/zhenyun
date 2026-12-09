// app/api/settings/route.ts
// 用户偏好持久化（当前仅 theme）：本地 SQLite settings 表
import { getSetting, setSetting } from '@/lib/db';
import { THEMES } from '@/lib/themes/themes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const theme = getSetting('theme') ?? null;
  return Response.json({ theme });
}

export async function PUT(req: Request) {
  let body: { theme?: unknown } = {};
  try { body = await req.json(); } catch { /* 空体 */ }
  const id = typeof body.theme === 'string' ? body.theme : '';
  if (!THEMES.some((t) => t.id === id)) {
    return Response.json({ error: '未知主题' }, { status: 400 });
  }
  setSetting('theme', id);
  return Response.json({ ok: true, theme: id });
}