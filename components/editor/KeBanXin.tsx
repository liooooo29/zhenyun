// components/editor/KeBanXin.tsx
// 06 宋椠·每开版心（中缝竖栏）：上下黑口咬开缘、黑鱼尾在顶、卷题小字随鱼尾、页次落底、款印钤其中。
// KaiStack 把它插进开的半栏缝（右半叶｜版心｜左半叶，zztj 平铺对形）——一开一版心，页次随开翻。
import { cnNum } from './LineBlock';

export default function KeBanXin({ label, folio, book }: { label: string; folio: number; book?: string }) {
  return (
    <div className="keben-banxin-mid" aria-hidden>
      {book && <span className="keben-book">{book}</span>}
      <i className="keben-yuwei" />
      {label && <span className="keben-banxin">{label}</span>}
      <i className="keben-seal" />
      <span className="keben-folio">{cnNum(folio)}</span>
      <span className="keben-maker">勘韵刊</span>
    </div>
  );
}
