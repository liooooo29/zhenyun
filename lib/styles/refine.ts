// lib/styles/refine.ts
// AI 精炼风格锚点（纯逻辑：prompt 构造＋解析＋贴词表）——用户只丢作者名/诗词，
// 精炼出名帖四件套（名/标签/要点/体裁），编辑活归 AI 不归用户。
// 解析失败返回 null（调用方重试一次）；要点恒收 3 条（schema 合同同 styles.json）。
import { shifengWords, type ShifengWord } from './shifeng';

export interface RefinedAnchor {
  name: string;      // '纳兰性德 · 婉约凄清'
  tags: string[];    // 风格标签（≤2）
  points: string[];  // 创作要点（恒 3）
  forms: string[];   // 体裁亲和（shi/ci/modern 子集）
  suggestRefs: string[]; // 代表作篇目名（≤3，入库前供用户认领）
}

const FORMS = new Set(['shi', 'ci', 'modern']);

export function refinePrompt(input: string): string {
  const isPoem = input.trim().split('\n').length >= 2 || input.length > 60;
  return [
    '你是古典与现代诗的风格编辑。把下面给的' + (isPoem ? '诗词作品' : '诗人') + '精炼成一条风格锚点，只输出 JSON：',
    '{"name":"诗人 · 二字或四字风格","tags":["风格词","最多两个"],"points":["创作要点1","创作要点2","创作要点3"],"forms":["shi"|"ci"|"modern"任选],"suggestRefs":["代表作篇目名，最多三个"]}',
    '要求：points 各写意象取向/句式特征/用词习惯一类的笔法要点，一句一条；不要解释，只输出 JSON。',
    '输入：',
    input.trim(),
  ].join('\n');
}

// 解析：容忍 ```json 包裹与前后杂文；非法值收窄不抛——点数收 3、标签收 2、体裁过滤
export function parseRefined(text: string): RefinedAnchor | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return null;
  }
  const o = raw as Record<string, unknown>;
  const name = typeof o.name === 'string' ? o.name.trim() : '';
  const tags = arr(o.tags).slice(0, 2);
  const points = arr(o.points).slice(0, 3);
  const forms = arr(o.forms).filter((f) => FORMS.has(f)).slice(0, 3);
  const suggestRefs = arr(o.suggestRefs).slice(0, 3);
  if (!name || points.length < 1) return null;
  while (points.length < 3) points.push(points[points.length - 1] ?? '');
  return { name, tags, points, forms, suggestRefs };
}

function arr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim()) : [];
}

// 贴词表：标签按别名最长匹配既有诗风词（shifeng）；贴不上的原样带出（新词入库时加词表）
export function snapToWords(tags: string[]): { word: ShifengWord | null; tag: string }[] {
  return tags.map((tag) => {
    const hit = shifengWords().find((w) => w.aliases.some((a) => tag.includes(a) || a.includes(tag)));
    return { word: hit ?? null, tag };
  });
}
