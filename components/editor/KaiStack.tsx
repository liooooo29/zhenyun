import type { ReactNode } from 'react';
import { kaiPlan } from '@/lib/flow/kai';
import KeBanXin from './KeBanXin';

// 开叠（经折装）：kaiPlan 定开栏，末开空栏界行补满（文尽栏在）。
// banxinLabel＝06 版心小字：插在每开半栏缝（右半叶｜版心｜左半叶），页次随开翻；不传＝纯开叠（05 中缝走 CSS）。
// tiqian＝05 册叶题签：封面签条贴右上（题名随册），不传不出签。
// fillCols＝固定开幅（05 册叶真形）：每开补空栏到定数（叶是定幅的，文尽栏在），文末顺排（空栏续左）。
export default function KaiStack({
  items, ci, banxinLabel, banxinBook, tiqian, fillCols,
}: {
  items: ReactNode[];
  ci?: boolean;
  banxinLabel?: string;
  banxinBook?: string;
  tiqian?: string;
  fillCols?: number;
}) {
  // 版心占缝（52px 栏＋缝距）：有版心半叶收十栏（真宋版半叶八至十行），免得开宽撑破版框；
  // 固定开幅时开栏＝fillCols（叶幅定数），无版心照旧十二
  const { sizes, pad } = kaiPlan(items.length, fillCols ?? (banxinLabel ? 10 : 12));
  const blanks = (m: number, side: string) => Array.from({ length: m }, (_, j) => <i key={`${side}${j}`} className="col-blank" aria-hidden />);
  let at = 0;
  return (
    <div className="album-kaishan">
      {sizes.map((n, k) => {
        const slice = items.slice(at, at + n);
        at += n;
        const fill = fillCols ? fillCols - n : pad[k]; // 固定开幅：文尽栏在；否则末开补满
        const before = Math.ceil(fill / 2); // 居中跨缝案：空栏对半补两缘（文＋款跨中缝，两叶分担）
        const all: ReactNode[] = [...blanks(before, 'bl'), ...slice, ...blanks(fill - before, 'br')];
        // 有版心：开栏（含空栏）对半分，版心住缝里——读到开中即翻页（真本对开读法）；无版心照旧一顺排
        const half = banxinLabel ? Math.ceil((n + pad[k]) / 2) : all.length;
        return (
          <div key={k} className={`album-pages${ci ? ' ci-leaf' : ''}`}>
            {/* 题签跟首叶走（abs 出 flex 流不占栏位）：短诗开窄居中，签贴叶角才不脱叶 */}
            {k === 0 && tiqian && <i className="album-tiqian">{tiqian}</i>}
            {all.slice(0, half)}
            {banxinLabel && <KeBanXin label={banxinLabel} folio={k + 1} book={banxinBook} />}
            {all.slice(half)}
          </div>
        );
      })}
    </div>
  );
}
