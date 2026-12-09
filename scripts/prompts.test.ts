// scripts/prompts.test.ts — 模板内伤回归（三处）：
// 1) modern 要点不漏进绝句/律诗；2) book 未传不漏 undefined；3) 【输出】示例是合法 JSON（无省略号）
import { describe, it, expect } from 'bun:test';
import {
  buildGenerate, buildComplete, buildSuggestNext, buildJudgePrompt,
  type GenerateArgs,
} from '../lib/engine/prompts/templates.ts';

// 【输出】后的示例 JSON（首个花括号块）——模型照抄它，必须可解析
function exampleOf(prompt: string): string {
  const m = prompt.split('【输出】')[1]?.match(/\{.*\}/);
  return m?.[0] ?? '';
}

describe('模板要点分体裁（modern 提示不漏进诗体）', () => {
  it('七绝要点无 modern 字样', () => {
    const p = buildGenerate({ form: 'jueju', book: 'pingshui', title: '山行' });
    expect(p.includes('modern')).toBe(false);
    expect(p.includes('分行自由')).toBe(false);
  });
  it('五律要点无 modern 字样', () => {
    const p = buildGenerate({ form: 'lvshi', book: 'pingshui', title: '山行' });
    expect(p.includes('modern')).toBe(false);
    expect(p.includes('分行自由')).toBe(false);
  });
  it('现代诗要点保留分行自由', () => {
    const p = buildGenerate({ form: 'modern', book: 'pingshui', title: '夜归' });
    expect(p.includes('分行自由')).toBe(true);
  });
});

describe('【韵书】行不漏 undefined（book 未传边界）', () => {
  it('book 缺失 → 无 undefined 字样', () => {
    const p = buildGenerate({ form: 'jueju', title: '山行' } as unknown as GenerateArgs);
    expect(p.includes('undefined')).toBe(false);
    expect(p.includes('【韵书】')).toBe(true);
  });
});

describe('【输出】示例是合法 JSON（无省略号）', () => {
  it('buildGenerate 示例可解析', () => {
    const ex = exampleOf(buildGenerate({ form: 'jueju', book: 'pingshui', title: '山行' }));
    expect(ex.length).toBeGreaterThan(0);
    expect(() => JSON.parse(ex)).not.toThrow();
  });
  it('buildComplete 示例可解析', () => {
    expect(() => JSON.parse(exampleOf(buildComplete({ prefix: '' })))).not.toThrow();
  });
  it('buildSuggestNext 示例可解析', () => {
    const p = buildSuggestNext({ written: ['床前明月光'], form: 'jueju' });
    expect(() => JSON.parse(exampleOf(p))).not.toThrow();
  });
  it('buildJudgePrompt 示例可解析', () => {
    expect(() => JSON.parse(exampleOf(buildJudgePrompt({ text: '夜归' })))).not.toThrow();
  });
  it('诗题带引号也不打碎生成示例', () => {
    const p = buildGenerate({ form: 'jueju', book: 'pingshui', title: '他说"夜归"' });
    expect(() => JSON.parse(exampleOf(p))).not.toThrow();
  });
});
