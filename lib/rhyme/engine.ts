// lib/rhyme/engine.ts
// 韵书校验引擎：韵位识别 / 出韵检测 / 合韵字集 / 邻韵开关 / 未收录兜底
// 三书：平水韵 / 词林正韵（106→19 派生）/ 中华新韵（演示表）
// 未收录字（韵书不含）→ status 未收录，交给 AI 兜底，不作硬性判定
import pingshui from './books/pingshui.json' with { type: 'json' };
import cilin from './books/cilin.json' with { type: 'json' };
import xinyun from './books/xinyun.json' with { type: 'json' };
import { resolveCipai } from '../cipai/index.ts';
import { isNeighbor } from './neigh.ts';

export type BookId = 'pingshui' | 'cilin' | 'xinyun';
export type Form = 'jueju' | 'lvshi' | 'ci' | 'modern';
export type LineStatus = '合韵' | '出韵' | '邻韵豁免' | '未收录' | '非韵位';
export type LoneGoose = 'off' | 'out' | 'in';

export interface BookData {
  meta: { book: BookId; name: string; demo?: boolean; [k: string]: unknown };
  groups: Record<string, string[]>;
}
export interface RhymeGroup { positions: number[]; groupId: number }
export interface LineResult {
  index: number;
  isRhyme: boolean;
  groupId: number | null;
  endChar: string;
  groupName: string | null; // 韵部（本行或组内锚定）
  status: LineStatus;
  note?: string;
}
export interface CheckOptions {
  book?: BookId;
  loneGoose?: LoneGoose;
  cipaiId?: string;
}
export interface CheckResult {
  book: BookId;
  bookName: string;
  demo: boolean;
  groups: RhymeGroup[];
  lines: LineResult[];
  rhymeWords: string[];
}

export const BOOKS: Record<BookId, BookData> = {
  pingshui: pingshui as unknown as BookData,
  cilin: cilin as unknown as BookData,
  xinyun: xinyun as unknown as BookData,
};
export const BOOK_NAMES: Record<BookId, string> = { pingshui: '平水韵', cilin: '词林正韵', xinyun: '中华新韵' };

/** 按体类默认韵书；现代诗豁免（null） */
export function defaultBookFor(form: Form): BookId | null {
  if (form === 'jueju' || form === 'lvshi') return 'pingshui';
  if (form === 'ci') return 'cilin';
  return null;
}

/** 韵位解析：flat number[] → 单组；number[][] → 逐组独立（转韵/上仄下平） */
export function rhymeGroups(form: Form, cipaiId?: string): RhymeGroup[] | null {
  if (form === 'jueju') return [{ positions: [0, 1, 3], groupId: 0 }];
  if (form === 'lvshi') return [{ positions: [0, 1, 3, 5, 7], groupId: 0 }];
  if (form === 'ci') {
    const ref = resolveCipai(cipaiId);
    if (!ref) return null; // 未收录词牌 → L2 降级（M2 范围）
    const r = ref.variant.rhymes;
    if (r.every((x) => typeof x === 'number')) return [{ positions: r as number[], groupId: 0 }];
    return (r as number[][]).map((positions, groupId) => ({ positions, groupId }));
  }
  return null;
}

const lastChar = (line: string): string => [...line].pop() ?? '';

// 多部字（又音）索引：字 → 全部所属韵部。判读取「锚部 ∈ 全部部」，不看首匹配（全量书多部字数千级）
const groupIndex = new Map<BookId, Map<string, string[]>>();
function charGroups(book: BookId, ch: string): string[] {
  let idx = groupIndex.get(book);
  if (!idx) {
    idx = new Map();
    for (const [name, chars] of Object.entries(BOOKS[book].groups)) {
      for (const c of chars) {
        const arr = idx.get(c);
        if (arr) arr.push(name);
        else idx.set(c, [name]);
      }
    }
    groupIndex.set(book, idx);
  }
  return idx.get(ch) ?? [];
}

/** 锚定投票：近体押平只认平声读法；多部（又音）字弃权，防误锚 */
// 中华新韵十四部不辨平仄（demo 表无平仄细分）：「近体押平」只对分声调的韵书生效
const BOOK_TONE_SPLIT: Record<BookId, boolean> = { pingshui: true, cilin: true, xinyun: false };
function voteGroup(book: BookId, ch: string, isShortForm: boolean): string | null {
  let gs = charGroups(book, ch);
  if (isShortForm && BOOK_TONE_SPLIT[book]) gs = gs.filter((g) => g.startsWith('上平') || g.startsWith('下平'));
  return gs.length === 1 ? gs[0] : null;
}

/** 某韵部的合韵字全集（供 出韵选字 / 补全候选 过滤） */
export function needRhymeChars(book: BookId, groupName: string | null): string[] {
  if (!groupName) return [];
  const raw = BOOKS[book].groups[groupName] as unknown; // 书 JSON 中字集为紧凑字符串
  if (!raw) return [];
  return Array.isArray(raw) ? (raw as string[]) : Array.from(raw as string);
}

export function checkPoem(lines: string[], form: Form, opts: CheckOptions = {}): CheckResult {
  const groups = rhymeGroups(form, opts.cipaiId) ?? [];
  const book = opts.book ?? defaultBookFor(form) ?? 'pingshui';
  const bookData = BOOKS[book];
  const demo = !!bookData.meta.demo;
  const loneGoose = opts.loneGoose ?? 'off';
  const lineCount = lines.length;

  const isShortForm = form === 'jueju' || form === 'lvshi';
  const goosePos = loneGoose === 'out' ? 0 : loneGoose === 'in' ? rhymePositionsMax(groups) : -1;
  // 锚定韵部：组内可解析韵脚字投票取多数；孤雁位（借邻韵位）不参与锚定
  const anchor = new Map<number, string>();
  for (const g of groups) {
    const votes = new Map<string, number>();
    let seen = 0;
    for (const pos of g.positions) {
      if (isShortForm && loneGoose !== 'off' && pos === goosePos) continue;
      const line = lines[pos];
      if (!line) continue;
      const gName = voteGroup(book, lastChar(line), isShortForm);
      if (gName) { votes.set(gName, (votes.get(gName) ?? 0) + 1); seen++; }
    }
    if (seen === 0) { // 全部不可解析：退化为含孤雁位的全量
      for (const pos of g.positions) {
        const line = lines[pos];
        if (!line) continue;
        const gName = voteGroup(book, lastChar(line), isShortForm);
        if (gName) { votes.set(gName, (votes.get(gName) ?? 0) + 1); }
      }
    }
    let best: string | null = null, bestN = 0;
    for (const [name, n] of votes) if (n > bestN) { best = name; bestN = n; }
    if (best) anchor.set(g.groupId, best);
  }

  const isRhymePos = new Set<number>();
  const posGroup = new Map<number, number>();
  for (const g of groups) for (const pos of g.positions) {
    isRhymePos.add(pos);
    posGroup.set(pos, g.groupId);
  }

  const out: LineResult[] = [];
  const rhymeWords: string[] = [];
  for (let i = 0; i < lineCount; i++) {
    const line = lines[i] ?? '';
    const ch = lastChar(line);
    if (!line || !isRhymePos.has(i)) {
      out.push({ index: i, isRhyme: false, groupId: null, endChar: ch, groupName: null, status: '非韵位' });
      continue;
    }
    const gid = posGroup.get(i)!;
    const gs = charGroups(book, ch);
    const anchorName = anchor.get(gid) ?? null;
    if (gs.length === 0) {
      out.push({ index: i, isRhyme: true, groupId: gid, endChar: ch, groupName: anchorName, status: '未收录', note: '韵书未收此字，不作硬性判定' });
      continue;
    }
    // 合韵：字含锚部读法即合（又音字按读法归属判读，不看首匹配）
    if (!anchorName || gs.includes(anchorName)) {
      rhymeWords.push(ch);
      out.push({ index: i, isRhyme: true, groupId: gid, endChar: ch, groupName: anchorName ?? gs[0], status: '合韵', note: anchorName ? `押 ${anchorName}` : '首韵（锚定韵部）' });
      continue;
    }
    // 邻韵豁免：近体首句（孤雁出群）/ 末句（孤雁入群）——字无锚部读法但有读法在邻部
    if (isShortForm && i === goosePos) {
      const nb = gs.find((g) => isNeighbor(g, anchorName));
      if (nb) {
        out.push({ index: i, isRhyme: true, groupId: gid, endChar: ch, groupName: nb, status: '邻韵豁免', note: `借邻韵（${nb} → ${anchorName}）` });
        continue;
      }
    }
    out.push({ index: i, isRhyme: true, groupId: gid, endChar: ch, groupName: anchorName, status: '出韵', note: `应属 ${anchorName}` });
  }
  return { book, bookName: BOOK_NAMES[book], demo, groups, lines: out, rhymeWords: [...new Set(rhymeWords)] };
}

function rhymePositionsMax(groups: RhymeGroup[]): number {
  let max = -1;
  for (const g of groups) for (const p of g.positions) if (p > max) max = p;
  return max;
}

// ── 约束生成：该行若为押韵位，给出韵部与合韵字集（complete / suggest 共用） ──
export interface RhymeConstraint {
  bookName: string;
  groupName: string | null;   // null = 韵部未锚定
  chars: string[];            // 合韵候选字（韵脚强制从中出）
  demo: boolean;
}

/** 韵位推断看位置（groups.positions）不看行结果：空行（待补/待续）也是韵位，锚组内已完成行。非韵位/现代诗 → undefined */
export function rhymeConstraintFor(
  lines: string[], form: Form, index: number, opts: CheckOptions = {},
): RhymeConstraint | undefined {
  if (form === 'modern') return undefined;
  const check = checkPoem(lines, form, opts);
  const group = check.groups.find((g) => g.positions.includes(index));
  if (!group) return undefined;
  let groupName: string | null = check.lines[index]?.groupName ?? null;
  if (!groupName) {
    for (const pos of group.positions) {
      const g = check.lines[pos]?.groupName;
      if (g) { groupName = g; break; }
    }
  }
  return {
    bookName: check.bookName,
    groupName,
    chars: needRhymeChars(check.book, groupName),
    demo: check.demo,
  };
}