# Tasks

## 1. 合同钉补缺

- [x] 1.1 两面词汇清单对账：逐主题核对 themes.css 版式特色与 lib/share/shareStyle DECOR（marks/back/lineRender）的签名记号是否两面都在，产出清单结论与缺口列单（写进本文件 1.1 勾选注记）；验证：清单覆盖全部带形态主题，缺口逐条列明
  - 对账口径：themes.css 各主题头注/版式注释命名的签名记号 ↔ DECOR back/marks/lineRender（＋shareImage frameOf 画框词汇）。19 款全覆盖：
  - 01 绢素：绢纹经纬(silkBack)｜印阵四章(suMark)｜款印入阵(sealAt)＝**两面在**
  - 04 朱丝栏：一字一格宫格(cellLine)｜双线版框(boxInnerMark+frameOf)＝**两面在**
  - 05 册页：中缝(foldSeam)｜后学敬观跋(guMark)｜藏印(sealChar)＝在；**缺→G1**：折痕晕影、乌丝栏界行（share 只有中缝线）；豁免：挖裱开窗线（分享面无开结构，开窗线随 KaiStack 开走无落点）
  - 06 宋椠：界行(jiehangBack)｜黑口鱼尾版心(kebenMark，两面同素材)｜双边(frameOf)｜做旧(kebenBack)＝**两面在**；豁免：书耳/牌记（书形四件套家具另案，non-goal）、朱圈点韵脚（分享面无韵脚数据，design open question）
  - 07 冬素：雪梅构图(snowBack 梅枝/五瓣/二形态)｜飘雪｜雪檐波缘堆带＝**两面在**；豁免：冷灰纸影（纸面表面处理，雪语汇三件已两面在）
  - 08 墨海：墨场墨晕(inkBack)｜海线枯笔飞白斜丝＝在；**缺→G2**：溅点、墨月（CSS 真笔触四件，share 只有两件）
  - 09 此刻：标尺两级刻(rulerBack)｜mono 行号(numMono)｜此刻▌游标(nowMark)＝**两面在**（时间戳=唯一时变成素，spec 确定性豁口）
  - 10 山海：远岫/石青大峰/框底缓丘/云雾隔层/泥金勾脊(mountainBack)＝**两面在**
  - 11 朱拓：拓纹(rubBack)｜界格厚排(rubLine)＝**两面在**
  - 13 手札：折光折痕(foldBack)｜挪抬头(letterMark)｜日期条｜封缄印(sealAt 收小同语，CSS 注释自证)＝**两面在**；豁免：出韵红笔圈改/候选便签（校勘件，无韵脚数据）
  - 14 诗展：超大标题｜空心大序号(numOutline)＝**两面在**
  - 15 山水：云山景(hjSceneSvg 两面同串)｜天光细晕题跋｜款印＝**两面在**（既有钉面全绿）
  - 16 活字：盘帮盘膛(trayBack)｜字块错落/散铅(blockLine)＝**两面在**
  - 17 曲牌：工尺列(musicMark)｜双小节线｜韵脚音符♪＝**两面在**；豁免：♭出韵（同 13）、谱面形态层谱字/板眼/注列（CSS 面形态层，分享面以三件套说同一乐谱语）
  - 18 长卷：卷轴杆(frameOf scroll)＝在；**缺→G3**：卷首题跋「题一首·斟韵夜录」、卷尾款记「斟韵制」（DECOR 无 18 条目，share 只有杆＋通用款印）
  - 19 今声：钴蓝书脊(spineBack)｜校样朱笔贴行(colophonMark)｜■今声款＝在；**缺→G4**：行号字形——CSS「校红汉字行号」(numOf 默认 cnNum) vs share numRed 零补位 mono 数字，两面不同字；豁免：方点句读韵脚（无韵脚数据）
  - 20 云笺：Notes 白页卡(cardBack，满幅含题同语)＝**两面在**
  - 21 玄璃：釉光星野(aurora.ts 两面同天)｜磨砂卡＋1px 渐变环＝在；豁免：渐进模糊檐口 8 层（DOM 玻璃特效，分享面以磨砂卡＋渐变环说同语）
  - 22 霜璃：晨光渐层(dawn)｜霜蕨咬角(frost.ts 两面同形)｜白玻璃卡＝**两面在**
  - 跨题豁免：词分片片签/隔断线——单幅分享构图不带分片签（15 分栏形制例外随句入列，SharePoem.segs 注释即此合同）
  - **缺口列单（4 条，2.1 收形）**：G1＝05 折痕晕影＋乌丝栏界行（补 foldSeam 晕影＋淡界行）；G2＝08 溅点＋墨月（补 inkBack 签名笔触）；G3＝18 卷首题跋＋卷尾款记（补 DECOR '18' marks）；G4＝19 行号字形（numRed 改 cnNum 汉字，对齐 numOf 合同）
- [x] 1.2 分享图确定性钉：scripts/shareImage.test.ts 加「同稿同图」钉——同稿同主题两次 shareSvg 输出字符串相等（排除 09）；09 钉「仅时间戳文本不同」（构图位一致）；验证：先红后绿，钉名对应 spec「分享图确定性」两条 Scenario
  - 落钉：describe「分享图确定性」两 it（钉名即 Scenario 名）——「同稿同图」全主题扫 18 款逐字节相等（09 豁口）；「时间戳只动文本」mask「此刻 HH:MM」后逐字节一致＋断言时变词只在时间戳文本。行为已实装（抖动全字词推导）钉即绿；变异探针先红后绿＝blockLine 歪角/rulerBack 刻度注入 Math.random() 两钉皆红，还原复绿（钉有牙，非空转）
- [x] 1.3 回归：`bunx tsc --noEmit` ＋ `bun test` 全绿；验证：命令输出 0 error / 0 fail
  - tsc 0 error；bun test 432 pass / 0 fail（430＋2 新钉）

## 2. 缺口收形

- [x] 2.1 按 1.1 缺口列单补差：缺签名记号补记号（CSS 面与分享面同词汇），无缺口则勾过并在注记写「无缺口」；验证：每个缺口条目要么补齐（补后测试/截图可证），要么注明豁免理由
  - 四缺口全补齐（先红后绿：describe「两面词汇缺口收形」4 钉先红→补形→全绿）：
  - G1 05：foldSeam 补中缝渐变晕带（30px、峰 ink 6%＝CSS ::after 同数，晕是渐变不是贴条）＋栏左缘乌丝栏界行 ink 10%（CSS .vcols > * border-left 同语，比刻本 1.0 淡一档）
  - G2 08：inkBack 补墨月（大晕 moon-glow＝光＋断口月边 268° 残弧 large-arc，mohai「不画月画月光」同语）＋溅点×6 短锋圆头一甩（躲开飞白扫线带，点带贴其下不压字）
  - G3 18：DECOR 补 '18'＋juanMark 卷首题跋「斟韵 · 夜录」（右杆侧 x＝W−72）＋卷尾款记「斟韵制」（款印上，PoemPage .preface/.colophon 同词）；「X一首」动态题随最右题列自答（ShareGeo 无题字段，静态家具字走 13 letterMark 先例）
  - G4 19：numRed 改 cnNum 汉字行号＋去 mono（对齐 numOf 默认＝cnNum 合同；零补位 mono 归 09）——CSS「校红汉字行号」同字
- [x] 2.2 回归：`bunx tsc --noEmit` ＋ `bun test` 全绿；验证：命令输出 0 error / 0 fail
  - tsc 0 error；bun test 436 pass / 0 fail（432＋4 缺口钉）

## 3. 验收

- [x] 3.1 核心主题两面目视 QA：T3 preview 截图核 17/16/04/06 两面（CSS 面＋分享图）满足 spec 五条合同（形随诗走/断口落位/旧痕边角/两面同语言/拆撞车）；验证：截图目视逐条过，存档浏览器 artifacts
  - 截图存档 ~/…/browser-artifacts/qa-themeforms-<id>-<face>.png 八面齐（分享面 PNG 皆 2× 陷阱，identify 量倍确认 2160×1978＝1080×989、06 竖式 2224×2700＝1112×1350）
  - 17 曲牌：CSS 贴行成谱（工尺列红竖合四一上尺工凡＋谱字残字＋句尾朱点♪）／share 三件套（工尺列＋双小节线＋句尾♪）——形随诗走✓（三句有♪、三句「丈」无＝韵随句走）两面同语言✓ 断口/旧痕无该族词汇
  - 16 活字：CSS 盘帮盘膛＋字块错落＋韵脚散铅红块／share 盘框＋字块倾落＋散铅空铅两块斜躺句尾盘内（笔触不越框✓）——形随诗走✓ 两面同语言✓（韵脚红块属分享面豁免族）
  - 04 朱丝栏：CSS 一字一格朱格笔直＋双线版框＋稿纸底格／share 同格同框（2160×1978）——形随诗走✓ 两面同语言✓
  - 拆撞车 04 宫格 vs 16 排版盘：两面各自成立——04 红格等宽笔直无倾、16 灰铅错落带散铅＋单线盘，视觉语汇分明✓
  - 06 宋椠：CSS 双边＋界行＋黑口鱼尾版心＋做旧＋书耳/款记／share 同四件（鱼尾黑形＋黑口黑条同素材落版心中缝、做旧斑痕落右上左下角＝旧痕边角✓）——形随诗走✓（右起列序 一→四 正确）两面同语言✓ 韵脚朱点 share 面无＝豁免族
- [x] 3.2 终回归：`bunx tsc --noEmit` ＋ `bun test` 全绿；验证：命令输出 0 error / 0 fail
  - tsc 0 error；bun test 436 pass / 0 fail（含 1.2 确定性 2 钉＋2.1 缺口 4 钉）

## Workflow follow-up

- 评审过后归档：`/opsx:archive theme-forms`（归档时同步 delta 入 main spec）。
- 归档后验证 main spec `openspec/specs/theme-forms/spec.md` 无 delta 头残留。
