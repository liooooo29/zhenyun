// lib/cipai/index.ts — 词表边界层：cipai.json 一处解析、复合体 id 一处解析（其余模块禁直读 JSON）
// id 形态：'tune#vi' 复合体 id（新存档/下拉）；裸牌 id（旧存档、L1/L2 判定输出）→ legacy 映射 → '#0' → 首个存活体。
// #L＝旧谱体（旧十表无全同体时原样注入，见 scripts/import-cipu.ts）。JSON 形状由 cipai-verify.test.ts 常驻钉住。
import cipaiData from './cipai.json' with { type: 'json' };

export interface CipaiVariant {
  id: string;                  // 'tune#vi' 复合体 id（#L＝旧谱体）
  label: string;               // '正体' | '又一体（例词首句）'
  lines: number[];             // 逐句字数
  rhymes: number[] | number[][]; // 韵位行号（多组＝换韵，组序按韵位出场）
  stanzas: number[];           // 分片句数
  tone: string;                // '平韵' | '仄韵' | '换韵'（旧谱体带旧表注法）
  example: string;
  pingze: string[];            // ge_lyu_sep 原串（旧谱体为空——旧表时代即无平仄串）
  note?: string;               // 旧谱体的旧表注文（如「可押可不押」）
}

export interface CipaiTune {
  id: string;
  name: string;
  alias: string[];
  pinyins: string[];
  longExist: boolean;
  defaultBook: string;
  variants: CipaiVariant[];
}

interface CipaiData {
  source: string;
  compiled: string;
  legacy: Record<string, string>; // 裸旧 id → 体 id
  cipai: CipaiTune[];
}

const data = cipaiData as unknown as CipaiData;

export const CIPAI_SOURCE = data.source;
export const CIPAI_TUNES: CipaiTune[] = data.cipai;

const byTuneId = new Map(CIPAI_TUNES.map((t) => [t.id, t]));
const byVariantId = new Map(
  CIPAI_TUNES.flatMap((t) => t.variants.map((v) => [v.id, { tune: t, variant: v }] as const)),
);

export interface CipaiRef { tune: CipaiTune; variant: CipaiVariant }

/** 任意 id → 具个体。复合 id 找不到体＝编程错误 → null；裸 id 按 legacy → '#0' → 首体 逐级兜底。 */
export function resolveCipai(id: string | null | undefined): CipaiRef | null {
  if (!id) return null;
  if (id.includes('#')) return byVariantId.get(id) ?? null;
  const mapped = data.legacy[id];
  if (mapped) return byVariantId.get(mapped) ?? null;
  const tune = byTuneId.get(id);
  if (!tune) return null;
  return { tune, variant: tune.variants.find((v) => v.id.endsWith('#0')) ?? tune.variants[0] };
}

/** 下拉值归一：任意 id → 可与选项匹配的体 id（未知原样带回，不吞） */
export function canonicalVariantId(id: string | null | undefined): string {
  return resolveCipai(id)?.variant.id ?? id ?? '';
}

export interface CipaiSeg { start: number; end: number; label: string }

/** 分片界：每片 [start,end)+片题（两片＝上阕/下阕，多片＝第N片），行数按稿裁齐；
 *  不足两片＝null（单片/没写够不分）。读页与自写台共吃这份（片签/隔断线/卷轴片签都从它出发） */
export function segsOf(stanzas: number[] | null | undefined, lineCount: number): CipaiSeg[] | null {
  if (!stanzas || stanzas.length < 2) return null;
  const labels = stanzas.length === 2 ? ['上阕', '下阕'] : stanzas.map((_, i) => `第${i + 1}片`);
  const out: CipaiSeg[] = [];
  let pos = 0;
  for (let s = 0; s < stanzas.length && pos < lineCount; s++) {
    const end = Math.min(pos + stanzas[s], lineCount);
    out.push({ start: pos, end, label: labels[s] });
    pos = end;
  }
  return out.length > 1 ? out : null;
}

/** 题款/分享吃「可见句」：滤空句（编辑留白不进题款）后句位重排，
 *  片签（s.start>0，首片不标）跟到该片首个可见句——片首是空行签也不塌。
 *  分享竖排吃这份；读页/台面题款块吃全句（空句占栏，校韵记号按原句序）——
 *  两面同吃 hjLayout 布局语言，输入集各取所需（share 滤空、读页留白）。 */
export function visibleInscribe(
  lines: string[],
  segs: CipaiSeg[] | null | undefined,
): { lines: string[]; segAt: Map<number, string> } {
  const kept: number[] = [];
  lines.forEach((l, i) => {
    if (l.trim()) kept.push(i);
  });
  const segAt = new Map<number, string>();
  for (const s of segs ?? []) {
    if (s.start <= 0) continue;
    const j = kept.findIndex((orig) => orig >= s.start);
    if (j >= 0) segAt.set(j, s.label);
  }
  return { lines: kept.map((i) => lines[i]), segAt };
}

const CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

/** 词牌下拉选项：一牌多体、正体在前；label＝牌名＋体名（同牌撞名缀「其一/其二」按体序），meta＝字数句数（多片带 K 片）；keywords 供搜索过滤 */
export function cipaiVariantOptions(): { value: string; label: string; keywords: string; meta: string }[] {
  return CIPAI_TUNES.flatMap((t) => {
    const seen = new Map<string, number>();
    return t.variants.map((v) => {
      const n = (seen.get(v.label) ?? 0) + 1;
      seen.set(v.label, n);
      const dup = t.variants.filter((x) => x.label === v.label).length > 1;
      return {
        value: v.id,
        label: `${t.name} · ${v.label}${dup ? ` · 其${CN_NUM[n - 1] ?? n}` : ''}`,
        keywords: [t.name, ...t.alias, ...t.pinyins, v.label].join(' '),
        meta: `${v.lines.reduce((a, b) => a + b, 0)}字·${v.lines.length}句${v.stanzas.length > 1 ? `·${v.stanzas.length}片` : ''}`,
      };
    });
  });
}
