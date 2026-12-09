// scripts/settings.test.ts — 设置面板纯逻辑（一处决定：实例名词汇 / AI 先手默认 / 成对波及 / 出稿计划）
// 红→绿：lib/flow/settings.ts
import { describe, expect, it } from 'bun:test';
import {
  FORM_KEYS,
  defaultSettings,
  draftPlan,
  formLabel,
  formOf,
  pickRef,
  pickStyle,
  reseedSettings,
  titleOf,
  toggleForm,
  type FormKey,
} from '../lib/flow/settings.ts';
import type { RecoPair } from '../lib/styles/recommend.ts';
import type { RefMeta } from '../lib/styles/recommend.ts';
import type { ShifengWord } from '../lib/styles/shifeng.ts';

const word = (id: string, name: string): ShifengWord => ({ id, name, aliases: [], forms: [], points: [] });
const ref = (id: string, title: string): RefMeta => ({ id, title, author: '某', form: 'jueju', styleTags: [], topics: [] });

const PAIRS: RecoPair[] = [
  { style: word('chenyu', '沉郁'), ref: ref('chunwang', '春望') },
  { style: word('haofang', '豪放'), ref: ref('jingyesi', '静夜思') },
];

const SEED = { form: '七绝' as FormKey, styleId: 'chenyu', refId: 'chunwang' };

describe('实例名词汇（界面只用七绝/词/现代诗）', () => {
  it('FORM_KEYS 就是三个实例名，无类目词', () => {
    expect(FORM_KEYS).toEqual(['七绝', '词', '现代诗']);
  });
  it('formOf：实例名 → 引擎形态', () => {
    expect(formOf('七绝')).toBe('jueju');
    expect(formOf('词')).toBe('ci');
    expect(formOf('现代诗')).toBe('modern');
  });
  it('formLabel：成诗页形式小字', () => {
    expect(formLabel('七绝')).toBe('唐诗 · 七绝');
    expect(formLabel('词', '如梦令')).toBe('宋词 · 如梦令');
    expect(formLabel('词')).toBe('宋词');
    expect(formLabel('现代诗')).toBe('现代诗');
  });
});

describe('AI 先手默认（荐角标＝还没动过）', () => {
  it('defaultSettings：题＋写哪种默认一样＋成对荐，touched 全 false', () => {
    const s = defaultSettings('春日江边送别', SEED);
    expect(s.subject).toBe('春日江边送别');
    expect(s.forms).toEqual(['七绝']);
    expect(s.styleId).toBe('chenyu');
    expect(s.refId).toBe('chunwang');
    expect(s.touched).toEqual({ style: false, ref: false });
  });
  it('reseedSettings：改题 ⇒ 写法重新荐过，写哪种保留', () => {
    const s0 = toggleForm(defaultSettings('甲', SEED), '词');
    const s = reseedSettings(s0, '乙', { form: '现代诗', styleId: 'haofang', refId: 'jingyesi' });
    expect(s.subject).toBe('乙');
    expect(s.forms).toEqual(['七绝', '词']); // 写哪种不动
    expect(s.styleId).toBe('haofang');
    expect(s.refId).toBe('jingyesi');
    expect(s.touched).toEqual({ style: false, ref: false }); // 荐角标回来
  });
});

describe('诗风↔参考 成对波及（动一个，另一个跟着重荐）', () => {
  it('换诗风 ⇒ 参考换到该诗风的荐对，参考角标回来', () => {
    const s = pickStyle(defaultSettings('甲', SEED), 'haofang', PAIRS);
    expect(s.styleId).toBe('haofang');
    expect(s.refId).toBe('jingyesi');
    expect(s.touched).toEqual({ style: true, ref: false });
  });
  it('直抒胸臆 ⇒ 不师法，两边归零', () => {
    const s = pickStyle(defaultSettings('甲', SEED), null, PAIRS);
    expect(s.styleId).toBeNull();
    expect(s.refId).toBeNull();
    expect(s.touched).toEqual({ style: true, ref: false });
  });
  it('换参考 ⇒ 诗风跟着重荐，诗风角标回来', () => {
    const s = pickRef(defaultSettings('甲', SEED), 'jingyesi', PAIRS);
    expect(s.refId).toBe('jingyesi');
    expect(s.styleId).toBe('haofang');
    expect(s.touched).toEqual({ style: false, ref: true });
  });
  it('不师法 ⇒ 直抒胸臆', () => {
    const s = pickRef(defaultSettings('甲', SEED), null, PAIRS);
    expect(s.refId).toBeNull();
    expect(s.styleId).toBeNull();
    expect(s.touched).toEqual({ style: false, ref: true });
  });
  it('诗风不在荐对里 ⇒ 参考保持不动', () => {
    const s = pickStyle(defaultSettings('甲', SEED), 'qingli', PAIRS);
    expect(s.styleId).toBe('qingli');
    expect(s.refId).toBe('chunwang');
    expect(s.touched).toEqual({ style: true, ref: false });
  });
});

describe('写哪种（多选）＋ 出稿计划', () => {
  it('toggleForm：加/减，至少写一样，顺序按 FORM_KEYS', () => {
    let s = defaultSettings('甲', SEED);
    s = toggleForm(s, '现代诗');
    expect(s.forms).toEqual(['七绝', '现代诗']);
    s = toggleForm(s, '词');
    expect(s.forms).toEqual(['七绝', '词', '现代诗']);
    s = toggleForm(s, '七绝');
    expect(s.forms).toEqual(['词', '现代诗']);
    s = toggleForm(s, '词');
    s = toggleForm(s, '现代诗');
    expect(s.forms).toEqual(['现代诗']); // 最后一个减不掉
    const same = toggleForm(s, '现代诗');
    expect(same).toBe(s);
  });
  it('draftPlan：选几样出几首，每样一首；词带词牌；写法随行', () => {
    const s = toggleForm(toggleForm(defaultSettings('甲', SEED), '词'), '现代诗');
    const jobs = draftPlan(s, 'ruling');
    expect(jobs.map((j) => j.key)).toEqual(['七绝', '词', '现代诗']);
    expect(jobs.map((j) => j.form)).toEqual(['jueju', 'ci', 'modern']);
    expect(jobs.map((j) => j.cipaiId)).toEqual([null, 'ruling', null]);
    expect(jobs[0].title).toBe('甲');
    expect(jobs[0].styleIds).toEqual(['chenyu']);
    expect(jobs[0].refIds).toEqual(['chunwang']);
  });
  it('draftPlan：直抒胸臆（不注入）时 styleIds/refIds 为空', () => {
    const s = pickStyle(defaultSettings('甲', SEED), null, PAIRS);
    const jobs = draftPlan(s);
    expect(jobs[0].styleIds).toEqual([]);
    expect(jobs[0].refIds).toEqual([]);
    expect(jobs[0].cipaiId).toBeNull();
  });
});

describe('诗题＝题的首句（整句是题，首句才是诗题）', () => {
  it('题的首句就是诗题', () => {
    expect(titleOf('围炉夜话，雪落无声，想寄给远方的朋友')).toBe('围炉夜话');
    expect(titleOf('春日江边送别，折柳送行，要有风')).toBe('春日江边送别');
    expect(titleOf('边塞月夜站岗，大漠苍茫，忽然想家，写首七绝')).toBe('边塞月夜站岗');
    expect(titleOf('灯下。夜读')).toBe('灯下');
    expect(titleOf('雪夜寄远;兼怀故人')).toBe('雪夜寄远');
  });
  it('无标点的短题原样即诗题', () => {
    expect(titleOf('冬夜围炉')).toBe('冬夜围炉');
  });
  it('空题给空诗题（「未题」是展示层兜底，不进纯逻辑）', () => {
    expect(titleOf('')).toBe('');
  });
});

describe('model 透传（空＝跟随 CLI 默认）', () => {
  it('defaultSettings 默认 model 空；draftPlan 盖到每张出稿单', () => {
    const s0 = defaultSettings('甲', SEED);
    expect(s0.model).toBe('');
    const jobs = draftPlan({ ...s0, model: 'claude-opus-5-5' });
    expect(jobs.length).toBeGreaterThan(0);
    expect(jobs.every((j) => j.model === 'claude-opus-5-5')).toBe(true);
  });

  it('reseedSettings 换题不丢 model（模型是工作台旋钮，不随题重荐）', () => {
    const s = { ...defaultSettings('甲', SEED), model: 'gpt-6.1-codex' };
    expect(reseedSettings(s, '乙', SEED).model).toBe('gpt-6.1-codex');
  });
});
