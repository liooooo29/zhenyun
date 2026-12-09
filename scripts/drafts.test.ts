// scripts/drafts.test.ts — 多稿落笔的数据形状 + 落句合并 + AI 先手种子（纯函数，红→绿）
import { describe, expect, it } from 'bun:test';
import { landedLines } from '../lib/engine/extract.ts';
import { draftsFromPlan, type Draft } from '../lib/flow/drafts.ts';
import { draftPlan, recoOf, defaultSettings } from '../lib/flow/settings.ts';
import { getRef } from '../lib/styles/recommend.ts';
import { getShifeng } from '../lib/styles/shifeng.ts';

describe('landedLines（每闭合一句落纸；整包解析成功以整包为准）', () => {
  it('JSON 未闭合也取已闭合句', () => {
    const t = '{"title":"x","lines":["春江潮急送行迟","岸柳千丝';
    expect(landedLines(t)).toEqual(['春江潮急送行迟']);
  });
  it('整包解析成功时以整包为准', () => {
    const t = '{"title":"x","lines":["春江潮急送行迟","岸柳千丝绾别离"]}';
    expect(landedLines(t)).toEqual(['春江潮急送行迟', '岸柳千丝绾别离']);
  });
  it('空串/垃圾 → 空数组', () => {
    expect(landedLines('')).toEqual([]);
    expect(landedLines('想好了就写')).toEqual([]);
  });
});

describe('draftsFromPlan（写哪种 → 每样一稿）', () => {
  it('计划逐条成稿：候场态、题随行、行空', () => {
    const s = defaultSettings('春日江边送别', { form: '七绝', styleId: null, refId: null });
    const plan = draftPlan(s, null);
    const ds = draftsFromPlan(plan);
    expect(ds.length).toBe(1);
    const d: Draft = ds[0];
    expect(d.key).toBe('七绝');
    expect(d.form).toBe('jueju');
    expect(d.status).toBe('queued');
    expect(d.title).toBe('春日江边送别');
    expect(d.lines).toEqual([]);
    expect(d.workId).toBeNull();
    expect(d.startedAt).toBeNull();
  });
});

describe('recoOf（AI 先手：拟题荐法 + 词牌判定）', () => {
  it('无口令的普通题 ⇒ 种子取荐对头一对（form 是实例名）', () => {
    const { seed, pairs } = recoOf('春日江边送别，折柳送行，要有风');
    expect(['七绝', '词', '现代诗']).toContain(seed.form);
    expect(Array.isArray(pairs)).toBe(true);
    if (pairs.length > 0) {
      expect(seed.styleId).toBe(pairs[0].style.id);
      expect(seed.refId).toBe(pairs[0].ref.id);
    }
  });
  it('口令「不要参考，直抒胸臆」⇒ 双空（不注入）', () => {
    const { seed } = recoOf('夜雨寄北，不要参考，直抒胸臆');
    expect(seed.styleId).toBeNull();
    expect(seed.refId).toBeNull();
  });
  it('口令只关参考半边 ⇒ 风格半边照留（原文如实，不搞成对清零）', () => {
    const { seed } = recoOf('边塞豪放些，不师法');
    expect(seed.refId).toBeNull();
    expect(seed.styleId).not.toBeNull();
    expect(getShifeng(seed.styleId!)?.name.length ?? 0).toBeGreaterThan(0);
  });
  it('口令「照着《春望》」⇒ 参考钉住', () => {
    const { seed } = recoOf('家国之思，照着《春望》写');
    expect(seed.refId).not.toBeNull();
    expect(getRef(seed.refId!)?.title).toBe('春望');
  });
  it('题里点名词牌 ⇒ 荐「词」并带词牌', () => {
    const { seed, cipaiId } = recoOf('如梦令，昨夜雨疏风骤');
    expect(seed.form).toBe('词');
    expect(cipaiId).not.toBeNull();
  });
});
