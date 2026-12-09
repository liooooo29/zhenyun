// scripts/numOf.test.ts — 行号制式（一处决定：09 数字极简＝mono 零补位，古典主题＝中文序号）
// 红→绿：lib/text/cnNum.ts numOf（09 DOM 行号对齐 share numMono 的 01/02）
import { describe, expect, it } from 'bun:test';
import { cnNum, numOf } from '../lib/text/cnNum.ts';

describe('行号制式 numOf', () => {
  it('mono 制式零补位（09 两面同 01/02）', () => {
    expect(numOf('mono', 1)).toBe('01');
    expect(numOf('mono', 9)).toBe('09');
    expect(numOf('mono', 12)).toBe('12');
    expect(numOf('mono', 100)).toBe('100'); // 超两位不截
  });

  it('默认中文序号不回归（古典主题行号仍是一/二）', () => {
    expect(numOf(undefined, 1)).toBe('一');
    expect(numOf(undefined, 12)).toBe('十二');
    expect(numOf(undefined, 3)).toBe(cnNum(3));
  });
});
