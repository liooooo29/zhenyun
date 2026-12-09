// lib/engine/suggest.ts — 灰字续写的纯逻辑：锚点行位 + 行字数（视图态辅助，不进 PoemState）
import type { Form } from './prompts/templates.ts';
import { resolveCipai } from '../cipai/index.ts';

/** 下一处灰字建议的行位 = 末条已写行之后的空行；无已写行或已写满 → null */
export function nextSuggestionIndex(lines: string[]): number | null {
  let last = -1;
  for (let i = 0; i < lines.length; i++) if (lines[i].trim() !== '') last = i;
  if (last < 0 || last + 1 >= lines.length) return null;
  return last + 1;
}

/** 目标行字数：绝/律看五七变体（无变体按七绝/五律，AI 稿的默认）、词牌按句式、现代诗不限 */
export function lineTargetLen(form: Form, cipaiId: string | undefined, index: number, variant?: string | null): number | undefined {
  if (form === 'jueju') return variant === '五绝' ? 5 : 7;
  if (form === 'lvshi') return variant === '七律' ? 7 : 5;
  if (form === 'ci' && cipaiId) {
    return resolveCipai(cipaiId)?.variant.lines[index];
  }
  return undefined;
}

/** 打字现场（未落盘的草稿）；null＝没有正在写的行 */
export interface GhostTyping { index: number; text: string }

/**
 * 灰字目标行位：打了一半就地续尾（prefix＝已打的字），没打字锚下一空行整句（prefix 空）。
 * 这一处定「补什么」；两种形态共用一套 Tab 采纳。
 */
export function ghostTarget(lines: string[], typing: GhostTyping | null): { index: number; prefix: string } | null {
  if (typing && typing.text.trim() !== '') return { index: typing.index, prefix: typing.text };
  const index = nextSuggestionIndex(lines);
  return index === null ? null : { index, prefix: '' };
}

/** 续尾灰字只浮尾巴：建议得接在已打字后面才显；接不上/没得续/没打字 → null（不浮） */
export function ghostSuffix(full: string, typed: string): string | null {
  if (!typed) return null;
  if (!full.startsWith(typed)) return null;
  const rest = full.slice(typed.length);
  return rest === '' ? null : rest;
}
