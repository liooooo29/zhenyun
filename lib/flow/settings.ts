// lib/flow/settings.ts — 设置面板：词汇与纯逻辑（一处决定）
// 规矩：界面只用实例名（七绝/词/现代诗），不写「体裁/题材」类目词（防混读）；
//       一维一件——「写哪种」管形式（选几样出几首），没有「一首/三首」量词；
//       默认带出处——AI 荐的值 touched=false（「荐」角标），用户动过即摘；
//       诗风与参考成对：动一个，另一个跟着重荐。
import type { RecoPair } from '../styles/recommend';
import { getRef, pairsOf, recommendPairs } from '../styles/recommend';
import { getShifeng } from '../styles/shifeng';
import { parseMandate, parseStyleWords } from '../styles/mandate';
import { judgeL1 } from '../judgment/l1';
import { CIPAI_TUNES, resolveCipai, cipaiVariantOptions } from '../cipai/index.ts';
import type { Form } from '../poem/form';

/** 界面实例名＝写哪种的选项，也是多稿的键 */
export type FormKey = '七绝' | '词' | '现代诗';
export const FORM_KEYS: FormKey[] = ['七绝', '词', '现代诗'];

export function formOf(key: FormKey): Form {
  return key === '七绝' ? 'jueju' : key === '词' ? 'ci' : 'modern';
}

/** 引擎形态 → 实例名（近作载入用；lvshi 归「七绝」一格） */
export function keyOfForm(form: Form): FormKey {
  return form === 'ci' ? '词' : form === 'modern' ? '现代诗' : '七绝';
}

/** 成诗页形式小字：唐诗 · 七绝 / 宋词 · 如梦令 / 现代诗；自写台的五七变体直出（「唐诗 · 五绝」） */
export function formLabel(key: FormKey, cipaiName?: string | null, variant?: string | null): string {
  if (variant === '五绝' || variant === '七绝' || variant === '五律' || variant === '七律') return `唐诗 · ${variant}`;
  if (key === '七绝') return '唐诗 · 七绝';
  if (key === '词') return cipaiName ? `宋词 · ${cipaiName}` : '宋词';
  return '现代诗';
}

/** 诗题＝题的首句（demo themeOf）：整句是题，首句才是诗题——「围炉夜话，雪落无声…」→《围炉夜话》 */
export function titleOf(subject: string): string {
  return (subject.split(/[·，。；,.;]/)[0] || subject).trim();
}

export interface Settings {
  subject: string;          // 题（用户那句话全文）
  forms: FormKey[];         // 写哪种：选几样出几首，每样一首
  styleId: string | null;   // 诗风；null＝直抒胸臆（不注入）
  refId: string | null;     // 参考；null＝不师法
  touched: { style: boolean; ref: boolean }; // 动过即摘「荐」角标
  model: string;         // 指定模型（引擎 --model/-m 透传）；空＝跟随 CLI 默认。工作台旋钮，不随题重荐
}

/** AI 先手的默认：题拟好、写哪种荐一样、诗风/参考成对荐 */
export interface RecoSeed {
  form: FormKey;
  styleId: string | null;
  refId: string | null;
}

export function defaultSettings(subject: string, seed: RecoSeed): Settings {
  return {
    subject,
    forms: [seed.form],
    styleId: seed.styleId,
    refId: seed.refId,
    touched: { style: false, ref: false },
    model: '',
  };
}

/** 改题 ⇒ 写法重新荐过（荐角标回来）；写哪种与 model 不动 */
export function reseedSettings(s: Settings, subject: string, seed: RecoSeed): Settings {
  return {
    subject,
    forms: s.forms,
    styleId: seed.styleId,
    refId: seed.refId,
    touched: { style: false, ref: false },
    model: s.model,
  };
}

/** 换诗风 ⇒ 参考跟着重荐（成对）；直抒胸臆 ⇒ 不师法 */
export function pickStyle(s: Settings, styleId: string | null, pairs: RecoPair[]): Settings {
  if (styleId === null) {
    return { ...s, styleId: null, refId: null, touched: { style: true, ref: false } };
  }
  const pair = pairs.find((p) => p.style.id === styleId);
  return {
    ...s,
    styleId,
    refId: pair ? pair.ref.id : s.refId,
    touched: { style: true, ref: false },
  };
}

/** 换参考 ⇒ 诗风跟着重荐；不师法 ⇒ 直抒胸臆 */
export function pickRef(s: Settings, refId: string | null, pairs: RecoPair[]): Settings {
  if (refId === null) {
    return { ...s, styleId: null, refId: null, touched: { style: false, ref: true } };
  }
  const pair = pairs.find((p) => p.ref.id === refId);
  return {
    ...s,
    refId,
    styleId: pair ? pair.style.id : s.styleId,
    touched: { style: false, ref: true },
  };
}

/** 写哪种：加/减；至少写一样 */
export function toggleForm(s: Settings, key: FormKey): Settings {
  const has = s.forms.includes(key);
  if (has && s.forms.length === 1) return s;
  const forms = has
    ? s.forms.filter((k) => k !== key)
    : FORM_KEYS.filter((k) => k === key || s.forms.includes(k));
  return { ...s, forms };
}

export interface GenJob {
  key: FormKey;
  form: Form;
  cipaiId: string | null;
  title: string;
  styleIds: string[];
  refIds: string[];
  model: string;
}

/** 出稿计划：写哪种 → 每样一首（按 FORM_KEYS 顺序）；词牌由判定给 */
export function draftPlan(s: Settings, cipaiId: string | null = null): GenJob[] {
  return FORM_KEYS.filter((k) => s.forms.includes(k)).map((key) => ({
    key,
    form: formOf(key),
    cipaiId: key === '词' ? cipaiId : null,
    title: s.subject,
    styleIds: s.styleId ? [s.styleId] : [],
    refIds: s.refId ? [s.refId] : [],
    model: s.model,
  }));
}

/** 未判出词牌而要写「词」时的兜底词牌（词表首个牌的正体；当前＝竹枝 #0，随表序派生——145 体修复后曾全军覆没的牌归位，表首易主） */
export const defaultCipaiId: string | null = CIPAI_TUNES[0]
  ? (CIPAI_TUNES[0].variants.find((v) => v.id.endsWith('#0')) ?? CIPAI_TUNES[0].variants[0]).id
  : null;

export function cipaiNameOf(id: string | null | undefined): string | null {
  return resolveCipai(id)?.tune.name ?? null;
}

/** 词牌下拉的全部选项（自写台手选词牌用——一牌多体、正体在前，label 撞名缀其一/其二、meta 带字句片数，keywords 供搜索过滤） */
export function cipaiOptions(): { value: string; label: string; keywords: string; meta: string }[] {
  return cipaiVariantOptions();
}

/** 应落行数（「第 k/n 句」的 n）：七绝 4 / 律诗 8 / 词看词牌 / 现代诗 4 */
export function expectedLines(form: Form, cipaiId: string | null): number {
  return form === 'lvshi' ? 8
    : form === 'jueju' ? 4
    : form === 'ci' ? (resolveCipai(cipaiId)?.variant.lines.length ?? 4)
    : 4;
}

/** 「法」注＝明白句子（「按七绝、沉郁写，以杜甫《春望》为法」），不用点串 */
export function faNoteOf(key: FormKey, styleId: string | null, refId: string | null): string {
  const form = key;
  const style = styleId ? getShifeng(styleId)?.name ?? null : null;
  const ref = refId ? getRef(refId) : null;
  if (!style && !ref) return `按${form}写，直抒胸臆，不师法`;
  const parts = [style, ref ? `以《${ref.title}》为法` : '不师法'].filter(Boolean);
  return `按${form}写，${parts.join('，')}`;
}

export interface RecoOf {
  pairs: RecoPair[];      // 换▾ 的候选（成对）
  seed: RecoSeed;         // AI 先手默认
  cipaiId: string | null; // 「词」的词牌（判定给；不点名则空，引擎自便）
}

/** AI 先手：题里拟出写哪种与词牌，就近荐出诗风/参考一对。
 *  种子按原文如实：口令可只关半边（「不师法」留风格、「直抒胸臆」留钉住的参考）；
 *  点选才按成对波及（pickStyle/pickRef）。 */
export function recoOf(subject: string): RecoOf {
  const text = subject.trim();
  const intentWords = parseStyleWords(text);
  const mandate = parseMandate(text);
  const hit = judgeL1(text);
  const form: FormKey = hit?.form === 'ci' ? '词' : hit?.form === 'modern' ? '现代诗' : '七绝';
  const cipaiId = hit?.form === 'ci' ? (hit.cipaiId ?? null) : null;
  const pairs = pairsOf(recommendPairs({ form: formOf(form), title: text, lines: [], intentWords }));

  const styleOff = /直抒胸臆/.test(text);
  const top = pairs[0] ?? null;
  const pinnedPair = mandate.ref ? pairs.find((p) => p.ref.id === mandate.ref!.id) ?? null : null;

  const styleId = styleOff
    ? null
    : mandate.ref
      ? (pinnedPair?.style.id ?? intentWords[0]?.id ?? top?.style.id ?? null)
      : (intentWords[0]?.id ?? top?.style.id ?? null);
  const refId = mandate.refOff
    ? null
    : mandate.ref
      ? mandate.ref.id
      : (top?.ref.id ?? null);

  return { pairs, seed: { form, styleId, refId }, cipaiId };
}
