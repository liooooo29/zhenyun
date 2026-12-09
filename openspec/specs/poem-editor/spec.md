# poem-editor Specification

## Purpose

编辑器行内续写：写完一行或停顿即在下一行浮现灰字建议，Tab/→ 点头才入稿，未采纳只存视图态；建议受当前体裁格律约束，永不阻塞打字。

## Requirements

### Requirement: 行内灰字续写
编辑器中写完一行（回车/标点）或停顿约 600ms 后，下一行必须浮现灰字建议；Tab/→ 采纳，继续打字即作废，Esc 清除。第一屏不得出现「续写」入口。

#### Scenario: Tab 采纳
- **WHEN** 灰字建议可见且用户按 Tab
- **THEN** 该建议成为正式行（lines[i]），可继续往下续

#### Scenario: 打字作废
- **WHEN** 灰字建议可见且用户继续输入
- **THEN** 灰字立即消失且不阻塞输入

### Requirement: 灰字不入状态
未采纳的灰字必须只存在于视图态（组件 local state），绝不写入 PoemState.lines；采纳才 commit。

#### Scenario: 未采纳不入稿
- **WHEN** 灰字出现后用户未按 Tab 就离开或继续输入
- **THEN** PoemState.lines 必须保持不变

### Requirement: 随写随正
上句被改动时旧灰字作废并重算；suggest 调用失败或超时必须静默无建议，永不阻塞打字。

#### Scenario: 改上句重算
- **WHEN** 用户修改已写的一行
- **THEN** 下一行灰字必须按新上句重算

### Requirement: 补全受格律约束
suggest 输出必须受当前体裁规则约束（七绝二四押韵与粘对、词牌句式；现代诗无约束）；校验带只对已采纳行显示。

#### Scenario: 七绝补全押韵
- **WHEN** 在七绝第二句后请求续写
- **THEN** 建议行必须符合七绝韵位与粘对规则
