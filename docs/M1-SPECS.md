# 斟韵 M1 · 模块规格书（OpsSpecs）

> 依据：PRD v0.4（`docs/PRD.md`）· 计划文件（`/home/liooooo/.claude/plans/vivid-yawning-lightning.md`）
> 约定：**每个模块先定规格（功能点 / 输入输出 / 边界 / 验收）再实现**；状态列随进度更新。
> 默认主题 = 01 绢素 · 印泥；主题清单 19 个；零 API Key。

## 一、UI 布局规格（分区图 + 组件清单 + 交互规则）

### 1.1 编辑器主页分区图

> 2026-10-15 修订：用户评审指出三栏仪表盘与 `prototypes/*.html` 差距过大。**视觉契约以原型为准**——编辑器为单栏书写台（文档流），非仪表盘。分区如下：

```
┌──────────────────────────────────────────────────────────────────────────┐
│ 工具行（居右）：作品 · 导出 · 主题切换                                      │
├──────────────────────────────────────────────────────────────────────────┤
│ ▶ 题签 header（文档流，max-w 880 居中）                                   │
│   [斟韵竖排侧签|slogan]  《题目》（44px 可编辑）                            │
│                         副题：七言绝句 · 平水韵 · 下平十一尤                │
│                         唐诗 · 宋词 · 现代诗（体裁导航）                   │
│ ▶ 控制条（单行内联）：[体裁▾] 风格chips(4+更多) 参考诗▾ 附  [生成整首草稿]  │
│ ▶ 诗稿画布（按主题皮肤：横排行 / 竖排列 / 卷轴横展18）                     │
│   行块 ── 暮雨敲窗入客舟●   （行间内联纸签：重写 / 续句 / 出韵换字）       │
│ ▶ 校验带（画布下文字行）                                                  │
│   韵脚：1舟·2悠·4愁 平水韵 下平十一尤  「寒」出韵→换 愁/洲/流 · 韵书▾·孤雁 │
│ ▶ 卷尾落款：Claude CLI 就绪 · Codex 就绪 · 零 API Key                     │
└──────────────────────────────────────────────────────────────────────────┘
```

**尺寸层级**：页面单栏 max-w 880px 居中可滚动；题签标题 44px/字距 .34em；行块字 27px/字距 .5em/行距 1.8；候选纸签 = paper-2 底 + 3px 朱砂左边 + 硬投影，**文档流内联**（横排插在行后、竖排/卷轴在列区之下）；校验带 13px。
**断点**：单栏天然响应式（无抽屉）；<640px 控制条换行、标题字号降至 32px。

### 1.2 组件清单

| 组件 | 目录 | 职责 |
|---|---|---|
| AppShell | components/AppShell.tsx | 文档骨架（工具行+题签+控制条+画布+校验带+落款）+ 主题 class 挂载 |
| Header | components/editor/Header.tsx | 题签：竖排侧签 + 44px 可编辑标题 + 副题 + 唐诗/宋词/现代诗导航 |
| ControlBar | components/editor/ControlBar.tsx | 单行控制条：体裁/风格chips(4+更多)/参考诗/附加(折叠)/生成印章 |
| PoemCanvas | components/editor/PoemCanvas.tsx | 行块渲染（横排行/竖排列/卷轴横展18）+ 候选纸签内联槽位 + 流式光标 |
| LineBlock | components/editor/LineBlock.tsx | 单行：逐字渲染、点击=重写、句尾停靠=补全、韵脚印泥方、出韵波浪 |
| RewritePanel | components/editor/RewritePanel.tsx | 3 候选、再来一版、意图标签、锁定字输入（纸签内联） |
| CompleteBubble | components/editor/CompleteBubble.tsx | 停靠态补全候选 3（纸签内联） |
| CheckPanel | components/editor/CheckPanel.tsx | 校验带：韵脚摘要/出韵候选/韵书切换/邻韵开关 |
| ThemeMenu | components/editor/ThemeMenu.tsx | 19 主题选择器 |
| PoemList / PoemView | components/poems/* | 作品列表 / 只读展示 |
| usePoemState | lib/hooks/usePoemState.ts | 行状态、改笔史（recordOp/revertOp 纯函数）、自动保存 |
| useEngine | lib/hooks/useEngine.ts | /api/* 调用封装 |

### 1.3 交互规则

1. 点行块 → 该行下方出重写面板；重写成功即替换行 + 入版本栈 + 自动保存（防抖 1.5s）
2. 句尾停靠（点击末尾空白格/按 Tab）→ CompleteBubble 3 候选；补全候选句尾韵字先过韵书校验
3. 出韵字标黄（主题 01 = 朱砂底），点击出韵字 → 字级 3 候选（**仅合韵字集内**）
4. 主题切换即时换肤（data-theme + CSS 变量），偏好写 settings
5. 生成整首：流式逐行浮现（行级 fade-in，错峰 250ms）；控制条「作诗中…」状态可继续编辑
6. 现代诗：校验带不渲染；未检测 CLI：顶部引导条（黄）不阻塞编辑

## 二、模块清单（opspecs：方案 → 实现 → 验收 → 状态）

| # | 模块 | 功能点 | 输入 → 输出 | 边界 / 验收 | 状态 |
|---|---|---|---|---|---|
| M-01 | 脚手架 | 手动骨架 next@15 + react19 + tailwind4 + ts | `bun run dev` → localhost:3000 起服 | 无 create-next-app 交互；build 通过 | ✓ |
| M-02 | 数据·风格与参考诗集 | PRD 4.2 的 16 风格 + 锚点诗 | styles.json + refs.json → 可解析 | 16 条；有版权现代诗只收风格要点不录全文 | ✓ |
| M-03 | 数据·词牌格律 | 10 词牌正体（句读/字数/韵位）+ 别名映射 | cipai.json | 如梦令/浣溪沙/卜算子/清平乐/虞美人/鹧鸪天/临江仙/蝶恋花/水调歌头/满江红 | ✓ |
| M-04 | 数据·韵书构建 | 下载平水韵全量 → 派生词林正韵(106→19)；中华新韵(14 韵部)演示表 | build-rhyme-data.mjs → books/*.json | 平水 106 部/1.8 万字全量、词林 19 部派生全量（不带 demo 标）；新韵演示表标 demo；网络源全失败才降级演示表并打警告 | ✓ |
| M-05 | 韵书校验引擎 | 韵位识别/出韵检测/合韵字集/邻韵开关/未收录兜底 | checkPoem(lines, book, opts) → 行级 status | smoke：合韵/出韵/未收录三态 + 孤雁出群 | ✓ |
| M-06 | 存储 | settings → node:sqlite（~/.zhenyun/zhenyun.db）；作品 → data/works.json（单机单写） | settings/works | 写读删 + 进程重启恢复；改笔史为会话内存态（不持久化） | ✓ |
| M-07 | 引擎适配器 | detect(版本缓存) + claude -p(--verbose stream-json) + codex exec 双驱动 + 单并发队列 + 超时 + prompts 装配 + JSON 提取兜底 | 事件流 → line-delta | /api/health 双引擎状态；真实生成一首七绝（天倾秋雨入江流…全合韵）；无僵尸进程 | ✓ |
| M-08 | API 层 | health / generate(SSE) / complete / rewrite / rhyme | fetch 契约 | curl 各端点 200；generate 流式推行（start/delta/done 帧序验证） | ✓ |
| M-09 | 主题系统 | themes.ts 19 主题 + themes.css 变量 + ThemeMenu + 持久化 | data-theme → 换肤 | settings GET/PUT 验证通过；即时换肤浏览器验证 | ✓ |
| M-10 | 编辑器主界面 | 分区布局 + LineBlock/InputPanel/RewritePanel/CompleteBubble/CheckPanel | 交互 → 状态更新 | PRD §10 编辑器相关验收项全过 | ✓ |
| M-11 | 作品管理 | 自动保存/列表页/单作页/改笔史回退（VersionTrail） | 作品 ↔ works.json | 刷新恢复；列表可见；「回此笔」句级回退 | ✓ |
| M-12 | 收尾 | build && start 冒烟 + M1-NOTES + smoke 全绿 | CI 式检查 | `bun run build && bun run start` 全流程可用 | ✓ |

**依赖顺序（实现序）**：M-01 → M-02/M-03/M-04(数据可并行) → M-05 → M-06 → M-07 → M-08 → M-09 → M-10 → M-11 → M-12