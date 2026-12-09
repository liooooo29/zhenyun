// scripts/refine.test.ts — AI 精炼锚点纯逻辑：prompt 构造＋解析兜底＋贴词表
import { describe, expect, it } from 'bun:test';
import { parseRefined, refinePrompt, snapToWords } from '../lib/styles/refine';

describe('精炼锚点＝用户丢作者/诗词，AI 出四件套', () => {
  it('prompt 带输入与 JSON 合同（诗/人两种口径）', () => {
    expect(refinePrompt('李白')).toContain('李白');
    expect(refinePrompt('李白')).toContain('"points"');
    expect(refinePrompt('床前明月光\n疑是地上霜')).toContain('诗词作品');
    expect(refinePrompt('李白')).toContain('诗人');
  });

  it('解析：容 ```json 包裹，点数恒收 3、标签收 2、体裁过滤、缺名判 null', () => {
    const t = '```json\n{"name":"纳兰性德 · 婉约凄清","tags":["婉约","凄清","多余"],"points":["哀感顽艳","小令见长"],"forms":["ci","bogus"],"suggestRefs":["饮水词"]}\n```';
    const r = parseRefined(t)!;
    expect(r.name).toBe('纳兰性德 · 婉约凄清');
    expect(r.tags).toHaveLength(2);
    expect(r.points).toHaveLength(3); // 2 条补齐到 3
    expect(r.forms).toEqual(['ci']);
    expect(parseRefined('没有 JSON')).toBeNull();
    expect(parseRefined('{"tags":["x"]}')).toBeNull(); // 无名无点＝废
  });

  it('贴词表：别名最长匹配既有诗风词，贴不上原样带出', () => {
    const s = snapToWords(['豪放', '玄言怪']);
    expect(s[0].word?.id).toBe('haofang');
    expect(s[1].word).toBeNull();
    expect(s[1].tag).toBe('玄言怪');
  });
});
