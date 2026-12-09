// scripts/cipai-resolve.test.ts — 词表边界层行为测试（复合体 id / 裸旧 id / 兜底 / 选项）
// 向量纪律：常量向量钉已知牌（如梦令/清平乐/虞美人/水调歌头）；兜底规则从表内取样钉行为。
import { describe, expect, test } from 'bun:test';
import { canonicalVariantId, cipaiVariantOptions, resolveCipai, segsOf, visibleInscribe, CIPAI_TUNES } from '../lib/cipai/index.ts';

describe('resolveCipai', () => {
  test('复合 id 精确落体', () => {
    const ref = resolveCipai('rumengling#0');
    expect(ref?.variant.id).toBe('rumengling#0');
    expect(ref?.variant.lines).toEqual([6, 6, 5, 6, 2, 2, 6]);
    expect(ref?.tune.name).toBe('如梦令');
  });

  test('裸旧 id 走 legacy 映射（清平乐→旧谱体，韵位照旧表）', () => {
    const ref = resolveCipai('qingpingle');
    expect(ref?.variant.id).toBe('qingpingle#L');
    expect(ref?.variant.rhymes).toEqual([[0, 1, 2, 3], [5, 7]]);
  });

  test('裸旧 id 映射到又一体也照落（临江仙→#7）', () => {
    expect(resolveCipai('linjiangxian')?.variant.id).toBe('linjiangxian#7');
  });

  test('裸 id 无映射 → #0；正体阵亡牌已清零（145 体修复后牌牌有 #0）', () => {
    const withZero = CIPAI_TUNES.find((t) => !t.id.includes('#') && !['rumengling', 'qingpingle', 'yumeiren', 'shuidiaogetou', 'linjiangxian', 'huanxisha', 'buzuanshi', 'zhegutian', 'dielianhua', 'manjianghong'].includes(t.id)
      && t.variants.some((v) => v.id.endsWith('#0')));
    expect(withZero).toBeDefined();
    expect(resolveCipai(withZero!.id)?.variant.id).toBe(`${withZero!.id}#0`);

    // 「正体阵亡 → 首个存活体」曾可从表内取样；黑名单清零后该态不存在（每个牌都带 #0，导入器同报 0）。
    // resolveCipai 的「无 #0 落首体」分支只作防御保留——表内无样本可钉，不写假测试（不从实现输出反推期望）。
    for (const t of CIPAI_TUNES) {
      expect(t.variants.some((v) => v.id.endsWith('#0'))).toBe(true);
    }
  });

  test('未知 id / 空 → null；复合 id 找不到体 → null', () => {
    expect(resolveCipai('不存在的牌')).toBeNull();
    expect(resolveCipai('')).toBeNull();
    expect(resolveCipai(null)).toBeNull();
    expect(resolveCipai('rumengling#99')).toBeNull();
  });
});

describe('canonicalVariantId', () => {
  test('裸旧 id 归一到映射体；复合 id 原样；未知原样', () => {
    expect(canonicalVariantId('yumeiren')).toBe('yumeiren#L');
    expect(canonicalVariantId('rumengling#3')).toBe('rumengling#3');
    expect(canonicalVariantId('没这牌')).toBe('没这牌');
    expect(canonicalVariantId(null)).toBe('');
  });
});

describe('cipaiVariantOptions', () => {
  test('一牌多体、正体在前；label 是牌名＋体名，字数句数进 meta', () => {
    const opts = cipaiVariantOptions();
    expect(opts.length).toBe(CIPAI_TUNES.reduce((a, t) => a + t.variants.length, 0));
    expect(opts.length).toBeGreaterThanOrEqual(2000);
    const first = opts.find((o) => o.value === 'rumengling#0');
    expect(first?.label).toBe('如梦令 · 正体');
    expect(first?.meta).toBe('33字·7句'); // 单片不带片数
    // 正体在前：带 #0 的牌，#0 选项必排在该牌其它体之前
    for (const t of CIPAI_TUNES) {
      const ids = opts.filter((o) => o.value.startsWith(`${t.id}#`)).map((o) => o.value);
      const zero = ids.indexOf(`${t.id}#0`);
      if (zero > 0) expect(`${t.id} #0 未排最前`).toBe('');
    }
  });

  test('keywords 带牌名/别名/拼音，供搜索过滤', () => {
    const opts = cipaiVariantOptions();
    const y = opts.find((o) => o.value === 'yumeiren#L');
    expect(y?.keywords).toContain('虞美人');
    expect(y?.keywords).toContain('一江春水'); // 旧表别名
    expect(y?.label).toBe('虞美人 · 又一体（春花秋月何时了）');
  });

  test('同牌撞名缀「其一/其二」按体序；不撞名不加缀', () => {
    const opts = cipaiVariantOptions();
    // 九张机 20 体里「又一体（两张机）」一对撞名（#1 韵 [0,1,2,5] / #12 韵 [0,1,5]），仅韵位不同
    expect(opts.find((o) => o.value === 'jiuzhangji#1')?.label).toBe('九张机 · 又一体（两张机） · 其一');
    expect(opts.find((o) => o.value === 'jiuzhangji#12')?.label).toBe('九张机 · 又一体（两张机） · 其二');
    expect(opts.find((o) => o.value === 'jiuzhangji#9')?.label).toBe('九张机 · 又一体（轻丝）');
  });

  test('多片带片数（梅花曲 4 片），单片不带', () => {
    const opts = cipaiVariantOptions();
    expect(opts.find((o) => o.value === 'meihuaqu#0')?.meta).toBe('92字·21句·4片');
    expect(opts.find((o) => o.value === 'jiuzhangji#0')?.meta).toBe('30字·6句');
  });
});

describe('segsOf', () => {
  test('双片词两界两题（浣溪沙 [3,3]6 句 / 满江红 [11,11]22 句，向量钉表内真谱）', () => {
    expect(segsOf(resolveCipai('huanxisha#0')!.variant.stanzas, 6)).toEqual([
      { start: 0, end: 3, label: '上阕' },
      { start: 3, end: 6, label: '下阕' },
    ]);
    expect(segsOf(resolveCipai('manjianghong#0')!.variant.stanzas, 22)).toEqual([
      { start: 0, end: 11, label: '上阕' },
      { start: 11, end: 22, label: '下阕' },
    ]);
  });

  test('多片标第N片；行数按稿裁齐（末片裁到稿尾）', () => {
    expect(segsOf([2, 2, 2], 5)).toEqual([
      { start: 0, end: 2, label: '第1片' },
      { start: 2, end: 4, label: '第2片' },
      { start: 4, end: 5, label: '第3片' },
    ]);
  });

  test('不足两片＝null：单片谱、空谱、没写够首片', () => {
    expect(segsOf([6], 6)).toBeNull();
    expect(segsOf(null, 6)).toBeNull();
    expect(segsOf([3, 3], 3)).toBeNull();
    expect(segsOf([3, 3], 0)).toBeNull();
  });
});

describe('visibleInscribe', () => {
  test('题款/分享吃可见句：滤空句句位重排，片签跟到该片首个可见句（首片不标）', () => {
    const lines = ['甲一', '甲二', '', '乙一', '乙二', '乙三'];
    const { lines: vis, segAt } = visibleInscribe(lines, segsOf([3, 3], 6));
    expect(vis).toEqual(['甲一', '甲二', '乙一', '乙二', '乙三']); // 空句出列（编辑留白不进题款）
    expect(segAt.get(0)).toBeUndefined(); // 首片不标
    expect(segAt.get(2)).toBe('下阕'); // 乙一＝滤后 2（原 3）——片签不随滤空错位
  });

  test('片首是空行：片签跟到下一个可见句（片不塌）；无片＝只滤空', () => {
    const lines = ['甲一', '甲二', '', '丙一', '丙二'];
    const { lines: vis, segAt } = visibleInscribe(lines, segsOf([2, 3], 5));
    expect(vis).toEqual(['甲一', '甲二', '丙一', '丙二']);
    expect(segAt.get(2)).toBe('下阕'); // 下阕首句（原 2）是空行 → 签跟丙一
    const none = visibleInscribe(lines, null);
    expect(none.segAt.size).toBe(0);
  });
});
