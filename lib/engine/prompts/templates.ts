// lib/engine/prompts/templates.ts
// 四模板：整篇生成 / 句内补全 / 下句续写 / L2 判定 + 约束生成管线（合韵字集预注入）
import styles from '../../styles/styles.json' with { type: 'json' };
import refs from '../../styles/refs.json' with { type: 'json' };
import { CIPAI_TUNES, resolveCipai } from '../../cipai/index.ts';
import { getShifeng, toStyleIds } from '../../styles/shifeng.ts';
import { BOOKS, BOOK_NAMES, type BookId, type RhymeConstraint } from '../../rhyme/engine.ts';

export type Form = 'jueju' | 'lvshi' | 'ci' | 'modern';

export interface GenerateArgs {
  form: Form;
  cipaiId?: string;
  title?: string;         // 主题词/题目（必填的用户输入）
  styleIds?: string[];
  refIds?: string[];
  extra?: string;         // 附加要求
  book: BookId;
  prefer?: 'claude' | 'codex';
  model?: string;         // 指定模型（--model/-m 透传）；空＝跟随 CLI 默认
}

export interface CompleteArgs {
  prefix: string;             // 行内已有文本（可为空）
  prevLine?: string;
  nextLine?: string;
  targetLen?: number;
  rhymeConstraint?: RhymeConstraint;
  prefer?: 'claude' | 'codex';
  model?: string;         // 指定模型（--model/-m 透传）；空＝跟随 CLI 默认
}

export interface SuggestArgs {
  written: string[];          // 已写行（自上而下，非空）
  form: Form;
  cipaiId?: string;
  targetLen?: number;         // 该行字数（词牌句式/五七言）
  styleIds?: string[];        // 荐法已采纳的诗风（词表 id）
  refIds?: string[];          // 荐法已采纳的参考
  rhymeConstraint?: RhymeConstraint;
  prefer?: 'claude' | 'codex';
  model?: string;         // 指定模型（--model/-m 透传）；空＝跟随 CLI 默认
}

const FORM_LABEL: Record<Form, string> = {
  jueju: '七言绝句（4 句，每句 7 字；第二、四句押韵，第一句可押可不押）',
  lvshi: '五言律诗（8 句，每句 5 字；第二、四、六、八句押韵）',
  ci: '词（按词牌格律）',
  modern: '现代诗（自由分行，无韵书约束）',
};

function rhymeTable(book: BookId): string {
  const groups = BOOKS[book]?.groups ?? {};
  const names = Object.keys(groups);
  if (names.length === 0) return '（当前韵书为空）';
  // M1 演示数据量小，全量内联；若数据量大则截取前 12 部每部 24 字
  const rows = names.slice(0, 12).map((n) => {
    const raw = groups[n] as unknown; // 书 JSON 字集为紧凑字符串
    const all = Array.isArray(raw) ? (raw as string[]).join('') : String(raw);
    return `${n}：${all.slice(0, 24).split('').join('、')}${all.length > 24 ? '…' : ''}`;
  });
  return rows.join('\n');
}

function styleLines(ids: string[] = []): string {
  const list = (styles as { styles: { id: string; name: string; points: string[] }[] }).styles;
  return ids.map((id) => {
    // 词表是唯一词源：词 id 直用；旧 persona id（存档兼容）折算词表
    const w = getShifeng(id) ?? getShifeng(toStyleIds([id])[0] ?? '');
    if (w) return `【${w.name}】${w.points.join('；')}`;
    const s = list.find((x) => x.id === id);
    return s ? `【${s.name}】${s.points.join('；')}` : `【${id}】（未知风格）`;
  }).join('\n');
}

function refLines(ids: string[] = []): string {
  const list = (refs as { refs: { id: string; title: string; author: string; text?: string; note?: string; source?: string }[] }).refs;
  return ids.map((id) => {
    const r = list.find((x) => x.id === id);
    if (!r) return `【${id}】（未知参考）`;
    const body = r.text ? `${r.text}` : `（${r.note ?? '仅风格锚点'}）`;
    return `《${r.title}》（${r.author}）：${body}`;
  }).join('\n\n');
}

function ciPattern(cipaiId?: string): string {
  const ref = resolveCipai(cipaiId);
  if (!ref) return '';
  const { tune, variant } = ref;
  return `【格律】${tune.name}（${variant.label}）：句式 ${variant.lines.map((n) => `${n}字`).join(' / ')}。\n【例词】${variant.example}\n（${variant.note ?? ''} 按例词断句押韵。`;
}

const JSON_ONLY = '只输出 JSON，不要任何解释、注释或 Markdown 代码块。';

export function buildGenerate(a: GenerateArgs): string {
  const bookName = BOOK_NAMES[a.book]; // 缺 book 时为 undefined：拼注走兜底，不漏「undefined」字样
  const bookTag = bookName ? `${bookName}（${a.book}）` : '未指定（按体类常规押韵）';
  const demo = !!BOOKS[a.book]?.meta?.demo;
  const demoHint = demo
    ? `\n【重要】当前「${bookName}」为演示精简韵书（字表不完整）。若合韵字集中没有合适的字，可以稍放宽（仍应与所选韵部尽量接近），但诗中必须自始至终同押一部。`
    : '';
  return [
    '你是斟韵（VerseSip）的诗词创作引擎，负责按约束严格创作。',
    `【体类】${FORM_LABEL[a.form]}`,
    a.form === 'ci' ? ciPattern(a.cipaiId) : '',
    a.form !== 'modern' ? `【韵书】${bookTag}。全诗押同一韵，下面给出可用韵部与合韵字：\n${rhymeTable(a.book)}${demoHint}` : '【韵书】现代诗不设韵书约束。',
    styleLines(a.styleIds),
    refLines(a.refIds),
    `【主题】${a.title ?? '（未提供，请自拟）'}`,
    a.extra ? `【附加要求】${a.extra}` : '',
    // 示例必须是合法 JSON（模型会照抄）：题面引号/反斜杠剔除，lines 按体类句数给全（勿用省略号）
    `【输出】${JSON_ONLY}\n{"title":"题目（${a.title ? `一般沿用「${a.title.replace(/["\\]/g, '')}」，可微调` : '自拟'}）","lines":["第1句","第2句"]}\n（lines 按体类句数给全。）`,
    a.form === 'ci'
      ? '【要点】严格按例词的断句字数与韵位；三字句、短语按例词。'
      : a.form === 'modern'
        ? '【要点】炼字见功力；分行自由，长短自定。'
        : '【要点】炼字见功力；避免生硬凑韵。',
  ].filter(Boolean).join('\n');
}

export function buildComplete(c: CompleteArgs): string {
  const rc = c.rhymeConstraint;
  const rhymePart = rc
    ? rc.chars.length
      ? `本句为押韵句，句尾字必须从合韵字中挑选，且全诗与此前韵脚同韵（${rc.groupName ?? '同韵部'}）：\n【合韵字】${rc.chars.join('、')}${rc.demo ? `\n（演示韵书字表不完整，若不够用请选最接近的字并在 endChar 中标出）` : ''}`
      : `本句为押韵句，须与全诗同韵（${rc.groupName ?? '韵部未知'}）。`
    : '本句不限韵。';
  return [
    '你是斟韵（VerseSip）的诗词补全引擎。用户正在写诗，请补全当前句。',
    `【当前应写】${c.targetLen ? `${c.targetLen} 字` : '与原格律一致的字数'}`,
    c.prevLine ? `【上一句】${c.prevLine}` : '',
    c.nextLine ? `【下一句】${c.nextLine}` : '',
    c.prefix ? `【已写部分】${c.prefix}（从此处续写，不要重写已写部分）` : '【已写部分】无（整句新写）',
    rhymePart,
    `【输出】${JSON_ONLY}\n{"candidates":[{"line":"完整句","endChar":"句尾字"}]}`,
    '给出 3 个候选，语义与风格须与上下句协调；句尾字严格从合韵字中出（若给了合韵字）。',
  ].filter(Boolean).join('\n');
}

// 行内灰字续写：只出下一行（轻量 prompt，一个建议）
export function buildSuggestNext(a: SuggestArgs): string {
  const rc = a.rhymeConstraint;
  const rhymePart = rc
    ? rc.chars.length
      ? `下一句为押韵句，句尾字必须从合韵字中挑选，且全诗同韵（${rc.groupName ?? '同韵部'}）：\n【合韵字】${rc.chars.join('、')}${rc.demo ? `\n（演示韵书字表不完整，若不够用请选最接近的字）` : ''}`
      : `下一句为押韵句，须与全诗同韵（${rc.groupName ?? '韵部未知'}）。`
    : '下一句不限韵。';
  return [
    '你是斟韵（VerseSip）的诗词续写引擎。用户正在写诗，请给出下一句建议。',
    `【体类】${FORM_LABEL[a.form]}`,
    a.form === 'ci' ? ciPattern(a.cipaiId) : '',
    `【已写行】\n${a.written.join('\n')}`,
    a.targetLen ? `【下一句字数】${a.targetLen} 字（必须）` : '',
    styleLines(a.styleIds),
    refLines(a.refIds),
    rhymePart,
    `【输出】${JSON_ONLY}\n{"line":"下一句"}`,
    '只给一句：与已写行意脉相承、风格一致，格律合体类；不要解释。',
  ].filter(Boolean).join('\n');
}

// ── L2 体裁判定（小 prompt，秒级）：读心有所想 → form + 词牌 + 置信度 + 判词 ──
export interface JudgeArgs {
  text: string;               // 心有所想（含附加要求的合一输入）
  prefer?: 'claude' | 'codex';
  model?: string;         // 指定模型（--model/-m 透传）；空＝跟随 CLI 默认
}

export function buildJudgePrompt(a: JudgeArgs): string {
  const list = CIPAI_TUNES.map((t) => `${t.id}=${t.name}`).join('、');
  return [
    '你是斟韵（VerseSip）的体裁判定引擎。读用户的心有所想，判定最合适的体裁，只做判定不写诗。',
    `【心有所想】${a.text}`,
    '【体类】jueju=七言绝句（4句7字）；lvshi=五言律诗（8句5字）；ci=词（须给词牌）；modern=现代诗（自由分行）',
    `【词牌表】判 ci 时从这里选最衬的一个（填 id）：${list}`,
    '【判定要点】看语感与篇幅：诗意短句叙事偏唐诗；情绪小景可短令；铺陈长卷可长调；现代口语、自由分行偏 modern。用户明说体裁时照用户说的判。',
    `【输出】${JSON_ONLY}\n{"form":"jueju|lvshi|ci|modern","cipaiId":"词牌 id 或 null","confidence":"high|low","reason":"判词一句（≤15字），写判定依据，如「四句收得住，余味留在灯上」"}`,
    '拿不准就 confidence 填 low，并在 reason 里如实说；宁可明说也不要硬装确定。',
  ].filter(Boolean).join('\n');
}