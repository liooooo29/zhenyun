// scripts/suggest.test.ts
// 灰字续写纯逻辑：目标行位（空行整句 / 半句续尾）+ 续尾灰字显示 + 五七变体行字数（红→绿）
import { describe, expect, it } from 'bun:test';
import { ghostSuffix, ghostTarget, lineTargetLen } from '../lib/engine/suggest.ts';

describe('行字数变体 lineTargetLen', () => {
  it('绝句默认七言，五绝变五言', () => {
    expect(lineTargetLen('jueju', undefined, 0)).toBe(7);
    expect(lineTargetLen('jueju', undefined, 0, '七绝')).toBe(7);
    expect(lineTargetLen('jueju', undefined, 0, '五绝')).toBe(5);
  });
  it('律诗默认五言，七律变七言', () => {
    expect(lineTargetLen('lvshi', undefined, 3)).toBe(5);
    expect(lineTargetLen('lvshi', undefined, 3, '五律')).toBe(5);
    expect(lineTargetLen('lvshi', undefined, 3, '七律')).toBe(7);
  });
});

describe('灰字目标 ghostTarget', () => {
  it('没打字：锚下一空行（整句建议）', () => {
    expect(ghostTarget(['', '', '', ''], null)).toBeNull();
    expect(ghostTarget(['床前明月光', '', '', ''], null)).toEqual({ index: 1, prefix: '' });
    expect(ghostTarget(['一', '二', '三', '四'], null)).toBeNull();
  });
  it('打了一半：就地续尾（半句补全）', () => {
    expect(ghostTarget(['', '', '', ''], { index: 0, text: '空山新雨' })).toEqual({ index: 0, prefix: '空山新雨' });
    expect(ghostTarget(['一', '二', '', ''], { index: 0, text: '甲乙' })).toEqual({ index: 0, prefix: '甲乙' });
  });
  it('只打了空白：按没打字算', () => {
    expect(ghostTarget(['床前明月光', '', '', ''], { index: 1, text: '  ' })).toEqual({ index: 1, prefix: '' });
  });
});

describe('续尾灰字 ghostSuffix', () => {
  it('接得上：只浮尾巴', () => {
    expect(ghostSuffix('空山新雨月来迟', '空山新雨')).toBe('月来迟');
    expect(ghostSuffix('空山新雨月来迟', '空')).toBe('山新雨月来迟');
  });
  it('接不上 / 没得续 / 没打字：不浮', () => {
    expect(ghostSuffix('空山新雨月来迟', '明')).toBeNull();
    expect(ghostSuffix('空山新雨月来迟', '')).toBeNull();
    expect(ghostSuffix('空山新雨月来迟', '空山新雨月来迟')).toBeNull();
  });
});
