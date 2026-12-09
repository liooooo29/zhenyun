// scripts/cipai-lp.test.ts — 补谱回测：blankego/LyricPatterns《欽定詞譜》数字本缺 4 调（九张机/梅花曲/薄媚/清平调辞）
// 向量纪律：期望值逐字手推自 LP 源页（a818-a821）——体块数、句式、韵位、平仄串均钉自源，不从实现输出反推。
// 机械规则（复制不创作）：○平 ●仄；着色字＝韵脚（#FF6600 平韵脚 / #3333FF 仄韵脚）；色后「協」＝叶；
// 句＝例词标点断句（。、，皆断，「、」句尾标读）；条＝至「。」（pingze 数组元素）；行（<br> 界）＝片。
import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { lpTuneVariants, lpVariant, type LpTune } from './lib/cipai-lp.ts';

const fixture = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'lp-supplement.json'), 'utf8')) as { tunes: LpTune[] };
const tune = (id: string) => {
  const t = fixture.tunes.find((x) => x.id === id);
  if (!t) throw new Error(`夹具缺调 ${id}`);
  return t;
};

describe('夹具逐字转录（LP 源页谱块）', () => {
  test('四调体块数＝源页谱块数（九张机 20 / 梅花曲 3 / 薄媚 9 / 清平调辞 3）', () => {
    expect(tune('jiuzhangji').blocks).toHaveLength(20);
    expect(tune('meihuaqu').blocks).toHaveLength(3);
    expect(tune('bomei').blocks).toHaveLength(9);
    expect(tune('qingpingdiaoci').blocks).toHaveLength(3);
  });

  test('九张机#0 例词/谱行逐字（含繁体原文与着色标记）', () => {
    const r = tune('jiuzhangji').blocks[0].rows[0];
    expect(r.example).toBe('一張機。織梭光景去如飛。蘭芳夜永愁無寐。嘔嘔軋軋。織成春恨。留著侍郎歸。');
    expect(r.exampleSimp).toContain('一张机');
    expect(r.exampleSimp).toContain('织梭光景去如飞');
    expect(r.exampleSimp).not.toContain('張');
    expect(r.pattern).toBe('●○<font color="#FF6600">○</font>　●○○●●○<font color="#FF6600">○</font>　○○●●○○<font color="#3333FF">●</font>協○○●●　●○○●　○●●○<font color="#FF6600">○</font>');
  });

  test('清平调辞#0 例词＝李白三首其一（繁体原文）', () => {
    expect(tune('qingpingdiaoci').blocks[0].rows[0].example).toBe('雲想衣裳花想容。春風拂欄露華濃。若非群玉山頭見。會向瑤台月下逢。');
    expect(tune('qingpingdiaoci').blocks[0].authorTrad).toBe('李白');
  });
});

describe('lpVariant 机械转换（期望钉自源页手推）', () => {
  test('九张机#0：六句 3-7-7-4-4-5，平仄互叶韵位 0,1,2,5（机/飞/归平，寐仄叶）', () => {
    const v = lpVariant(tune('jiuzhangji').blocks[0], 0);
    expect(v.lines).toEqual([3, 7, 7, 4, 4, 5]);
    expect(v.rhymes).toEqual([0, 1, 2, 5]);
    expect(v.stanzas).toEqual([6]);
    expect(v.tone).toBe('平韵');
    expect(v.pingze).toEqual([
      '仄平平韵', '仄平平仄仄平平韵', '平平仄仄平平仄叶', '平平仄仄句', '仄平平仄句', '平仄仄平平韵',
    ]);
    expect(v.label).toBe('正体');
  });

  test('清平调辞#0：七绝体四句 7-7-7-7，韵位 0,1,3（见/逢 韵外不押）', () => {
    const v = lpVariant(tune('qingpingdiaoci').blocks[0], 0);
    expect(v.lines).toEqual([7, 7, 7, 7]);
    expect(v.rhymes).toEqual([0, 1, 3]);
    expect(v.stanzas).toEqual([4]);
    expect(v.tone).toBe('平韵');
    expect(v.pingze).toEqual([
      '平仄平平平仄平韵', '平平仄仄仄平平韵', '仄平平仄平平仄句', '平仄平平仄仄平韵',
    ]);
    expect(v.label).toBe('正体');
  });

  test('梅花曲#0：四片九十二字（5/5/6/3/4｜5/5/3/5/4｜6/3/5/3/3/3/3｜7/6/3/5），韵位照谱色', () => {
    const v = lpVariant(tune('meihuaqu').blocks[0], 0);
    expect(v.lines).toEqual([5, 5, 6, 3, 4, 5, 5, 3, 5, 4, 6, 3, 5, 3, 3, 3, 3, 7, 6, 3, 5]);
    expect(v.lines.reduce((a, b) => a + b, 0)).toBe(92); // LP 索引 92P 吻合
    expect(v.rhymes).toEqual([1, 4, 6, 9, 12, 16, 18, 20]);
    expect(v.stanzas).toEqual([5, 5, 7, 4]);
    expect(v.tone).toBe('平韵');
    expect(v.note).toBe('刘几梅花曲三首'); // 节名「劉幾梅花曲三首」含作者「劉幾」→ 去重取节名（t2s）
  });

  test('薄媚#0 入破第一：四片各六句九十五字（23/24/24/24），韵位 11 处、多協叶，「、」句尾标读', () => {
    const v = lpVariant(tune('bomei').blocks[0], 0);
    expect(v.stanzas).toEqual([6, 6, 6, 6]);
    expect(v.lines.slice(0, 6)).toEqual([3, 3, 5, 3, 3, 6]);
    expect(v.lines.reduce((a, b) => a + b, 0)).toBe(95); // LP 索引 95X 吻合
    expect(v.rhymes).toEqual([1, 2, 4, 5, 7, 10, 11, 17, 20, 22, 23]);
    expect(v.tone).toBe('仄韵');
    // 条＝至「。」：6+5+5+6＝22 条；「妾何人、被此隆恩」合一条（读界），「天教汝、眾美兼備」同
    expect(v.pingze).toHaveLength(22);
    expect(v.pingze[8]).toBe('仄平平读仄仄平平句');
    expect(v.pingze[15]).toBe('平平仄读仄仄平仄叶');
  });
});

describe('全量不变量（35 体机械全过）', () => {
  test('每调每体都转得出：片句数和＝句数和＝例词字数＝平仄串字数', () => {
    for (const t of fixture.tunes) {
      const vs = lpTuneVariants(t);
      expect(vs).toHaveLength(t.blocks.length);
      expect(vs[0].label).toBe('正体');
      for (const v of vs) {
        const toneCount = v.pingze.join('').replace(/[韵句读叶叠]/g, '').length;
        expect(toneCount).toBe(v.example.replace(/[。，、]/g, '').length);
        expect(v.lines.reduce((a, b) => a + b, 0)).toBe(toneCount);
        expect(v.stanzas.reduce((a, b) => a + b, 0)).toBe(v.lines.length);
      }
    }
  });

  test('九张机又一体组带节注（又一體九首，無前後口號）', () => {
    const v = lpVariant(tune('jiuzhangji').blocks[11], 11);
    expect(v.note).toBe('又一体　九首，无前后口号·《乐府雅词》无名氏');
    expect(v.label).toBe('又一体（一张机）');
  });
});

describe('落盘回测（导进 lib/cipai/cipai.json 后可解析）', () => {
  test('四调入库：裸名/复合 id 均可解析，#0 在前', async () => {
    const { resolveCipai } = await import('../lib/cipai/index.ts');
    expect(resolveCipai('jiuzhangji#0')?.tune.name).toBe('九张机');
    expect(resolveCipai('bomei#0')?.tune.name).toBe('薄媚');
    expect(resolveCipai('qingpingdiaoci#0')?.variant.lines).toEqual([7, 7, 7, 7]);
    expect(resolveCipai('meihuaqu#0')?.variant.lines).toHaveLength(21);
  });
});
