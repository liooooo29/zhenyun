// lib/flow/manual.ts — 自写台：诗体选择的唯一声明（六选一 → 形态/变体/骨架）
// 五/七是绝与律的变体标记（句式长短，句数韵位同型）；韵位由形态定：绝句 1/2/4、律诗 1/2/4/6/8、词看词牌、现代诗免韵
import type { Form } from '../poem/form';
import type { PoemState } from '../hooks/usePoemState';
import { defaultCipaiId, expectedLines } from './settings';

export type ManualType = '七绝' | '五绝' | '七律' | '五律' | '词' | '现代诗';
export const MANUAL_TYPES: ManualType[] = ['七绝', '五绝', '七律', '五律', '词', '现代诗'];

/** 绝/律的五七变体标记（存档带回，侧栏与诗页小字认得）；词与现代诗没有 */
export type Variant = '五绝' | '七绝' | '五律' | '七律';

export function formOfManual(t: ManualType): Form {
  return t === '词' ? 'ci' : t === '现代诗' ? 'modern' : t === '五律' || t === '七律' ? 'lvshi' : 'jueju';
}

export function variantOfManual(t: ManualType): Variant | null {
  return t === '词' || t === '现代诗' ? null : t;
}

/** 存档载入认回诗体（没有变体按七绝/七律兜） */
export function manualTypeOf(form: Form, variant?: string | null): ManualType {
  if (form === 'ci') return '词';
  if (form === 'modern') return '现代诗';
  if (variant === '五绝' || variant === '七绝' || variant === '五律' || variant === '七律') return variant;
  return form === 'lvshi' ? '七律' : '七绝';
}

/** 换体裁的句数骨架（全空句）；词缺词牌时兜默认词牌 */
export function scaffoldOf(t: ManualType, cipaiId: string | null): string[] {
  const form = formOfManual(t);
  const n = expectedLines(form, form === 'ci' ? cipaiId ?? defaultCipaiId : null);
  return Array.from({ length: n }, () => '');
}

/** 换体裁整行数：留字不丢（加长补空、缩短裁尾） */
export function resizeLines(lines: string[], n: number): string[] {
  return Array.from({ length: n }, (_, i) => lines[i] ?? '');
}

/** 近作一条 → 自写诗稿（侧栏点击载入的字段落位）：坏形态兜成绝句，旧档缺项给默认 */
export function poemStateOfWork(w: {
  id?: string;
  title?: string;
  subject?: string;
  form?: string;
  variant?: string | null;
  cipaiId?: string | null;
  lines?: string[];
  styleIds?: string[];
  refIds?: string[];
  extra?: string;
  book?: string;
  loneGoose?: string;
}): PoemState {
  const form: Form = w.form === 'ci' || w.form === 'modern' || w.form === 'lvshi' ? w.form : 'jueju';
  const variant = w.variant === '五绝' || w.variant === '七绝' || w.variant === '五律' || w.variant === '七律' ? w.variant : null;
  return {
    title: typeof w.title === 'string' ? w.title : '',
    intent: (typeof w.subject === 'string' && w.subject.trim() ? w.subject : typeof w.title === 'string' ? w.title : ''),
    form,
    variant,
    cipaiId: typeof w.cipaiId === 'string' ? w.cipaiId : null,
    lines: Array.isArray(w.lines) ? w.lines.filter((l): l is string => typeof l === 'string') : [],
    styleIds: Array.isArray(w.styleIds) ? w.styleIds.filter((s): s is string => typeof s === 'string') : [],
    refIds: Array.isArray(w.refIds) ? w.refIds.filter((s): s is string => typeof s === 'string') : [],
    extra: typeof w.extra === 'string' ? w.extra : '',
    book: w.book === 'cilin' || w.book === 'xinyun' ? w.book : 'pingshui',
    loneGoose: w.loneGoose === 'out' || w.loneGoose === 'in' ? w.loneGoose : 'off',
  };
}
