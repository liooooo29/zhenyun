'use client';
// components/editor/SayScreen.tsx
// 说想（空页）：一框心有所想 + 例句 +〔作诗〕→ 设置。零决定进，写法全在下一步。
export default function SayScreen({
  value, onChange, onGo, onManual,
}: {
  value: string;
  onChange: (v: string) => void;
  onGo: (subject: string) => void;
  onManual: () => void;
}) {
  const canGo = value.trim().length > 0;
  const go = () => { if (canGo) onGo(value.trim()); };

  return (
    <div className="say-wrap animate-poem-in">
      <textarea
        className="say-input"
        rows={2}
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            go();
          }
        }}
        placeholder="心有所想…"
        aria-label="心有所想"
      />
      <div className="say-row">
        <button
          type="button"
          className="say-eg"
          onClick={() => onGo('春日江边送别，折柳送行，要有风')}
          title="用这句试一遍"
        >
          如：春日江边送别，折柳送行，要有风
        </button>
        <button className="btn-stamp" onClick={go} disabled={!canGo}>
          作诗
        </button>
      </div>
      {/* 不借 AI 的另一条路：自己一笔一笔写（选诗体 · 韵脚跟着走） */}
      <button type="button" className="say-manual" onClick={onManual} title="不用 AI，选诗体自己写，韵脚跟着走">
        或 自己写 →
      </button>
    </div>
  );
}
