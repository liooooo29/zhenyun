// scripts/cipai-convert.test.ts — 词谱转换纯逻辑单测
// 夹具纪律：parseSep 向量＝语法规则；convertVariant 用 couyun 真字段（归字谣原样）；
// 合成向量只测换韵嵌套逻辑，不冒充词谱数据。
import { describe, expect, test } from 'bun:test';
import { ciSepLens, convertVariant, parseSep, splitExample } from './lib/cipai-convert';

describe('parseSep', () => {
  test('单句韵：平韵＝一字句押韵', () => {
    expect(parseSep('平韵')).toEqual([{ len: 1, endOffset: 0, marker: '韵', tone: '平' }]);
  });
  test('句＋韵分句：字符位连续计', () => {
    expect(parseSep('平平仄句中仄仄平平韵')).toEqual([
      { len: 3, endOffset: 2, marker: '句', tone: '仄' },
      { len: 5, endOffset: 7, marker: '韵', tone: '平' },
    ]);
  });
  test('读＝分行（满江红 4/3/4 惯例）', () => {
    expect(parseSep('中仄中平中仄读仄平平韵')).toEqual([
      { len: 6, endOffset: 5, marker: '读', tone: '仄' },
      { len: 3, endOffset: 8, marker: '韵', tone: '平' },
    ]);
  });
  test('换＋「仄韵」标签吞掉，只收一句', () => {
    expect(parseSep('中平平仄仄换仄韵')).toEqual([{ len: 5, endOffset: 4, marker: '换', tone: '仄' }]);
  });
  test('换＋「叶」标签吞掉', () => {
    expect(parseSep('仄平平仄仄换叶')).toEqual([{ len: 5, endOffset: 4, marker: '换', tone: '仄' }]);
  });
  test('换后跟格律字＝句子还在走，不吃标签', () => {
    expect(parseSep('平平仄换平平仄韵')).toEqual([
      { len: 3, endOffset: 2, marker: '换', tone: '仄' },
      { len: 3, endOffset: 5, marker: '韵', tone: '仄' },
    ]);
  });
  test('叠＝叠句收尾', () => {
    expect(parseSep('平仄平平叠')).toEqual([{ len: 4, endOffset: 3, marker: '叠', tone: '平' }]);
  });
  test('未知字符抛（格式级意外不静默）', () => {
    expect(() => parseSep('平竹')).toThrow('未知字符');
  });
  test('标记没收尾＝残段标记', () => {
    expect(parseSep('平平')).toEqual([{ len: 2, endOffset: 1, marker: '', tone: '平', residue: true }]);
  });
});

describe('splitExample / ciSepLens', () => {
  test('例词标点拆句：句读标点都算句界', () => {
    expect(splitExample('归。猎猎薰风飐绣旗。拦教住，重举送行杯。')).toEqual([1, 7, 3, 5]);
  });
  test('ci_sep 用全角空格拆分句', () => {
    expect(ciSepLens('拦教住　重举送行杯')).toEqual([3, 5]);
  });
});

describe('convertVariant', () => {
  // 归字谣（couyun cipai_1 体0 原字段）
  const guiziyao = {
    ge_lyu_sep: ['平韵', '中仄平平中仄平韵', '平平仄句中仄仄平平韵'],
    ci_sep: ['归', '猎猎薰风飐绣旗', '拦教住　重举送行杯'],
    rhyme_pos: [0, 7, 15],
    yun_classify: { '0': [0, 7, 15] },
    origin: '归。猎猎薰风飐绣旗。拦教住，重举送行杯。',
    ge_lyu_str: '平中仄平平中仄平平平仄中仄仄平平',
  };

  test('归字谣：句数/韵位/分片/韵声', () => {
    const r = convertVariant(guiziyao);
    expect('fail' in r ? r.fail : r).toEqual({
      lines: [1, 7, 3, 5],
      rhymes: [0, 1, 3],
      stanzas: [4],
      tone: '平韵',
      phrases: [
        { len: 1, endOffset: 0, marker: '韵', tone: '平' },
        { len: 7, endOffset: 7, marker: '韵', tone: '平' },
        { len: 3, endOffset: 10, marker: '句', tone: '仄' },
        { len: 5, endOffset: 15, marker: '韵', tone: '平' },
      ],
    });
  });

  test('换韵两组：rhymes 嵌套（清平乐/虞美人约定）', () => {
    const r = convertVariant({
      ge_lyu_sep: ['平平仄韵', '仄仄平换仄韵', '平仄韵', '仄平平换平韵'],
      ci_sep: ['天边月', '檐外雪', '灯灭', '又圆缺'],
      rhyme_pos: [2, 5, 7, 10],
      yun_classify: { '0': [2, 7], '1': [5, 10] },
      origin: '天边月。檐外雪。灯灭。又圆缺。',
    });
    expect('fail' in r ? r.fail : r).toMatchObject({
      lines: [3, 3, 2, 3],
      rhymes: [[0, 2], [1, 3]],
      tone: '换韵',
    });
  });

  test('yun_classify 负号编码（叠句韵位）取绝对值归一', () => {
    const r = convertVariant({
      ...guiziyao,
      yun_classify: { '0': [0, 7, -15] },
    });
    expect('fail' in r ? r.fail : r.rhymes).toEqual([0, 1, 3]);
  });

  test('换韵组序按韵位出场（键名可负号乱序）', () => {
    const r = convertVariant({
      ge_lyu_sep: ['平平仄韵', '仄仄平换仄韵', '平仄韵', '仄平平换平韵'],
      ci_sep: ['天边月', '檐外雪', '灯灭', '又圆缺'],
      rhyme_pos: [2, 5, 7, 10],
      yun_classify: { '2': [2, 7], '-9': [5, 10] }, // 键名乱序：-9 的组韵位反而靠后
      origin: '天边月。檐外雪。灯灭。又圆缺。',
    });
    expect('fail' in r ? r.fail : r.rhymes).toEqual([[0, 2], [1, 3]]);
  });

  test('闸：韵位不在句尾 → fail', () => {
    const r = convertVariant({ ...guiziyao, rhyme_pos: [1, 7, 15] });
    expect(r).toEqual({ fail: 'G3 韵位 1 不在句尾' });
  });

  test('闸：谱词句字数不合 → fail', () => {
    const r = convertVariant({ ...guiziyao, ci_sep: ['归', '猎猎薰风飐绣', '拦教住　重举送行杯'] });
    expect('fail' in r && r.fail.startsWith('G1')).toBe(true);
  });

  test('闸：例词标点拆句不合 → fail', () => {
    const r = convertVariant({ ...guiziyao, origin: '归，猎猎薰风飐绣旗，拦教住重举送行杯' });
    expect('fail' in r && r.fail.startsWith('G5')).toBe(true);
  });
});
