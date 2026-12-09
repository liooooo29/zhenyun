# Design: unified-reco

## Context

现状三条互不通气的「法」面（详见 proposal.md — Why）：

1. ControlBar 参考行：`参考：《X》· 作者 [换一首][不用参考][为何参考？]`（useRefs 游标循环）。
2. 「更多▾」16 个诗人 persona chips（styles.json，`styleIds` 多选；名里嵌着诗风词后缀「李白 · 豪放飘逸」）。
3. 导语「师法《X》」＋换候选列表（intent-first 12，refs 单选 pin）。

推荐是两套：`recommendRefs` 只排参考诗（form+3 / styleTags+3 / topics+4），风格靠用户自己点。改写意图（RewritePanel）自由文本直进 rewrite prompt，「婉约点」落不成词表词。约束：PoemState 注入契约 `styleIds/refIds` 不动；生成契约/体裁/韵书/校验不动；零 API 纯规则；产品五原则（尤其它：零决定、减法、不静默注入、预设是例子）。

## Goals / Non-Goals

**Goals:**
- 「法」只有一个状态源：荐法对（诗风词＋参考诗），展示＝注入。
- 诗风词表成为生成风格词、改写意图词的唯一词源。
- 落纸页第一屏决定数不增反减（参考行＋更多 → 一条荐法行）。

**Non-Goals:**
- 不做多首参考、不做按诗人筛参考、不做开放词库（见 proposal 非目标）。
- 不动 prompt 输出契约；不给名帖加收藏/排序等集子语义。

## Decisions

**D1. 词表独立成文件 `lib/styles/shifeng.json`，styles.json 降为名帖。**
每词项：`{id, name, aliases[], forms[], points[]}`；名帖 persona：`{id, poet, styleId, refs[], points[]}`（保留旧 id 做兼容映射）。
备选：在 styles.json 里加 tags 字段——否：词表要被 mandate/RewritePanel/recommend 三处引用，埋在 persona 里不是「唯一词源」。
词项成套（首版 12）：豪放、婉约、沉郁、空灵、边塞、旷达、清丽、平易、缠绵、闲雅、冷峻、浪漫。现 16 persona 后缀逐一归并（飘逸→豪放、顿挫→沉郁、山水→空灵、隽永→清丽、疏朗→旷达、雄健→豪放、悱恻→缠绵、温润→闲雅、热烈→豪放、思辨→冷峻、童真→清丽、自由→浪漫、浅白→平易），别名表承担意图词（「豪放些」「婉约点」「边塞味」…）。

**D2. 荐法对＝单一状态，useRefs 演化为 useReco。**
`{style: ShifengMeta|null, ref: RefMeta|null, off: boolean}`；生成时派生 `styleIds=[style.id]`、`refIds=[ref.id]`，off 时双空。备选：保留两个独立数组只在 UI 合并——否：推荐逻辑还是两套，会再漂移。
不师法＝整组关（双空）＋「恢复荐法」；手点诗风词/名帖＝改对的对应半边（半边可空：如只要风格不要参考）。这是对 intent-first 12「不师法只关 refIds」的超集，spec 已按新语义写。

**D3. 推荐两段式，不做 16×20 全排列。**
先按心有所想（体裁亲和＋主题/别名词命中）排诗风词取 top1（平手取体裁亲和高者），再以该词的 styleTags/topics 排参考诗取 top1，成一对；「换」展开候选对列表＝词 top3 × 各自 top2 参考，点选替换（沿 intent-first 12 非盲循环形态）。备选：全对打分——否：320 对解释不清，两段式可分别说「为何」。

**D4. 意图词解析进 mandate.ts，最长匹配，不猜。**
`parseStyleWords(text, lexicon)`：别名最长命中 → 词 id；心有所想命中且用户未手选 → 荐法对风格半边自动取之（导语如实）；RewritePanel 意图命中 → rewrite body 带同 id。解析不到按普通意图原文透传（spec 已写）。

**D5. UI：一条荐法行进 ControlBar，名帖从「更多▾」进。**

```
[心有所想 textarea……………………………]
[荐法：宜豪放 · 师法《将进酒》· 李白  [换][不师法][为何？]  [更多▾] [生成整首草稿]]
                                     └ 换 → 候选对 chips：「豪放·《将进酒》」「沉郁·《登高》」…（点选即重写）
[更多▾ →] 诗风词 chips（体裁过滤）… · [名帖]
[名帖 →] 诗人卡（所擅诗风/代表作/笔法要点/[以其为法]）
导语：此想宜作七绝，宜豪放，师法《将进酒》——判词。
```

备选：荐法行并进导语——否：控制条是「注入旋钮」所在（不静默注入的可见面），导语只陈述结果。

## Risks / Trade-offs

- [不师法语义扩到风格半边，老用户以为只关参考] → 按钮文案留「不师法」但「为何？」明说整组；手点诗风词可只恢复风格半边，出口在。
- [词项归并有歧义（清丽/隽永、豪放/雄健）] → 别名表显式映射，persona 后缀归并写进 shifeng.json 迁移注释；QA 按词表点检。
- [两段式推荐错过好对（词对了参考不对）] → 「换」展开候选对可人工纠；D3 的 top3×top2 已给 6 对可选。
- [旧稿 styleIds 存的是 persona id] → 兼容映射 persona.id → styleId，读到旧 id 自动折算，不迁移存量 works.json。

## Migration Plan

0. 归档顺序依赖：unified-reco 必须在 intent-first 归档之后归档——creation-entry 的 MODIFIED delta 要求目标 spec 已存在（validate INFO 已示警：只 ADDED 允许先归）。
1. 先落 shifeng.json + 名帖改造 + 兼容映射（纯数据，可回滚：删新文件还原 styles.json）。
2. 再落 useReco/推荐/UI（组件替换，回滚＝还原组件）。
3. smoke 基线 42/42，只增不减；每 Phase 末回归 tsc + smoke。

## Open Questions

（无——名帖入口定在「更多▾」内，词表首版 12 词定稿见 D1。）
