// lib/flow/stages.ts
// 生成流程四段状态映射（定题 → 定法 → 落笔 → 校韵）
// 只演真实事件：调用方把管线事实传进来，这里做状态与展示注的单一决策（流程条与写法详情共用）
export type StageState = 'pending' | 'active' | 'done' | 'failed';

export interface Stage {
  key: 'xing' | 'fa' | 'pian' | 'yan';
  label: string;
  state: StageState;
  note: string;
}

export interface FlowInput {
  streaming: boolean;
  err: string;
  xingNote: string;       // 定题 结果注（收下的心有所想）
  faNote: string;         // 定法 结果注（本次实际注入，faNoteOf 拼）
  faReason: string;       // 荐法理由（行尾 ← 拼注，理由只在这段与详情收尾；空＝不拼）
  landed: number;
  total: number;
  elapsedSec: number;
  thinking?: number;      // 思考估算 token（帧流实时；仅「还没一句」的空窗用它报进度）
  modern: boolean;        // 现代诗不校韵
  rhymeNote: string | null; // 校韵 结果注（null＝校韵未回）
}

export interface UsageLike {
  input: number;
  output: number;
  costUsd: number;
  durationMs: number;
  thinkingEst: number;
}

// 计时展示（分:秒）：流程条与详情卡共用一处拼写
export function clockOf(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export function flowStages(i: FlowInput): Stage[] {
  const clock = clockOf(i.elapsedSec);
  const failed = !i.streaming && !!i.err;

  // 落笔：出错败诉原文、流式中报真实句数（不造假百分比）、落成报 n/n；
  // 一句未落但思考帧在流的空窗 → 构思中注（不然「第 1/n 句」干等像挂死）
  const pianState: StageState = failed ? 'failed' : i.streaming ? 'active' : 'done';
  const thinking = i.thinking ?? 0;
  const pianNote = failed
    ? `未落成 · ${i.err}`
    : i.streaming
      ? i.landed === 0 && thinking > 0
        ? `构思中 · 已想 ${thinking} 字 · ${clock}`
        : `第 ${Math.min(i.landed + 1, i.total)}/${i.total} 句 · ${clock}`
      : `${i.landed}/${i.total} 句 · ${clock}`;

  // 校韵：现代诗不校；出错未跑；已回（含流式中先校的）就算数；落成未回＝校韵中
  const yanState: StageState =
    i.modern || i.rhymeNote ? 'done' : failed || i.streaming ? 'pending' : 'active';
  const yanNote = i.modern ? '现代诗 · 不校韵' : i.rhymeNote ?? (yanState === 'active' ? '校韵中' : '—');

  return [
    { key: 'xing', label: '定题', state: 'done', note: i.xingNote },
    { key: 'fa', label: '定法', state: 'done', note: i.faReason ? `${i.faNote} ← ${i.faReason}` : i.faNote },
    { key: 'pian', label: '落笔', state: pianState, note: pianNote },
    { key: 'yan', label: '校韵', state: yanState, note: yanNote },
  ];
}

// 焦点段（主行一次只显一段）：败的先亮（错要看见）→ 走着的上主行 → 都成了给末段收尾报结果。
// 其余段收成痕迹小标，注文留给悬停/详情——别把四段注再挤一行。
export function focusOf(stages: Stage[]): Stage {
  return (
    stages.find((s) => s.state === 'failed') ??
    stages.find((s) => s.state === 'active') ??
    [...stages].reverse().find((s) => s.state === 'done') ??
    stages[0]
  );
}

// 校韵结果注：没校过＝null（未回）；合韵注韵组；校过没合上如实说
export function rhymeNoteOf(lines: { status: string; groupName: string | null }[] | undefined): string | null {
  if (!lines) return null;
  const hit = lines.find((l) => l.status === '合韵');
  if (hit) return hit.groupName ? `合韵「${hit.groupName}」部` : '合韵';
  return '未全合韵 · 详见校验带';
}

// 用量注（详情卡「量·用量」）：千位以上 k 计一位小数；思考是 CLI 估算，带 ≈；无估算省略该段
export function usageNoteOf(u: UsageLike | null | undefined): string | null {
  if (!u) return null;
  const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
  const parts = [`入 ${k(u.input)}`, `出 ${k(u.output)}`];
  if (u.thinkingEst > 0) parts.push(`思考 ≈${k(u.thinkingEst)}`);
  parts.push(`$${u.costUsd.toFixed(2)}`);
  return parts.join(' · ');
}
