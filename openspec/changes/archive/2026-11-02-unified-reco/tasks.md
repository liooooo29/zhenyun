# Tasks: unified-reco

## 1. 词表与数据

- [x] 1.1 新建 `lib/styles/shifeng.json`：12 诗风词（豪放/婉约/沉郁/空灵/边塞/旷达/清丽/平易/缠绵/闲雅/冷峻/浪漫），每项 aliases（意图词）+ forms 体裁亲和 + points 笔法要点
- [x] 1.2 `styles.json` 降为名帖：persona 挂 styleId（后缀归并：飘逸→豪放、顿挫→沉郁、山水→空灵、隽永→清丽、疏朗→旷达、雄健→豪放、悱恻→缠绵、温润→闲雅、热烈→豪放、思辨→冷峻、童真→清丽、自由→浪漫、浅白→平易），保留 refs/points；提供 persona.id → styleId 兼容映射（旧稿 styleIds 折算）
- [x] 1.3 `mandate.ts` 增 `parseStyleWords`：词表别名最长匹配命中 → 词 id；解析不到按原文透传
- [x] 1.4 回归：`npx tsc --noEmit` + `node scripts/smoke.mjs`（42/42 不减）

## 2. 荐法引擎

- [x] 2.1 `recommend.ts` 两段式荐对：先排诗风词（体裁亲和＋主题/别名命中）取 top，再按该词 styleTags/topics 排参考取 top，输出候选对（top3 词 × 各 top2 参考）
- [x] 2.2 `useRefs` → `useReco`：荐法对状态 `{style, ref, off}` ＋游标/换/不师法/恢复；生成派生 styleIds/refIds（off 双空、半边可空）
- [x] 2.3 回归：`npx tsc --noEmit` + `node scripts/smoke.mjs`

## 3. UI 一条线

- [x] 3.1 ControlBar 荐法行：合并参考行＋「更多▾」入口；展示「宜〈诗风〉· 师法《X》」；[换] 展开候选对 chips 点选即重写、[不师法] 整组关＋恢复荐法、[为何？] 说明整组来源
- [x] 3.2 「更多▾」改造：诗风词 chips（体裁亲和过滤、换体裁清理不匹配）＋[名帖] 入口；名帖面板＝诗人卡（所擅诗风/代表作/笔法要点/[以其为法]）
- [x] 3.3 导语对齐：「此想宜作七绝，宜豪放，师法《将进酒》」诗风与来源同亮；旧「仅风格锚点」徽章保留在对内无正文参考上
- [x] 3.4 回归：`npx tsc --noEmit` + `node scripts/smoke.mjs`

## 4. 改写共用词表

- [x] 4.1 RewritePanel 意图词走 `parseStyleWords`：命中词 id 进 rewrite 请求（与生成风格同词源）；未命中按意图原文
- [x] 4.2 心有所想含诗风意图词且用户未手选 → 荐法对风格半边自动取之，导语如实展示
- [x] 4.3 回归：`npx tsc --noEmit` + `node scripts/smoke.mjs`

## 5. 回归与实测

- [x] 5.1 实弹 QA（T3 preview 截图）：荐法行对展示 / 换候选对 / 不师法双空＋恢复 / 名帖以其为法 / 改写「婉约点」带词 id；主题 16 与种子口径不变，works.json 备份还原
- [x] 5.2 全量回归：`npx tsc --noEmit` + `node scripts/smoke.mjs`（42/42 基线，新增场景只增不减）
