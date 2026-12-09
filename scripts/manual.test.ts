// scripts/manual.test.ts
// 自写台：诗体 → 形态/变体/骨架 + 换体裁整行数 + 近作一条变诗稿（纯函数，红→绿）
import { describe, expect, it } from 'bun:test';
import {
  MANUAL_TYPES, formOfManual, variantOfManual, manualTypeOf, scaffoldOf, resizeLines, poemStateOfWork,
} from '../lib/flow/manual.ts';
import { formLabel } from '../lib/flow/settings.ts';

describe('诗体选择 → 形态与骨架', () => {
  it('六种诗体各有形态：绝句 jueju、律诗 lvshi、词 ci、现代诗 modern', () => {
    expect(MANUAL_TYPES).toEqual(['七绝', '五绝', '七律', '五律', '词', '现代诗']);
    expect(formOfManual('七绝')).toBe('jueju');
    expect(formOfManual('五绝')).toBe('jueju');
    expect(formOfManual('七律')).toBe('lvshi');
    expect(formOfManual('五律')).toBe('lvshi');
    expect(formOfManual('词')).toBe('ci');
    expect(formOfManual('现代诗')).toBe('modern');
  });

  it('五七是绝/律的变体标记；词与现代诗没有', () => {
    expect(variantOfManual('五绝')).toBe('五绝');
    expect(variantOfManual('七律')).toBe('七律');
    expect(variantOfManual('词')).toBeNull();
    expect(variantOfManual('现代诗')).toBeNull();
  });

  it('骨架句数：绝句 4 句、律诗 8 句、词看词牌、现代诗 4 句起步（全空行）', () => {
    expect(scaffoldOf('七绝', null)).toHaveLength(4);
    expect(scaffoldOf('五绝', null)).toHaveLength(4);
    expect(scaffoldOf('七律', null)).toHaveLength(8);
    expect(scaffoldOf('五律', null)).toHaveLength(8);
    // 词看词牌：句数随词牌变（如梦令 7 句、清平乐 8 句——句数钉自源库/旧表，非实现输出）
    expect(scaffoldOf('词', 'rumengling#0')).toHaveLength(7);
    expect(scaffoldOf('词', 'qingpingle#L')).toHaveLength(8);
    expect(scaffoldOf('现代诗', null)).toHaveLength(4);
    expect(scaffoldOf('七绝', null).every((l) => l === '')).toBe(true);
  });

  it('变体 ↔ 诗体往返：存档载入认回原诗体（没有变体按七绝/七律兜）', () => {
    expect(manualTypeOf('jueju', '五绝')).toBe('五绝');
    expect(manualTypeOf('lvshi', '五律')).toBe('五律');
    expect(manualTypeOf('jueju', null)).toBe('七绝');
    expect(manualTypeOf('lvshi', null)).toBe('七律');
    expect(manualTypeOf('ci', null)).toBe('词');
    expect(manualTypeOf('modern', null)).toBe('现代诗');
  });
});

describe('换体裁整行数（留字不丢）', () => {
  it('加长补空行、缩短裁尾、同长不动', () => {
    expect(resizeLines(['a', 'b'], 4)).toEqual(['a', 'b', '', '']);
    expect(resizeLines(['a', 'b', 'c', 'd'], 2)).toEqual(['a', 'b']);
    expect(resizeLines(['a'], 1)).toEqual(['a']);
    expect(resizeLines([], 2)).toEqual(['', '']);
  });
});

describe('诗题小字认五七（近作载入也认得）', () => {
  it('变体直出「唐诗 · 五绝」，没有变体走原样', () => {
    expect(formLabel('七绝', null, '五绝')).toBe('唐诗 · 五绝');
    expect(formLabel('七绝', null, '七律')).toBe('唐诗 · 七律');
    expect(formLabel('七绝', null, '七绝')).toBe('唐诗 · 七绝');
    expect(formLabel('七绝', null, null)).toBe('唐诗 · 七绝');
    expect(formLabel('词', '如梦令', null)).toBe('宋词 · 如梦令');
    expect(formLabel('现代诗', null, null)).toBe('现代诗');
  });
});

describe('近作一条 → 自写诗稿（侧栏载入的字段落位）', () => {
  it('字段落位 + 形态兜底 + 韵书/孤雁照录', () => {
    const s = poemStateOfWork({
      id: 'w1', title: '山行', subject: '秋日山行', form: 'lvshi', variant: '五律',
      cipaiId: null, lines: ['远上寒山石径斜', '白云生处有人家'],
      styleIds: ['shen-yu'], refIds: [], extra: '旧注', book: 'xinyun', loneGoose: 'out',
    });
    expect(s.title).toBe('山行');
    expect(s.intent).toBe('秋日山行');
    expect(s.form).toBe('lvshi');
    expect(s.variant).toBe('五律');
    expect(s.lines).toEqual(['远上寒山石径斜', '白云生处有人家']);
    expect(s.book).toBe('xinyun');
    expect(s.loneGoose).toBe('out');
    expect(s.extra).toBe('旧注');
  });

  it('坏形态兜成绝句；旧档缺项给默认（题全文退用诗题）', () => {
    const s = poemStateOfWork({
      id: 'w2', title: '静夜思', form: 'songshi', lines: ['床前明月光'],
    });
    expect(s.form).toBe('jueju');
    expect(s.variant).toBeNull();
    expect(s.intent).toBe('静夜思');
    expect(s.book).toBe('pingshui');
    expect(s.loneGoose).toBe('off');
    expect(s.styleIds).toEqual([]);
    expect(s.refIds).toEqual([]);
  });
});
