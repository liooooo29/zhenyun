// lib/text/cnNum.ts — 中文序号：一…十、十一、二十……（1-99；行号/页次共吃一份）
// 从 components/editor/LineBlock 提出：分享版心页次是纯 lib 画的，不能反吃 React 组件
const CN_UNITS = ['', '十', '二十', '三十', '四十', '五十', '六十', '七十', '八十', '九十'];
const CN_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function cnNum(n: number) {
  if (n <= 0 || n > 99) return String(n);
  return CN_UNITS[Math.floor(n / 10)] + CN_DIGITS[n % 10];
}

// 行号制式：09 数字极简＝mono 零补位 01/02（对齐分享面 numMono）；省略＝中文序号（古典主题）
export type NumeralStyle = 'mono' | undefined;
export function numOf(style: NumeralStyle, n: number): string {
  return style === 'mono' ? String(n).padStart(2, '0') : cnNum(n);
}
