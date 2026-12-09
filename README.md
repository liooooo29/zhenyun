# 斟韵 VerseSip

> 斟酌之间，诗意自成。

本地优先的 AI 诗词创作台：不配置任何 API Key，直接调用本机已登录的 Claude Code / Codex CLI 生成与改写；作品存本地文件，不上传。支持唐诗、宋词、现代诗，26 套主题，每套带「读页 + 分享图」双面貌。

![题壁 · 粉墙主题读页](docs/shot-tibi.png)

## 能力

| 能力 | 说明 |
| --- | --- |
| 体类 | 唐诗（绝句/律诗）、宋词（词牌格律）、现代诗（自由体） |
| 创作锚点 | 15+ 名诗风格参考；可粘贴 1–3 首示例诗学习句式 |
| 单句重写 | 整篇生成后逐句重写，可锁定字句、多候选挑选 |
| 韵脚校验 | 平水韵 / 词林正韵 / 中华新韵三套离线韵书，出韵标注，支持邻韵通押、转韵、词牌变体 |
| 未收录词牌 | 贴示例词自举推导格律，词库越用越全 |
| 作品管理 | 本地保存（`data/works.json`）、版本回退、导出 |

## 主题系统

主题不是换色，是换纸形：每套主题同时决定读页版式与分享图长相，两面同语言、不同像素（DOM CSS 与 SVG 渲染器共吃一份几何合同，99 条 bun 测试钉住）。既有绢素印泥、宋椠刻本、册页题跋等古典纸形，也有云笺/玄璃/霜璃等玻璃材质与液态玻璃实验（WebGL 真折射）。

## 主题一览

| | | |
| --- | --- | --- |
| <img src="docs/themes/01.png" width="260"> | <img src="docs/themes/04.png" width="260"> | <img src="docs/themes/05.png" width="260"> |
| 01 绢素 · 印泥 | 04 朱丝栏稿纸 | 05 册页题跋 |
| <img src="docs/themes/06.png" width="260"> | <img src="docs/themes/07.png" width="260"> | <img src="docs/themes/08.png" width="260"> |
| 06 宋椠刻本 | 07 冬素雪笺 | 08 墨海 · 当代水墨 |
| <img src="docs/themes/09.png" width="260"> | <img src="docs/themes/10.png" width="260"> | <img src="docs/themes/11.png" width="260"> |
| 09 此刻 · 数字极简 | 10 山海青绿 | 11 朱拓碑帖 |
| <img src="docs/themes/13.png" width="260"> | <img src="docs/themes/14.png" width="260"> | <img src="docs/themes/15.png" width="260"> |
| 13 手札行楷 | 14 诗展海报 | 15 山水画卷 |
| <img src="docs/themes/16.png" width="260"> | <img src="docs/themes/17.png" width="260"> | <img src="docs/themes/18.png" width="260"> |
| 16 活字铅块 | 17 曲牌乐谱 | 18 长卷横轴 |
| <img src="docs/themes/19.png" width="260"> | <img src="docs/themes/20.png" width="260"> | <img src="docs/themes/21.png" width="260"> |
| 19 今声 · 现代排印 | 20 云笺 · 系统 | 21 玄璃 · 渐进 |
| <img src="docs/themes/22.png" width="260"> | <img src="docs/themes/26.png" width="260"> | <img src="docs/themes/27.png" width="260"> |
| 22 霜璃 · 渐进 | 26 团扇 · 扇面 | 27 题壁 · 粉墙 |
| <img src="docs/themes/28.png" width="260"> | <img src="docs/themes/29.png" width="260"> | <img src="docs/themes/30.png" width="260"> |
| 28 折扇 · 扇面 | 29 回文锦 · 织锦 | 30 瓷铭 · 青花 |
| <img src="docs/themes/31.png" width="260"> | <img src="docs/themes/32.png" width="260"> | |
| 31 签诗 · 诗籤 | 32 液态玻璃 | |

## 快速开始

```bash
bun install
bun dev        # http://localhost:3000
bun test       # 分享图两面契约 98 钉
```

前提：本机已登录 Claude Code 或 Codex CLI（生成能力由其承担，无额外账号与密钥）。

## 结构

| 路径 | 职责 |
| --- | --- |
| `app/` | Next.js 页面与 API 路由（生成、校韵、保存） |
| `lib/engine/` | 本机 AI 桥接（Claude Agent SDK / `codex exec` 流式） |
| `lib/share/` | 分享图 SVG 渲染器（主题几何合同的一半） |
| `lib/cipai/` | 词谱数据（821 牌 2332 体） |
| `components/editor/` | 工作台、读页、自写台 |
| `styles/themes.css` | 主题材质层（合同的另一半） |
| `scripts/shareImage.test.ts` | 两面契约测试 |

需求与设计文档见 [docs/PRD.md](docs/PRD.md)。
