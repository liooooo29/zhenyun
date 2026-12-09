# Proposal

## Why

主题的「形」已成体系：形态层（lib/forms ＋ ThemeFormLayer）、CSS 面版式隐喻（themes.css）、分享面版式隐喻（lib/share/shareStyle）三处协同，近几轮收形（弱形主题 pass、补形之锚、拆撞车 04 格/16 盘、17 曲牌打磨）把合同磨出来了，但合同只活在代码注释与测试钉里——换人、回退、加主题时没有一处可查的行为约定。现在落成 spec，防回退、给后续主题定门。

## What Changes

- 新增 capability `theme-forms`：主题形态层＋两面（CSS 面/分享面）版式隐喻的行为合同，收编既有约定：
  - 形随诗走：意象定材质排布、句读定拍位；同文同画（同种子同画，流式不闪）、换种子换谱面、无句兜底。
  - 笔触合同：笔触永不越框；blur 异或 tex；tex＝断口只上实心块（压痕毛边），细线归 0＝连续笔（断口滤镜会把细线打散成噪点）。
  - 形是构图件：形态层画构图件不画底纹；旧痕只落边角，不进诗行区。
  - 两面同语言：CSS 面与分享面各带各的排版、说同一套词汇；落角随排版走。
  - 分享图随主题：色/排向/画框/性格随主题；同稿同图（确定性抖动）；同族构图件不撞形（04 一字一格宫格 ≠ 16 一字一物排版盘）。
- 实现侧无新功能：①–④ 已收形，本工单以「对账既有实现、补差距、钉回归」为主。

## 非目标（Non-Goals）

- 不动生成契约（buildGenerate JSON）、体裁/韵书/校验规则——已有约定不动。
- 不做主题编辑器/用户自定义主题/新增主题；不改主题清单与色板。
- 不做 FrameShell 家具合同（落款印/此刻钟/抬头）——家具不是形，另案。
- 不做动效、不做竖排新排式；不回退 06 鱼尾黑口真拓素材等已落定决定。
- 不动读页/自写台的交互流（谁吃形态层是调用方的事，合同只管形怎么长）。

## Capabilities

### New Capabilities

- `theme-forms`: 主题形态层与两面版式隐喻——形随诗走的生成合同、笔触词汇（晕/断口）、构图件与旧痕落位、CSS 面与分享面同语言、分享图随主题的确定性与拆撞车。

### Modified Capabilities

（无——既有四个 capability 不涉主题形态行为。）

## Impact

- 代码（只对账与补差，不重构）：`lib/forms/yuepu.ts`、`lib/ink/mohai.ts`、`components/editor/ThemeFormLayer.tsx`、`styles/themes.css`、`lib/share/shareStyle.ts`、`lib/share/shareImage.ts`。
- 测试：`scripts/theme-forms.test.ts`、`scripts/shareImage.test.ts`——合同的钉面；缺口补钉。
- 回归口径：`bunx tsc --noEmit` ＋ `bun test` 全绿；视觉验收 T3 preview 截图（无头浏览器禁用）。
