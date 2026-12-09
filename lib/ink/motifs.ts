// lib/ink/motifs.ts — 画随诗走：意象词→笔触家族权重（纯提取，不碰几何）
// 一处决定：一字只归一族（词表有测试钉死）；权重＝min(1, 命中数/2)；
// 构图只认前 3 族（topMotifs，平手按族序）——意象再多，墨海也不糊。
export type MotifKind = 'shan' | 'shui' | 'yue' | 'yu' | 'zhu' | 'hua' | 'feng' | 'zhou';
export type Motifs = Record<MotifKind, number>; // 各族权重 0..1

export const KINDS: MotifKind[] = ['shan', 'shui', 'yue', 'yu', 'zhu', 'hua', 'feng', 'zhou'];

// 意象字表：山/水/月/雨雪/竹木/花/风/舟
export const MOTIF_LEXICON: Record<MotifKind, string> = {
  shan: '山峰岭崖岩石谷峦嶂峡丘岳',
  shui: '江湖河海溪潮流浪泉潭洲渡涧瀑汀浦',
  yue: '月蟾桂',
  yu: '雨雪霜露雾霭霏霖',
  zhu: '竹篁松柏林木树枝柯',
  hua: '花桃杏梅菊荷莲芳蕊蓉英',
  feng: '风吹扬飘絮柳',
  zhou: '舟船帆棹楫篷橹',
};

export const EMPTY_MOTIFS: Motifs = Object.freeze({ shan: 0, shui: 0, yue: 0, yu: 0, zhu: 0, hua: 0, feng: 0, zhou: 0 });

// 「月」的月历前缀：数字/时令/指代＋月＝月份（二月花、腊月、上月），不是月亮意象
const MONTH_PREFIX = new Set('一二三四五六七八九十腊正冬春夏秋年每几该此本上下');

// 题＋行全文 → 各族权重（纯函数：同文同权重）
export function poemMotifs(text: string): Motifs {
  const m: Motifs = { ...EMPTY_MOTIFS };
  for (const k of KINDS) {
    let n = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (!MOTIF_LEXICON[k].includes(ch)) continue;
      if (ch === '月' && i > 0 && MONTH_PREFIX.has(text[i - 1])) continue;
      n++;
    }
    m[k] = Math.min(1, n / 2);
  }
  return m;
}

// 只认前 n 族（默认 3）：权重降序、平手按族序；其余归零
export function topMotifs(m: Motifs, n = 3): Motifs {
  const kept = KINDS.filter((k) => m[k] > 0)
    .sort((a, b) => m[b] - m[a] || KINDS.indexOf(a) - KINDS.indexOf(b))
    .slice(0, n);
  const out: Motifs = { ...EMPTY_MOTIFS };
  for (const k of kept) out[k] = m[k];
  return out;
}
