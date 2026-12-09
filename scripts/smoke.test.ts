// scripts/smoke.test.ts — M1 验收断言（bun test；由 scripts/smoke.mjs 原地平移，86 断言逐条对账）
// 覆盖：合韵/出韵/未收录 三态、邻韵开关（孤雁出群）、词牌韵位、三书切换、又音判读、改笔史、L1/L2 判定、流式提句、荐对、续写约束
import { describe, it, expect } from 'bun:test';
import { checkPoem, rhymeGroups, needRhymeChars, BOOKS, rhymeConstraintFor } from '../lib/rhyme/engine.ts';
import { judgeL1 } from '../lib/judgment/l1.ts';
import { parseL2 } from '../lib/judgment/l2.ts';
import { pickLinesIncremental } from '../lib/engine/extract.ts';
import { parseStyleWords } from '../lib/styles/mandate.ts';
import { recommendPairs, pairsOf } from '../lib/styles/recommend.ts';
import { getShifeng, shifengWords, toStyleIds } from '../lib/styles/shifeng.ts';
import { nextSuggestionIndex, lineTargetLen } from '../lib/engine/suggest.ts';
import { buildSuggestNext } from '../lib/engine/prompts/templates.ts';
import { recordOp, revertOp, type VersionOp } from '../lib/poem/versions.ts';

describe('平水韵 ·《秋雨》出韵签名场景', () => {
  const lines = ['暮雨敲窗入客舟', '孤灯照壁影悠悠', '秋心已共梧桐老', '一夜西风万木寒'];
  const r = checkPoem(lines, 'jueju', { book: 'pingshui' });
  it('line0 舟 合韵', () => {
    expect(r.lines[0].status).toBe('合韵');
    expect(r.lines[0].groupName).toBe('下平十一尤');
  });
  it('line2 非韵位', () => {
    expect(r.lines[2].status).toBe('非韵位');
  });
  it('line3 寒 出韵（上平十四寒）', () => {
    const l3 = r.lines[3];
    expect(l3.status).toBe('出韵');
    expect(l3.groupName).toBe('下平十一尤');
  });
  it('合韵字集 含 愁/洲/流', () => {
    const cands = needRhymeChars('pingshui', '下平十一尤');
    expect(['愁', '洲', '流'].every((c) => cands.includes(c))).toBe(true);
  });
  it('已合韵韵脚 = 舟/悠（出韵字不入集）', () => {
    expect(r.rhymeWords.join('')).toBe('舟悠');
  });
});

describe('出韵→改字→合韵 / 未收录三态', () => {
  const r1 = checkPoem(['暮雨敲窗入客舟', '孤灯照壁影悠悠', '秋心已共梧桐老', '一夜西风万木愁'], 'jueju', { book: 'pingshui' });
  it('line3 愁 → 合韵', () => {
    expect(r1.lines[3].status).toBe('合韵');
  });
  const r2 = checkPoem(['暮雨敲窗入客舟', '孤灯照壁影悠悠', '秋心已共梧桐老', '一夜西风万木砼'], 'jueju', { book: 'pingshui' });
  it('line3 砼（韵书外，1953 造字）→ 未收录', () => {
    expect(r2.lines[3].status).toBe('未收录');
  });
});

describe('邻韵开关 · 孤雁出群', () => {
  const lines = ['一宵风雪入山冬', '晓看千树玉玲珑', '不知春信归何处', '但见梅梢一点红'];
  const off = checkPoem(lines, 'jueju', { book: 'pingshui', loneGoose: 'off' });
  it('关：首句冬 → 出韵', () => {
    expect(off.lines[0].status).toBe('出韵');
  });
  const on = checkPoem(lines, 'jueju', { book: 'pingshui', loneGoose: 'out' });
  it('孤雁出群：首句冬（二冬→一东）→ 邻韵豁免', () => {
    expect(on.lines[0].status).toBe('邻韵豁免');
  });
});

describe('词牌韵位', () => {
  it('如梦令 单组 7 韵位', () => {
    expect(JSON.stringify(rhymeGroups('ci', 'rumengling'))).toBe('[{"positions":[0,1,3,4,5,6],"groupId":0}]');
  });
  it('清平乐 两组（上仄下平）', () => {
    const qp = rhymeGroups('ci', 'qingpingle');
    expect(JSON.stringify(qp)).toBe('[{"positions":[0,1,2,3],"groupId":0},{"positions":[5,7],"groupId":1}]');
  });
  it('虞美人 四转韵组', () => {
    expect(rhymeGroups('ci', 'yumeiren')?.length).toBe(4);
  });
  it('满江红 9 韵位', () => {
    const mjh = rhymeGroups('ci', 'manjianghong');
    expect(mjh?.[0]?.positions.length).toBe(9);
    expect(mjh?.[0]?.positions[8]).toBe(21);
  });
});

describe('词林正韵 · 第十二部（尤）', () => {
  const lines = ['暮雨敲窗未休', '孤灯照壁悠悠', '试问旧时人', '却道客心同秋', '归舟', '归舟', '一夜闲愁满头'];
  const r = checkPoem(lines, 'ci', { book: 'cilin', cipaiId: 'rumengling' });
  it('全部韵位 合韵（第十二部）', () => {
    const rhymeLines = r.lines.filter((l) => l.isRhyme);
    expect(rhymeLines.every((l) => l.status === '合韵')).toBe(true);
  });
});

describe('中华新韵 · 十四部', () => {
  const r = checkPoem(['小院秋深静不华', '闲庭坐看落桂花'], 'jueju', { book: 'xinyun' });
  it('华/花（一麻）合韵', () => {
    expect(r.lines.every((l) => l.status === '合韵')).toBe(true);
  });
  const r2 = checkPoem(['小院秋深静不华', '闲庭坐看落秋霜'], 'jueju', { book: 'xinyun' });
  it('霜（十唐）出韵', () => {
    expect(r2.lines[1].status).toBe('出韵');
  });
});

describe('数据元信息', () => {
  it('三书齐备', () => {
    expect(Object.keys(BOOKS).length).toBe(3);
  });
  it('全量书不带 demo 标（平水/词林）', () => {
    expect(BOOKS.pingshui.meta.demo).toBe(false);
    expect(BOOKS.cilin.meta.demo).toBe(false);
  });
  it('演示书必标 demo（新韵）', () => {
    expect(BOOKS.xinyun.meta.demo).toBe(true);
  });
  it('11 尤 收 >20 字', () => {
    expect(BOOKS.pingshui.groups['下平十一尤']?.length ?? 0).toBeGreaterThan(20);
  });
  it('词林正韵 19 部', () => {
    expect(Object.keys(BOOKS.cilin.groups).length).toBe(19);
  });
  it('新韵 14 部', () => {
    expect(Object.keys(BOOKS.xinyun.groups).length).toBe(14);
  });
});

describe('韵书全量（M-04 修根）', () => {
  it('平水韵 ≥90 韵部', () => {
    expect(Object.keys(BOOKS.pingshui.groups).length).toBeGreaterThanOrEqual(90);
  });
  it('平声 30 韵部齐', () => {
    const PING = ['上平一东', '上平二冬', '上平三江', '上平四支', '上平五微', '上平六鱼', '上平七虞', '上平八齐',
      '上平九佳', '上平十灰', '上平十一真', '上平十二文', '上平十三元', '上平十四寒', '上平十五删',
      '下平一先', '下平二萧', '下平三肴', '下平四豪', '下平五歌', '下平六麻', '下平七阳', '下平八庚',
      '下平九青', '下平十蒸', '下平十一尤', '下平十二侵', '下平十三覃', '下平十四盐', '下平十五咸'];
    expect(PING.every((n) => (BOOKS.pingshui.groups[n]?.length ?? 0) > 0)).toBe(true);
  });
  it('平水韵总字次 ≥ 2500', () => {
    const total = Object.values(BOOKS.pingshui.groups).reduce((n, v) => n + v.length, 0);
    expect(total).toBeGreaterThanOrEqual(2500);
  });
  it('11 尤全量 ≥ 70 字', () => {
    expect(BOOKS.pingshui.groups['下平十一尤']?.length ?? 0).toBeGreaterThanOrEqual(70);
  });
  it('词林第十二部全量 ≥ 150 字', () => {
    expect(BOOKS.cilin.groups['第十二部']?.length ?? 0).toBeGreaterThanOrEqual(150);
  });
});

describe('又音字判读（多部字不误判）', () => {
  // 看 兼收 上平十四寒（kān）/去声十五翰（kàn）：平韵位取平声读法即合韵，不因首匹配仄声部误判出韵
  const lines = ['夜半挑灯把卷看', '一灯相对坐更残', '秋心已共梧桐老', '天涯霜重五更寒'];
  const r = checkPoem(lines, 'jueju', { book: 'pingshui' });
  it('看（寒/翰又音）在寒韵位 → 合韵', () => {
    expect(r.lines[0].status).toBe('合韵');
  });
  it('锚定 上平十四寒', () => {
    expect(r.lines[0].groupName).toBe('上平十四寒');
  });
  it('多部字不参与锚定投票（残/寒定锚）', () => {
    expect(r.lines[3].status).toBe('合韵');
    expect(r.lines[3].groupName).toBe('上平十四寒');
  });
});

describe('句级改笔史（recordOp / revertOp）', () => {
  const op = (index: number, before: string, after: string, at: number): VersionOp => ({ index, before, after, at });
  const v1 = recordOp([], op(0, 'x', 'y', 1));
  it('记录一笔', () => {
    expect(v1.length).toBe(1);
    expect(v1[0].before).toBe('x');
  });
  const v2 = recordOp(recordOp(v1, op(1, 'p', 'q', 2)), op(0, 'y', 'z', 3));
  it('按序累积', () => {
    expect(v2.map((v) => v.at).join(',')).toBe('1,2,3');
  });
  it('回最新笔 → 行 0 复原 y', () => {
    const r = revertOp(v2, 3);
    expect(r?.index).toBe(0);
    expect(r?.before).toBe('y');
    expect(r?.versions.map((v) => v.at).join(',')).toBe('1,2');
  });
  it('回旧笔 → 裁掉同行晚笔（at3）保留他行（at2）', () => {
    const r0 = revertOp(v2, 1);
    expect(r0?.before).toBe('x');
    expect(r0?.versions.map((v) => v.at).join(',')).toBe('2');
  });
  it('回不存在的笔 → null', () => {
    expect(revertOp(v2, 99)).toBeNull();
  });
  it('上限 50（滚出最旧）', () => {
    let many: VersionOp[] = [];
    for (let i = 0; i < 60; i++) many = recordOp(many, op(0, String(i), String(i + 1), i));
    expect(many.length).toBe(50);
    expect(many[0].at).toBe(10);
    expect(many[49].at).toBe(59);
  });
});

describe('L1 规则秒判（词牌名 / 五七言成句 / 现代句式）', () => {
  it('含词牌名 → ci + 如梦令', () => {
    const hit1 = judgeL1('如梦令 · 春景');
    expect(hit1?.rule).toBe('cipai');
    expect(hit1?.form).toBe('ci');
    expect(hit1?.cipaiId).toBe('rumengling');
  });
  it('含词牌名（文中）→ ci + 卜算子', () => {
    const hit2 = judgeL1('写一首卜算子，咏梅');
    expect(hit2?.rule).toBe('cipai');
    expect(hit2?.cipaiId).toBe('buzuanshi');
  });
  it('别名不误判（一江春水≠虞美人）', () => {
    expect(judgeL1('一江春水向东流')).toBeNull();
  });
  it('4×5 成句 → jueju', () => {
    const j = judgeL1('床前明月光，疑是地上霜。举头望明月，低头思故乡。');
    expect(j?.rule).toBe('lines');
    expect(j?.form).toBe('jueju');
  });
  it('8×7 成句 → lvshi', () => {
    const l = judgeL1('风急天高猿啸哀，渚清沙白鸟飞回。无边落木萧萧下，不尽长江滚滚来。万里悲秋常作客，百年多病独登台。艰难苦恨繁霜鬓，潦倒新停浊酒杯。');
    expect(l?.rule).toBe('lines');
    expect(l?.form).toBe('lvshi');
  });
  it('4 句混五七 → 不算成句', () => {
    expect(judgeL1('床前明月光，疑是地上霜影长。举头望明月，低头思故乡。')).toBeNull();
  });
  it('诗意场景叙事 → null（走 L2）', () => {
    expect(judgeL1('深夜回家，巷子里只剩一盏灯，忽然想起母亲。')).toBeNull();
  });
  it('口语指纹（紧标记≥3）→ modern', () => {
    const m = judgeL1('我觉得这里真的很美，你看那片云是不是很好看啊');
    expect(m?.rule).toBe('modern');
    expect(m?.form).toBe('modern');
  });
  it('多行散文（非成句）→ modern', () => {
    const multi = judgeL1('早上出门的时候下雨了\n我忘了带伞\n只好在便利店门口站了一会儿');
    expect(multi?.rule).toBe('modern');
    expect(multi?.form).toBe('modern');
  });
  it('空输入 → null', () => {
    expect(judgeL1('   ')).toBeNull();
  });
});

describe('流式增量提句（JSON 未闭合也逐句落纸）', () => {
  it('半截 JSON → 已闭合行 + 尾串', () => {
    const p1 = pickLinesIncremental('{"title":"夜归","lines":["床前明月光","疑是地上霜","举头望');
    expect(p1.lines.join('/')).toBe('床前明月光/疑是地上霜');
    expect(p1.tail).toBe('举头望');
  });
  it('完整 JSON → 全行 + 空尾', () => {
    const full = '{"title":"静夜思","lines":["床前明月光","疑是地上霜","举头望明月","低头思故乡"],"engine":"claude"}';
    const p2 = pickLinesIncremental(full);
    expect(p2.lines.length).toBe(4);
    expect(p2.tail).toBe('');
    expect(p2.lines.some((l) => l.includes('claude'))).toBe(false);
  });
  it('转义引号还原 / 数组闭合后不吞后续字段', () => {
    const p3 = pickLinesIncremental('{"title":"x","lines":["a\\"b","露似真珠月似弓"],"eng');
    expect(p3.lines[0]).toBe('a"b');
    expect(p3.lines[1]).toBe('露似真珠月似弓');
    expect(p3.tail).toBe('');
  });
  it('lines 键未出现 → 空', () => {
    expect(pickLinesIncremental('{"title":"夜归","li').lines.length).toBe(0);
  });
  it('poem 键同样增量', () => {
    const p4 = pickLinesIncremental('{"poem":["春眠不觉晓","处处闻啼');
    expect(p4.lines.join('/')).toBe('春眠不觉晓');
    expect(p4.tail).toBe('处处闻啼');
  });
});

describe('L2 体裁判定解析', () => {
  it('正常判定 → jueju/高置信/判词', () => {
    const j1 = parseL2({ form: 'jueju', cipaiId: null, confidence: 'high', reason: '四句收得住，余味留在灯上' });
    expect(j1?.form).toBe('jueju');
    expect(j1?.confidence).toBe('high');
    expect(j1?.reason.includes('收得住')).toBe(true);
  });
  it('ci + 词牌 + 低置信', () => {
    const j2 = parseL2({ form: 'ci', cipaiId: 'rumengling', confidence: 'low', reason: '小景宜短令' });
    expect(j2?.form).toBe('ci');
    expect(j2?.cipaiId).toBe('rumengling');
    expect(j2?.confidence).toBe('low');
  });
  it('非法词牌 id 收敛 null', () => {
    const j3 = parseL2({ form: 'ci', cipaiId: '不存在的词牌', confidence: 'high', reason: 'x' });
    expect(j3?.cipaiId).toBeNull();
  });
  it('非法 form → null', () => {
    expect(parseL2({ form: '律诗', reason: 'x' })).toBeNull();
  });
  it('缺 form → null', () => {
    expect(parseL2({ reason: 'x' })).toBeNull();
  });
  it('缺判词 → 规则兜底判词', () => {
    const j4 = parseL2({ form: 'modern' });
    expect(typeof j4?.reason).toBe('string');
    expect(j4?.reason.length).toBeGreaterThan(0);
  });
});

describe('诗风词表 · 意图词解析（unified-reco）', () => {
  it('「写得豪放些」→ haofang', () => {
    expect(parseStyleWords('写得豪放些，别太长').map((w) => w.id).join()).toBe('haofang');
  });
  it('「婉约点」→ wanyue', () => {
    expect(parseStyleWords('婉约点').map((w) => w.id).join()).toBe('wanyue');
  });
  it('「沉郁顿挫」长别名优先 → chenyu 单词', () => {
    expect(parseStyleWords('沉郁顿挫').map((w) => w.id).join()).toBe('chenyu');
  });
  it('解析不到 → 空（原文透传）', () => {
    expect(parseStyleWords('更工整，换掉寒花').length).toBe(0);
  });
  it('toStyleIds 折算旧 persona id＋去重', () => {
    expect(toStyleIds(['libai', 'xinqiji', 'haofang']).join()).toBe('haofang');
  });
  it('词表 12 词成套', () => {
    expect(shifengWords().length).toBe(12);
  });
  it('体裁亲和：婉约不见于诗、边塞只亲诗', () => {
    expect(getShifeng('wanyue')?.forms.includes('shi')).toBe(false);
    expect(getShifeng('biansai')?.forms.join()).toBe('shi');
  });
});

describe('两段式荐对（top3 词 × 各 top2 参考）', () => {
  const cands = recommendPairs({ form: 'jueju', title: '夜归', lines: ['巷口灯微雨脚斜'], intentWords: parseStyleWords('写得豪放些') });
  it('候选对 ≤3 组 × ≤2 参考', () => {
    expect(cands.length).toBeLessThanOrEqual(3);
    expect(cands.every((c) => c.refs.length <= 2 && c.refs.length > 0)).toBe(true);
  });
  it('意图词置顶 → 首对风格 haofang', () => {
    expect(cands[0]?.style.id).toBe('haofang');
  });
  it('展平 pairsOf 首对在前', () => {
    expect(pairsOf(cands)[0]?.style.id).toBe('haofang');
    expect(pairsOf(cands).length).toBeGreaterThanOrEqual(1);
  });
  it('无意图也有荐对（词表兜底）', () => {
    const plain = recommendPairs({ form: 'jueju', title: '', lines: [], intentWords: [] });
    expect(plain.length).toBe(3);
    expect(plain[0].refs.length).toBe(2);
  });
});

describe('inline-continue · 灰字锚点 nextSuggestionIndex', () => {
  it('空稿无灰字位', () => {
    expect(nextSuggestionIndex(['', '', '', ''])).toBeNull();
  });
  it('写完首句 → 灰字位 1', () => {
    expect(nextSuggestionIndex(['床前明月光', '', '', ''])).toBe(1);
  });
  it('写完三句 → 灰字位 3', () => {
    expect(nextSuggestionIndex(['一', '二', '三', ''])).toBe(3);
  });
  it('跳写取末条已写之后', () => {
    expect(nextSuggestionIndex(['一', '', '三', ''])).toBe(3);
  });
  it('写满无灰字位', () => {
    expect(nextSuggestionIndex(['一', '二', '三', '四'])).toBeNull();
  });
});

describe('inline-continue · 韵位约束 rhymeConstraintFor', () => {
  const lines = ['暮雨敲窗入客舟', '孤灯照壁影悠悠', '秋心已共梧桐老', ''];
  const rc = rhymeConstraintFor(lines, 'jueju', 3, { book: 'pingshui' });
  it('七绝第4句韵位 → 有约束', () => {
    expect(rc).toBeDefined();
    expect(Array.isArray(rc?.chars)).toBe(true);
    expect(rc?.chars.length).toBeGreaterThan(0);
  });
  it('约束锚定 下平十一尤', () => {
    expect(rc?.groupName).toBe('下平十一尤');
  });
  it('合韵字集含 愁/洲/流', () => {
    expect(['愁', '洲', '流'].every((c) => rc?.chars.includes(c))).toBe(true);
  });
  it('七绝第3句非韵位 → 无约束', () => {
    expect(rhymeConstraintFor(lines, 'jueju', 2, { book: 'pingshui' })).toBeUndefined();
  });
  it('现代诗无约束', () => {
    expect(rhymeConstraintFor(['一', '二', ''], 'modern', 2, { book: 'pingshui' })).toBeUndefined();
  });
});

describe('inline-continue · 行字数 lineTargetLen', () => {
  it('七绝 7 字', () => {
    expect(lineTargetLen('jueju', undefined, 0)).toBe(7);
  });
  it('五律 5 字', () => {
    expect(lineTargetLen('lvshi', undefined, 3)).toBe(5);
  });
  it('词牌按句式（如梦令第3句 5 字）', () => {
    expect(lineTargetLen('ci', 'rumengling', 2)).toBe(5);
  });
  it('现代诗不设字数', () => {
    expect(lineTargetLen('modern', undefined, 1)).toBeUndefined();
  });
});

describe('inline-continue · suggest prompt buildSuggestNext', () => {
  const p = buildSuggestNext({
    written: ['暮雨敲窗入客舟'],
    form: 'jueju',
    rhymeConstraint: { bookName: '平水韵', groupName: '下平十一尤', chars: ['愁', '洲'], demo: true },
  });
  it('prompt 含已写行', () => {
    expect(p.includes('暮雨敲窗入客舟')).toBe(true);
  });
  it('prompt 含合韵字', () => {
    expect(p.includes('愁、洲')).toBe(true);
  });
  it('prompt 只输出一行契约', () => {
    expect(p.includes('"line"')).toBe(true);
  });
  it('prompt 无参考时不含参考块', () => {
    expect(p.includes('【参考')).toBe(false);
  });
});
