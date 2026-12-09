'use client';
// components/editor/LineBlock.tsx
// 单行诗行块：一/二/三… 句号 + 27px 行字 + 韵脚印泥方；点行就地改字（Enter/失焦落盘、Esc 还原）
// 空行＝可打字（placeholder 写这句）；灰字续写（AI 补字）没打字浮整句、打一半浮尾巴，Tab 采纳
// 行号几何合同（cnNum/noWidth）读页共用（PoemPage 摆签名素材）；插接与落盘处理归调用方（自写台）
import { useEffect, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { CheckLine } from '@/lib/hooks/useEngine';
import { ghostSuffix } from '@/lib/engine/suggest';
import { proofMarkOf } from '@/lib/themes/themes';

// 中文序号归 lib/text/cnNum（词牌可超十句、分享版心页次共吃一份）；转出保旧进口
import { cnNum, numOf, type NumeralStyle } from '@/lib/text/cnNum';
export { cnNum };

// 行号槽宽：按全诗最长序号统一对齐（横排）；竖排列首自适应（槽宽会撑大列距）
// 输出 CSS 变量 --no-w 不直接写 width：内联 width 压死层叠，主题固定槽宽（09/14/19）没得赢
// --no-n＝本行序号字数：大字主题（14）槽内字按字数收字号用（单字保大、多位收小不成叠字），几何都在这算
export function noWidth(vertical: boolean | undefined, total: number, self: number, numeral?: NumeralStyle): CSSProperties {
  const n = numOf(numeral, Math.max(total, 1)).length;
  return { '--no-w': vertical ? 'auto' : `${n >= 3 ? 46 : n === 2 ? 32 : 20}px`, '--no-n': numOf(numeral, Math.max(self, 1)).length } as CSSProperties;
}

// 输入框随字数撑宽（横排 width / 竖排 height）：每字 em 随行款字距——
// 横排/05 竖排 1.55em/字（27px＋0.5em 距）；诗塘带（15 band）字距 0 一栏一格 1.02em/字
function inputSize(t: string, vertical?: boolean, band?: boolean) {
  const n = Math.max(band ? 3 : 6, [...t].length + 1);
  return vertical
    ? { height: `${n * (band ? 1.02 : 1.55)}em`, width: band ? '1.25em' : '1.9em' }
    : { width: `${n * (band ? 1.02 : 1.55)}em` };
}

// 贴字宽（续尾态用）：灰尾巴要紧接已打字，不吃行宽余量
function inputSizeTight(t: string, vertical?: boolean, band?: boolean) {
  const n = [...t].length * (band ? 1.02 : 1.5) + (band ? 0.15 : 0.3);
  return vertical ? { height: `${n}em`, width: band ? '1.25em' : '1.9em' } : { width: `${n}em` };
}

// 行字落盘（就地改字/空行落笔）：行块唯一动作
export type LineAction = { index: number; text: string };

export default function LineBlock({
  index, lines, checkLines, vertical, band, numeral, ghostText, onGhostDismiss, onDraftChange, onAction,
}: {
  index: number;
  lines: string[];
  checkLines?: CheckLine[];
  vertical?: boolean;
  band?: boolean; // 诗塘带（15）进带行块：字距 0 一栏一格（编辑件 em 律收 1.02/字）
  numeral?: NumeralStyle; // 行号制式随主题（theme.numeral）：09＝mono 01/02，古典＝中文序号
  ghostText?: string; // 灰字续写：本行建议（视图态，未采纳不入稿）
  onGhostDismiss?: () => void; // 自己动笔（打字）即作废灰字
  onDraftChange?: (index: number, text: string | null) => void; // 打字现场上报（半句续尾的锚）；null＝没在打
  onAction: (a: LineAction) => void;
}) {
  const text = lines[index] ?? '';
  const hasText = text.trim().length > 0;
  const checkLine = checkLines?.[index];
  const lineCls = `poem-line w-full text-left ${vertical ? 'v' : ''}`;

  // 手改：点行进就地改字；Enter/失焦落盘、Esc 还原（IME 组合期回车放行给输入法）
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const commit = () => {
    if (!editing) return;
    setEditing(false);
    onDraftChange?.(index, null);
    const v = draft.trim();
    if (v !== text) onAction({ index, text: v });
  };
  const editKey = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    else if (e.key === 'Escape') { e.preventDefault(); setEditing(false); setDraft(''); onDraftChange?.(index, null); }
  };
  // 拖选松手的 click（选区非空）当读选/复制，不算改字
  const startEdit = () => {
    const s = window.getSelection();
    if (s && !s.isCollapsed && s.toString().replace(/\s+/g, '')) return;
    setDraft(text);
    setEditing(true);
  };

  // 外部换了本行内容（灰字采纳/载入旧作）：收起改字、清草稿、报「不在打字」
  // （deps 只认 text：打字只动草稿不触发；text 变＝行被外部落了盘）
  useEffect(() => {
    setEditing(false);
    setDraft('');
    onDraftChange?.(index, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!hasText) {
    // 空行位：序号 + 直接打字（写这句）；灰字：没打字浮整句，打一半浮尾巴（Tab 采纳）
    const showGhost = !!ghostText && !draft;
    const suffix = ghostText ? ghostSuffix(ghostText, draft) : null;
    return (
      <div className={lineCls}>
        <span className="line-no" style={noWidth(vertical, lines.length, index + 1, numeral)}>{numOf(numeral, index + 1)}</span>
        <span className="ghost-wrap">
          <textarea
            className="line-input"
            rows={1}
            placeholder={showGhost ? '' : '写这句'}
            value={draft}
            onChange={(e) => { onGhostDismiss?.(); onDraftChange?.(index, e.target.value); setDraft(e.target.value); }}
            onFocus={() => { if (!onDraftChange) onGhostDismiss?.(); }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Enter') {
                e.preventDefault();
                const v = draft.trim();
                if (v) { setDraft(''); onAction({ index, text: v }); onDraftChange?.(index, null); }
              }
            }}
            onBlur={() => {
              const v = draft.trim();
              if (v) { setDraft(''); onAction({ index, text: v }); onDraftChange?.(index, null); }
            }}
            title="自己写这句（回车落笔）"
            aria-label={`第 ${cnNum(index + 1)} 句：自己写这句`}
            style={showGhost ? inputSize(ghostText!, vertical, band) : draft ? inputSizeTight(draft, vertical, band) : inputSize('', vertical, band)}
          />
          {showGhost && (
            <span className="ghost-text" aria-hidden="true">{ghostText}</span>
          )}
          {suffix && (
            <span className="ghost-text ghost-suffix" aria-hidden="true">{suffix}</span>
          )}
        </span>
        {(showGhost || suffix) && <span className="ghost-hint">Tab 采纳 · Esc 清除</span>}
      </div>
    );
  }

  const chars = [...text];
  const bad = !!checkLine && checkLine.status === '出韵';
  const isRhyme = !!checkLine?.isRhyme;

  // 就地改字态：行字位换输入框（手改）；续尾灰字跟手（Tab 采纳）
  if (editing) {
    const editSuffix = ghostText ? ghostSuffix(ghostText, draft) : null;
    return (
      <div className={`${lineCls}${bad ? ' bad' : ''}`}>
        <span className="line-no" style={noWidth(vertical, lines.length, index + 1, numeral)}>{numOf(numeral, index + 1)}</span>
        <span className="ghost-wrap">
          <textarea
            className="line-input"
            rows={1}
            autoFocus
            value={draft}
            onChange={(e) => { onGhostDismiss?.(); onDraftChange?.(index, e.target.value); setDraft(e.target.value); }}
            onKeyDown={editKey}
            onBlur={commit}
            title="改这句（回车落笔 · Esc 还原）"
            aria-label={`改第 ${cnNum(index + 1)} 句`}
            style={inputSizeTight(draft, vertical, band)}
          />
          {editSuffix && (
            <span className="ghost-text ghost-suffix" aria-hidden="true">{editSuffix}</span>
          )}
        </span>
        {editSuffix && <span className="ghost-hint">Tab 采纳 · Esc 清除</span>}
      </div>
    );
  }

  return (
    <div
      className={`${lineCls} group${bad ? ' bad' : ''}`}
      onClick={startEdit}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startEdit(); } }}
      role="button"
      tabIndex={0}
      title="点击改这句（或拖选改一处）"
      aria-label={`第 ${cnNum(index + 1)} 句：${text}`}
    >
      <span className="line-no" style={noWidth(vertical, lines.length, index + 1, numeral)}>{numOf(numeral, index + 1)}</span>
      <span className="line-chars">
        {chars.map((ch, i) => (
          <span
            key={i}
            className={bad && i === chars.length - 1 ? 'char-bad' : undefined}
            title={bad && i === chars.length - 1 ? '出韵 · 校验带里有换字候选' : undefined}
          >
            {ch}
          </span>
        ))}
        {isRhyme && <i className="rhyme-dot" role="img" aria-label="韵脚" />}
      </span>
      {/* 校样朱笔（19 今声显形）：排印校对符号贴行句尾，随行序轮换；其余主题 CSS 隐身 */}
      <i className="proof-mark" aria-hidden="true">{proofMarkOf(index)}</i>
    </div>
  );
}
