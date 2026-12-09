// scripts/flow.test.ts
// 生成流程四段状态映射 + 荐法展示注/理由（纯函数，红→绿）
import { describe, expect, it } from 'bun:test';
import { flowStages, focusOf, rhymeNoteOf, usageNoteOf, type FlowInput } from '../lib/flow/stages.ts';
import { recoReason } from '../lib/styles/mandate.ts';

const base: FlowInput = {
  streaming: false,
  err: '',
  xingNote: '边塞月夜站岗，大漠苍茫…',
  faNote: '宜边塞 · 师法《出塞》· 王昌龄',
  faReason: '',
  landed: 4,
  total: 4,
  elapsedSec: 38,
  modern: false,
  rhymeNote: '合韵「删」部',
};

describe('生成流程四段（定题 → 定法 → 落笔 → 校韵）', () => {
  it('四段叫名一眼懂：定题 / 定法 / 落笔 / 校韵', () => {
    const s = flowStages(base);
    expect(s.map((x) => x.label)).toEqual(['定题', '定法', '落笔', '校韵']);
  });

  it('落笔中：定题定法即成带注，落笔进行时注句数计时，校韵挂起', () => {
    const s = flowStages({ ...base, streaming: true, landed: 1, elapsedSec: 5, rhymeNote: null });
    expect(s.map((x) => x.state)).toEqual(['done', 'done', 'active', 'pending']);
    expect(s[0].note).toBe('边塞月夜站岗，大漠苍茫…');
    expect(s[1].note).toBe('宜边塞 · 师法《出塞》· 王昌龄');
    expect(s[2].note).toBe('第 2/4 句 · 0:05');
    expect(s[3].note).toBe('—');
  });

  it('落成合韵：四段皆成，落笔注 n/n 句计时、校韵注韵组', () => {
    const s = flowStages(base);
    expect(s.map((x) => x.state)).toEqual(['done', 'done', 'done', 'done']);
    expect(s[2].note).toBe('4/4 句 · 0:38');
    expect(s[3].note).toBe('合韵「删」部');
  });

  it('校韵未回：落笔已成，校韵进行时注「校韵中」', () => {
    const s = flowStages({ ...base, rhymeNote: null });
    expect(s[3].state).toBe('active');
    expect(s[3].note).toBe('校韵中');
  });

  it('生成失败：落笔败注错误原文，校韵挂起', () => {
    const s = flowStages({ ...base, err: '生成超时', landed: 0, rhymeNote: null });
    expect(s[2].state).toBe('failed');
    expect(s[2].note).toBe('未落成 · 生成超时');
    expect(s[3].state).toBe('pending');
    expect(s[3].note).toBe('—');
  });

  it('现代诗不校韵：校韵成但注明不校', () => {
    const s = flowStages({ ...base, modern: true, rhymeNote: null });
    expect(s[3].state).toBe('done');
    expect(s[3].note).toBe('现代诗 · 不校韵');
  });

  it('流式中校韵已回：校韵也亮成（部分行先校过也算数）', () => {
    const s = flowStages({ ...base, streaming: true, landed: 2, elapsedSec: 65, rhymeNote: '合韵「东」部' });
    expect(s[3].state).toBe('done');
    expect(s[3].note).toBe('合韵「东」部');
    expect(s[2].note).toBe('第 3/4 句 · 1:05');
  });

  it('构思中（尚未落句但思考在流）：落笔注已想字数计时', () => {
    const s = flowStages({ ...base, streaming: true, landed: 0, elapsedSec: 73, thinking: 3200, rhymeNote: null });
    expect(s[2].state).toBe('active');
    expect(s[2].note).toBe('构思中 · 已想 3200 字 · 1:13');
    expect(s[3].note).toBe('—');
  });

  it('落句后思考注退位，恢复句数注（思考数只管「还没一句」的空窗）', () => {
    const s = flowStages({ ...base, streaming: true, landed: 1, elapsedSec: 80, thinking: 3200, rhymeNote: null });
    expect(s[2].note).toBe('第 2/4 句 · 1:20');
  });

  it('尚无思考帧时保持句数注（不硬凑构思中）', () => {
    const s = flowStages({ ...base, streaming: true, landed: 0, elapsedSec: 3, rhymeNote: null });
    expect(s[2].note).toBe('第 1/4 句 · 0:03');
  });

  it('荐法理由收进法注行尾（← 拼注）；空理由不拼', () => {
    const s = flowStages({ ...base, faReason: '按体裁与主题就近荐出' });
    expect(s[1].note).toBe('宜边塞 · 师法《出塞》· 王昌龄 ← 按体裁与主题就近荐出');
    const t = flowStages({ ...base, faReason: '' });
    expect(t[1].note).toBe('宜边塞 · 师法《出塞》· 王昌龄');
  });
});

describe('一次只显当前段（主行＝焦点段，其余收成痕迹小标）', () => {
  it('落笔中：焦点＝落笔', () => {
    const s = flowStages({ ...base, streaming: true, landed: 1, elapsedSec: 5, rhymeNote: null });
    expect(focusOf(s).key).toBe('pian');
    expect(focusOf(s).label).toBe('落笔');
    expect(focusOf(s).note).toBe('第 2/4 句 · 0:05');
  });

  it('落成：焦点＝校韵（收尾报结果）', () => {
    const f = focusOf(flowStages(base));
    expect(f.key).toBe('yan');
    expect(f.note).toBe('合韵「删」部');
  });

  it('流式中校韵已回：焦点仍是落笔（还在写就不换主行）', () => {
    const s = flowStages({ ...base, streaming: true, landed: 2, elapsedSec: 65, rhymeNote: '合韵「东」部' });
    expect(focusOf(s).key).toBe('pian');
  });

  it('失败：焦点＝败的那段（错误原文上主行）', () => {
    const f = focusOf(flowStages({ ...base, err: '生成超时', landed: 0, rhymeNote: null }));
    expect(f.key).toBe('pian');
    expect(f.state).toBe('failed');
  });

  it('落笔成而校韵未回：焦点＝校韵（校韵中）', () => {
    const f = focusOf(flowStages({ ...base, rhymeNote: null }));
    expect(f.key).toBe('yan');
    expect(f.note).toBe('校韵中');
  });
});

describe('用量注（详情卡「量·用量」）', () => {
  it('没用量 → null（不显行）', () => {
    expect(usageNoteOf(null)).toBeNull();
  });

  it('千位以上 k 计一位小数，思考带 ≈，金额两位小数', () => {
    expect(usageNoteOf({ input: 11717, output: 17012, costUsd: 0.49, durationMs: 428_000, thinkingEst: 12609 }))
      .toBe('入 11.7k · 出 17.0k · 思考 ≈12.6k · $0.49');
  });

  it('千位以下原样，无思考估算省略思考段', () => {
    expect(usageNoteOf({ input: 350, output: 120, costUsd: 0.01, durationMs: 6000, thinkingEst: 0 }))
      .toBe('入 350 · 出 120 · $0.01');
  });
});

describe('校韵结果注', () => {
  it('没校过 → null（未回）', () => {
    expect(rhymeNoteOf(undefined)).toBeNull();
  });

  it('有合韵行 → 注韵组', () => {
    expect(rhymeNoteOf([{ status: '出韵', groupName: null }, { status: '合韵', groupName: '删' }])).toBe('合韵「删」部');
  });

  it('校过但没合上 → 如实说未全合韵', () => {
    expect(rhymeNoteOf([{ status: '出韵', groupName: null }])).toBe('未全合韵 · 详见校验带');
  });
});

describe('荐法理由（法注行尾 ← 拼注，不上行）', () => {
  it('口令指定参考 → 照口令说', () => {
    expect(recoReason([], { ref: { title: '出塞' } })).toBe('照你口令，以《出塞》为法');
  });

  it('意图词命中 → 说因你言近哪路', () => {
    expect(recoReason([{ name: '边塞' }, { name: '苍凉' }], { ref: null })).toBe('因你言近「边塞」「苍凉」一路');
  });

  it('手选压过自动荐（口令仍最优先）', () => {
    expect(recoReason([{ name: '边塞' }], { ref: null }, true)).toBe('按你的手选');
    expect(recoReason([], { ref: { title: '出塞' } }, true)).toBe('照你口令，以《出塞》为法');
  });

  it('都没命中 → 就近荐出', () => {
    expect(recoReason([], { ref: null })).toBe('按体裁与主题就近荐出');
  });
});
