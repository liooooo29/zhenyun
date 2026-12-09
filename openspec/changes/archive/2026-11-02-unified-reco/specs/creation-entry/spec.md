# creation-entry 变更（unified-reco）

## MODIFIED Requirements

### Requirement: 风格 chips 降级与过滤
风格相关控件收进「更多▾」（落纸页控制条）：展开后选择位只显示与当前体裁匹配的**诗风词 chips**（按诗风词表的体裁亲和过滤，写七绝不出现纯词风）；原 16 个诗人 persona chip 从选择位退役，改为名帖浏览入口（见 style-reco）。第一屏仍零决定，「更多▾」仍是渐进披露。

#### Scenario: 展开更多
- **WHEN** 用户在落纸页点「更多▾」
- **THEN** 展开区显示体裁过滤后的诗风词 chips 与名帖入口，不再显示诗人多选 chips

#### Scenario: 换体裁清理
- **WHEN** 用户换到与已选诗风词体裁亲和不符的体裁
- **THEN** 不匹配的诗风词自动取消选择，不静默跨体裁注入

#### Scenario: 七绝不出现海子
- **WHEN** 当前体裁为 jueju
- **THEN** 「更多▾」内不得出现仅标 modern 的诗家
