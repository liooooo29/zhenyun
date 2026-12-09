// app/api/save/route.ts
// 诗稿落盘：POST 按 id 收好（无 id 先发一个）；GET 近作列表（updatedAt 倒序）
// 文件存储 data/works.json（单机单写者，读改写即可）
import { promises as fs } from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'works.json');

export interface SavedWork {
  id: string;
  updatedAt: number;
  title: string;
  subject?: string; // 题（用户原话全文）——「再作」预填用；旧档没有
  form: string;
  variant?: string; // 绝/律的五七变体（自写台选诗体留下）；AI 稿没有
  cipaiId: string | null;
  lines: string[];
  styleIds: string[];
  refIds: string[];
  extra: string;
  book: string;
  loneGoose: string;
}

async function readWorks(): Promise<SavedWork[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as { works?: SavedWork[] };
    return Array.isArray(parsed.works) ? parsed.works : [];
  } catch {
    return [];
  }
}

async function writeWorks(works: SavedWork[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify({ works }, null, 2), 'utf8');
}

export async function GET() {
  const works = await readWorks();
  works.sort((a, b) => b.updatedAt - a.updatedAt);
  return Response.json({ works });
}

export async function POST(req: Request) {
  let body: Partial<SavedWork> & { id?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '无效 JSON' }, { status: 400 });
  }
  if (!Array.isArray(body.lines)) {
    return Response.json({ error: '缺少 lines' }, { status: 400 });
  }

  const now = Date.now();
  const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `w_${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const work: SavedWork = {
    id,
    updatedAt: now,
    title: typeof body.title === 'string' ? body.title : '',
    subject: typeof body.subject === 'string' ? body.subject : undefined,
    form: typeof body.form === 'string' ? body.form : 'jueju',
    variant: typeof body.variant === 'string' ? body.variant : undefined,
    cipaiId: typeof body.cipaiId === 'string' ? body.cipaiId : null,
    lines: body.lines.filter((l): l is string => typeof l === 'string'),
    styleIds: Array.isArray(body.styleIds) ? body.styleIds.filter((s): s is string => typeof s === 'string') : [],
    refIds: Array.isArray(body.refIds) ? body.refIds.filter((s): s is string => typeof s === 'string') : [],
    extra: typeof body.extra === 'string' ? body.extra : '',
    book: typeof body.book === 'string' ? body.book : 'pingshui',
    loneGoose: typeof body.loneGoose === 'string' ? body.loneGoose : 'off',
  };

  const works = await readWorks();
  const idx = works.findIndex((w) => w.id === id);
  if (idx >= 0) works[idx] = work;
  else works.push(work);
  // 限量存档：超出只留最近 200 篇（翻旧稿是低频，不无限膨胀）
  works.sort((a, b) => b.updatedAt - a.updatedAt);
  await writeWorks(works.slice(0, 200));

  return Response.json({ id, updatedAt: work.updatedAt });
}
