// lib/flow/kai.ts
// 开栏计划（经折装）：竖排长内容怎么折开——一开装得下（≤maxPer 栏）就随文宽一开；
// 超出折多开、开宽均匀（K=⌈n/开数⌉，greedy 填），末开空栏界行补满。
// 空栏是真本常态：文尽了界行还在，版面是「没写满」不是「缺内容」。
export function kaiPlan(n: number, maxPer = 12): { sizes: number[]; pad: number[] } {
  if (n <= maxPer) return { sizes: [n], pad: [0] };
  const b = Math.ceil(n / maxPer);
  const K = Math.ceil(n / b);
  const sizes: number[] = [];
  let left = n;
  for (let k = 0; k < b; k++) {
    const take = k === b - 1 ? left : K;
    sizes.push(take);
    left -= take;
  }
  return { sizes, pad: sizes.map((s) => K - s) };
}
