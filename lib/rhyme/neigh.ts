// lib/rhyme/neigh.ts
// 近体诗邻韵组（孤雁出群/入群时首句或末句可借邻韵）；以平水韵韵目为单位
export const NEIGH_GROUPS: string[][] = [
  ['上平一东', '上平二冬'],
  ['上平三江', '下平七阳'],
  ['上平四支', '上平五微', '上平八齐', '上平十灰'],
  ['上平九佳', '上平十灰'],
  ['上平六鱼', '上平七虞'],
  ['上平十一真', '上平十二文', '上平十三元'],
  ['上平十三元', '上平十四寒', '上平十五删', '下平一先'],
  ['下平二萧', '下平三肴', '下平四豪'],
  ['下平八庚', '下平九青', '下平十蒸'],
  ['下平十三覃', '下平十四盐', '下平十五咸'],
  // 独用：下平五歌 六麻 十一尤 十二侵
];

/** 某韵目所在邻韵组（含自身） */
export function neighbors(name: string): Set<string> {
  for (const g of NEIGH_GROUPS) if (g.includes(name)) return new Set(g);
  return new Set([name]);
}

export function isNeighbor(a: string, b: string): boolean {
  return neighbors(a).has(b);
}