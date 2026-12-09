# Tasks: inline-continue

## Phase 0 · 入口撤钮（约 1 小时，随 intent-first 一起回归）

- [x] 1. 第一屏撤「续我这一句」（已随 intent-first v3 完成：现首屏只有一问一框一「写」钮，全代码无该入口；v3 口径下「试写/起句三选」钮不复存在）
- [x] 2. 对齐确认（intent-first v3 口径）：首屏一问一框一「写」钮零决定；荐法行在落纸页控制条（style-reco）；「起句三选」未实装、不属本 change。灰字只出现在编辑器行下

## Phase 1 · 行内补全（约 1 天）

- [x] 3. suggest 调用：已写行 + form + 韵书（+ 可选荐法）→ 下一行（buildSuggestNext + suggestNext + /api/suggest；韵位约束走 rhymeConstraintFor，七绝二四押韵、词牌按句式、现代诗不限字数；实弹验真「疑是银河落大荒」「此心安处即吾乡」均押下平七阳）
- [x] 4. ghost text 渲染；Tab/→ 采纳、打字作废、Esc 清除（ghost = useGhostSuggest 视图态，未采纳不入 PoemState；三交互实弹通过，提示签「Tab 采纳 · Esc 清除」）
- [x] 5. 上句改动重算；停顿 600ms 触发；失败静默（content-key 变化即重算，AbortController 打断旧请求；500 级失败静默无感，实测 502 不留痕）
- [x] 6. 回归：`npx tsc --noEmit` + `node scripts/smoke.mjs` 71/71 全绿 + 主题抽查 05竖排/15画卷/18卷轴/21玄璃（灰字跟 `--ink-2` 72%、提示签跟 `--accent`，暗纸翻亮灰；截图存证）

## 不做（Non-goals）

- 全文自动写作；一行多候选；改动生成契约与体裁判定。
