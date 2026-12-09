// scripts/cipai-repair.test.ts — 黑名单 145 体修复的回归网（复制不创作：修复只做机械还原，绝不发明格律）
// 夹具＝couyun 原库原文逐字复制（cipai-repair.fixtures.json）；期望值从例词/整片平仄串/原文标点推，与实现无关。
// 「每一个都需要能够处理成功」的机器保证：逐例过闸＋落盘黑名单清零。
import { describe, expect, test } from 'bun:test';
import { convertVariant, repairVariant, ciSepLens, type RawVariant } from './lib/cipai-convert';

const fx = require('./cipai-repair.fixtures.json') as Record<string, RawVariant & { ge_lyu_str: string }>;
const repair = (key: string) => {
  const [name, vi] = key.split('#');
  return repairVariant(fx[key], name, Number(vi));
};
const ok = (key: string) => {
  const r = convertVariant(repair(key).raw);
  if ('fail' in r) throw new Error(`${key} 闸不过：${r.fail}`);
  return r;
};
/** 修复后逐子句平仄串必须＝整片平仄串切片（复制保真） */
const glsRuns = (key: string): string[] => {
  const raw = repair(key).raw;
  const gls = Array.isArray(raw.ge_lyu_str) ? raw.ge_lyu_str.join('') : raw.ge_lyu_str ?? '';
  const runs: string[] = [];
  let off = 0;
  for (const entry of raw.ci_sep) {
    for (const n of ciSepLens(entry)) { runs.push(gls.slice(off, off + n)); off += n; }
  }
  return runs;
};
const toneRuns = (seps: string[]): string[] => {
  const TONE = new Set(['平', '仄', '中']);
  const MARKERS = new Set(['韵', '句', '读', '叠', '换', '叶', '重']);
  const runs: string[] = [];
  for (const sep of seps) {
    let cur = '';
    for (let i = 0; i < sep.length; i++) {
      const ch = sep[i];
      if (ch === '　') continue;
      if (TONE.has(ch)) { cur += ch; continue; }
      if (MARKERS.has(ch)) {
        if (ch === '换') { const m = sep.slice(i + 1).match(/^(?:[平仄][叶韵]|[叶韵])/); if (m) i += m[0].length; }
        runs.push(cur); cur = '';
      }
    }
    if (cur) runs.push(cur);
  }
  return runs;
};

describe('G1 截齐：谱面平仄串多字，按整片平仄串与例词截齐', () => {
  // 韵位钉自夹具 yun_classify（两体皆换韵两组，组序按韵位出场）：南乡子#3 {0:[5,12],-1:[19,22,29]}；玉蝴蝶#1 {0:[5,10,15,20,31,36,41],-2:[23,26]}
  test.each([
    ['南乡子#3', [3, 3, 7, 7, 3, 7], [[1, 2], [3, 4, 5]]],
    ['玉蝴蝶#1', [3, 3, 5, 5, 5, 3, 3, 5, 5, 5], [[1, 2, 3, 4, 7, 8, 9], [5, 6]]],
  ])('%s 过闸，句式/韵位照例词', (key, lines, rhymes) => {
    const { notes } = repair(key);
    expect(notes.join('；')).toContain('截齐');
    const r = ok(key);
    expect(r.lines).toEqual(lines);
    expect(r.rhymes).toEqual(rhymes);
    expect(toneRuns(repair(key).raw.ge_lyu_sep)).toEqual(glsRuns(key));
  });
});

describe('G0 和声剥离＋和声缝隙归并', () => {
  test('竹枝#0：和声字（竹枝/女儿）剥离，例词 4+3 缝归并成七言句', () => {
    const { notes } = repair('竹枝#0');
    expect(notes.join('；')).toContain('和声字');
    expect(notes.join('；')).toContain('归并');
    const r = ok('竹枝#0');
    expect(r.lines).toEqual([7, 7]);
    expect(r.rhymes).toEqual([0, 1]);
  });

  test('竹枝#2：句位（暮 非韵）与和声缝分开——只并和声缝，句尾不并', () => {
    const r = ok('竹枝#2');
    expect(r.lines).toEqual([7, 7, 7, 7]);
    expect(r.rhymes).toEqual([0, 1, 3]); // 韵位 [6,13,27]：花/斜/鸦，「暮」不入韵
  });

  test('采莲子#0：只剥和声字（举棹/年少），例词本就对齐不动', () => {
    const r = ok('采莲子#0');
    expect(r.lines).toEqual([7, 7, 7, 7]);
    expect(r.rhymes).toEqual([0, 1, 3]);
  });
});

describe('结构性缺条：按整片平仄串＋原文标点回补（字字有出处）', () => {
  test('雨中花令#10：谱面夹注错拆缺字，整段按 gls＋例词重切 15 子句', () => {
    const r = ok('雨中花令#10');
    expect(r.lines).toEqual([7, 3, 4, 3, 5, 3, 4, 3, 5, 3, 5, 4, 5, 3, 4]);
    expect(r.rhymes).toEqual([0, 2, 4, 6, 8, 10, 12, 14]);
    expect(toneRuns(repair('雨中花令#10').raw.ge_lyu_sep)).toEqual(glsRuns('雨中花令#10'));
  });

  test('贺圣朝#8：谱面脱末句，按 gls 补「把从前、泪来做水，流也流到伊行」', () => {
    const { notes } = repair('贺圣朝#8');
    expect(notes.join('；')).toContain('把从前');
    const r = ok('贺圣朝#8');
    expect(r.lines).toEqual([4, 4, 4, 3, 4, 5, 4, 4, 4, 3, 4, 6]);
    expect(r.rhymes).toEqual([2, 5, 8, 11]); // 韵位补句尾 48（同牌 49 字体皆收）
  });

  test('瑞鹤仙#14：尾和声「也」有调位而谱面失条，补 1 字句', () => {
    const r = ok('瑞鹤仙#14');
    expect(r.lines.length).toBe(37);
    expect(r.lines.at(-1)).toBe(1);
    expect(r.lines.reduce((a, b) => a + b, 0)).toBe(102);
  });

  test('水龙吟#23：末「些」有词有调而谱面失条，补 1 字句（条数 10→11）', () => {
    const r = ok('水龙吟#23');
    expect(r.lines.length).toBe(33);
    expect(r.lines.at(-1)).toBe(1);
    expect(r.lines.reduce((a, b) => a + b, 0)).toBe(102);
  });
});

describe('修复纪律', () => {
  const all = Object.keys(fx);

  test.each(all)('%s 修复后逐子句平仄串＝整片平仄串切片（复制保真）', (key) => {
    expect(toneRuns(repair(key).raw.ge_lyu_sep)).toEqual(glsRuns(key));
  });

  test.each(all)('%s 幂等：修两遍＝修一遍', (key) => {
    const once = repair(key).raw;
    const [name, vi] = key.split('#');
    const twice = repairVariant(once, name, Number(vi)).raw;
    expect(twice).toEqual(once);
  });

  test('如梦令#0（干净体）不误伤：原样进出、零留痕', () => {
    const { raw, notes } = repair('如梦令#0');
    expect(notes).toEqual([]);
    expect(raw.ge_lyu_sep).toEqual(fx['如梦令#0'].ge_lyu_sep);
    expect(raw.ci_sep).toEqual(fx['如梦令#0'].ci_sep);
    expect(raw.rhyme_pos).toEqual(fx['如梦令#0'].rhyme_pos);
  });

  test('前置不符即抛，绝不猜修（拿错键打不开锁）', () => {
    expect(() => repairVariant(fx['贺圣朝#8'], '瑞鹤仙', 14)).toThrow(/前置不符/);
    expect(() => repairVariant(fx['南乡子#3'], '水龙吟', 23)).toThrow(/前置不符/);
  });
});

describe('落盘回归（重跑 import-cipu.ts 后生效）', () => {
  const data = require('../lib/cipai/cipai.json') as {
    cipai: Array<{ name: string; variants: Array<{ id: string; lines: number[]; note?: string }> }>;
  };
  const bl = require('../lib/cipai/cipai-blacklist.json') as { items: unknown[] };

  test('黑名单清零：145 失败体一个不落全部复活', () => {
    expect(bl.items).toEqual([]);
  });

  test.each([
    ['南乡子', '#3', [3, 3, 7, 7, 3, 7]],
    ['竹枝', '#0', [7, 7]],
    ['采莲子', '#0', [7, 7, 7, 7]],
    ['雨中花令', '#10', [7, 3, 4, 3, 5, 3, 4, 3, 5, 3, 5, 4, 5, 3, 4]],
    ['贺圣朝', '#8', [4, 4, 4, 3, 4, 5, 4, 4, 4, 3, 4, 6]],
    ['水龙吟', '#23', [6, 1, 5, 1, 4, 4, 3, 1, 4, 4, 3, 1, 5, 4, 3, 2, 1, 5, 1, 6, 1, 4, 4, 3, 1, 4, 4, 3, 1, 5, 4, 3, 1]],
  ])('%s%s 在库且句式正确', (name, suffix, lines) => {
    const v = data.cipai.find((t) => t.name === name)?.variants.find((x) => x.id.endsWith(suffix));
    expect(v).toBeDefined();
    expect(v!.lines).toEqual(lines);
    expect(v!.note ?? '').not.toBe('');
  });
});
