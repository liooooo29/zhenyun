#!/usr/bin/env node
// scripts/build-rhyme-data.mjs
// 构建三本韵书 → lib/rhyme/books/{pingshui,cilin,xinyun}.json
// 平水韵：下载 oriYunDict.json（jkak/pingShuiYun，106 韵目 · 字[注记] 混排），失败 → 内置演示精简表（明确标注 demo）
// 词林正韵：由平水韵按《词林正韵》十九部合并表派生（公开常识，手编映射）
// 中华新韵：无拼音数据无法机器派生 → 内置十四部常用字演示表（标注 demo）
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'rhyme', 'books');

// ---- 平水韵 106 韵目（名目字唯一，可作规范名匹配） ----
const RHYME_NAMES = {
  '东': '上平一东', '冬': '上平二冬', '江': '上平三江', '支': '上平四支',
  '微': '上平五微', '鱼': '上平六鱼', '虞': '上平七虞', '齐': '上平八齐',
  '佳': '上平九佳', '灰': '上平十灰', '真': '上平十一真', '文': '上平十二文',
  '元': '上平十三元', '寒': '上平十四寒', '删': '上平十五删',
  '先': '下平一先', '萧': '下平二萧', '肴': '下平三肴', '豪': '下平四豪',
  '歌': '下平五歌', '麻': '下平六麻', '阳': '下平七阳', '庚': '下平八庚',
  '青': '下平九青', '蒸': '下平十蒸', '尤': '下平十一尤', '侵': '下平十二侵',
  '覃': '下平十三覃', '盐': '下平十四盐', '咸': '下平十五咸',
  '董': '上声一董', '肿': '上声二肿', '讲': '上声三讲', '纸': '上声四纸',
  '尾': '上声五尾', '语': '上声六语', '麌': '上声七麌', '荠': '上声八荠',
  '蟹': '上声九蟹', '贿': '上声十贿', '轸': '上声十一轸', '吻': '上声十二吻',
  '阮': '上声十三阮', '旱': '上声十四旱', '潸': '上声十五潸', '铣': '上声十六铣',
  '筱': '上声十七筱', '巧': '上声十八巧', '皓': '上声十九皓', '哿': '上声二十哿',
  '马': '上声二十一马', '养': '上声二十二养', '梗': '上声二十三梗', '迥': '上声二十四迥',
  '有': '上声二十五有', '寝': '上声二十六寝', '感': '上声二十七感', '琰': '上声二十八琰',
  '豏': '上声二十九豏',
  '送': '去声一送', '宋': '去声二宋', '绛': '去声三绛', '寘': '去声四寘',
  '未': '去声五未', '御': '去声六御', '遇': '去声七遇', '霁': '去声八霁',
  '泰': '去声九泰', '卦': '去声十卦', '队': '去声十一队', '震': '去声十二震',
  '问': '去声十三问', '愿': '去声十四愿', '翰': '去声十五翰', '谏': '去声十六谏',
  '霰': '去声十七霰', '啸': '去声十八啸', '效': '去声十九效', '号': '去声二十号',
  '箇': '去声二十一箇', '祃': '去声二十二祃', '漾': '去声二十三漾', '敬': '去声二十四敬',
  // 异体韵目名（源数据用字）：个=箇、俭=琰
  '个': '去声二十一箇', '俭': '上声二十八琰',
  '径': '去声二十五径', '宥': '去声二十六宥', '沁': '去声二十七沁', '勘': '去声二十八勘',
  '艳': '去声二十九艳', '陷': '去声三十陷',
  '屋': '入声一屋', '沃': '入声二沃', '觉': '入声三觉', '质': '入声四质',
  '物': '入声五物', '月': '入声六月', '曷': '入声七曷', '黠': '入声八黠',
  '屑': '入声九屑', '药': '入声十药', '陌': '入声十一陌', '锡': '入声十二锡',
  '职': '入声十三职', '缉': '入声十四缉', '合': '入声十五合', '叶': '入声十六叶',
  '洽': '入声十七洽',
};

const CJK = (s) => (s ?? '').replace(/[^一-鿿]/g, '');

function normalizeKey(key) {
  const found = [];
  for (const ch of key) if (RHYME_NAMES[ch] && !found.includes(RHYME_NAMES[ch])) found.push(RHYME_NAMES[ch]);
  return found[0] ?? null;
}

function parseContent(text) {
  const groups = {};
  const eat = (canonical, chars) => {
    if (!canonical) return;
    const list = new Set(groups[canonical] ?? []);
    // 字[注记] 混排：注记是读法说明（为[作为]、差[参差]），不入字表
    for (const ch of CJK(String(chars).replace(/\[[^\]]*\]/g, ''))) list.add(ch);
    groups[canonical] = [...list];
  };
  // 1) JSON 对象：{ 韵目 → string | string[] | [{char:'…'}] }
  try {
    const obj = JSON.parse(text);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        const canonical = normalizeKey(k);
        if (Array.isArray(v)) {
          for (const item of v) {
            if (typeof item === 'string') eat(canonical, item);
            else if (item && typeof item === 'object' && typeof item.char === 'string') eat(canonical, item.char);
            else if (item && typeof item === 'object' && typeof item.ch === 'string') eat(canonical, item.ch);
          }
        } else if (typeof v === 'string') {
          eat(canonical, v);
        } else if (typeof v === 'number') {
          eat(canonical, String(v));
        }
      }
    }
  } catch { /* 非 JSON，走文本解析 */ }
  // 2) 文本行：`key value` / `key:value`
  if (Object.keys(groups).length < 50) {
    for (const line of text.split('\n')) {
      const m = line.match(/^(\S+)[\s:：]+(.+)$/);
      if (!m) continue;
      eat(normalizeKey(m[1]), m[2]);
    }
  }
  return groups;
}

async function fetchWithTimeout(url, ms = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'user-agent': 'zhenyun-build' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally { clearTimeout(t); }
}

const RAW_CANDIDATES = [
  'https://raw.githubusercontent.com/jkak/pingShuiYun/master/data/oriYunDict.json',
  'https://raw.githubusercontent.com/jkak/pingShuiYun/main/data/oriYunDict.json',
];

async function tryDownload() {
  for (const url of RAW_CANDIDATES) {
    try {
      const groups = parseContent(await fetchWithTimeout(url, 15000));
      if (Object.keys(groups).length >= 90) return { groups, source: url };
    } catch { /* 下一源 */ }
  }
  return { groups: null, source: null };
}

// ---- 内置演示表（网络全部失败时使用） ----
const DEMO = {
  '上平一东': '东同铜桐筒童僮瞳中衷忠虫终戎崇嵩弓躬宫融雄熊穹穷冯风枫丰充隆空公功工攻蒙笼聋珑洪红鸿虹丛翁聪通蓬烘潼胧砻瞢',
  '上平四支': '支枝移为垂吹碑奇宜仪皮儿离施知驰池规危夷师姿迟眉悲之芝时诗棋旗辞词期祠基疑姬丝司葵医帷思滋持随痴维卮麾慈遗肌脂雌披嬉炊篱兹亏卑蕤骑曦歧岐谁斯私窥熙欺疵笞羁彝颐资糜饥衰锥姨楣祗涯伊追蓍缁箕椎罴篪萎匙脾嶷治骊狸怡漪尼栖累而鸱推縻璃祁绥逵羲羸肢骐訾狮奇嗤咨堕睢漓蠡噫馗辎胝鳍蛇陴淇淄丽筛厮氏痍貔比僖贻祺嘻鹂瓷琦嵋怩熹孜台蚩罹魑丕琪耆衰惟剂提禧居栀戏畸椅磁痿离佳虽仔寅委崎隋逶倭黎犁',
  '上平七虞': '虞愚娱隅无芜巫于孟榆衢区驱珠株蛛殊铢输儒襦需须雏俱弧胡壶湖瓠乎呼糊醐蝴卢芦泸炉颅舻租涂屠菟酥姑孤沽辜壶袪枯刳砧呼俞逾愉渝窬榆瑜窳雨迂纡迂驱躯趋刍拘俱驹',
  '上平十一真': '真因茵辛新薪晨辰臣人仁神亲申伸绅身宾滨邻鳞麟珍尘陈春津秦频苹颦银垠筠巾民珉缗贫淳醇纯唇伦纶轮沦匀旬巡驯钧均臻榛姻寅彬鹑皴遵循振甄岷谆椿询恂峋莘堙呻缗',
  '下平七阳': '阳扬杨羊洋佯徉徜翔祥详庠香乡彰樟张王梁良凉粮量纲汪盲荒黄簧皇煌遑傍忙茫琅郎廊霜双堂棠唐樟塘糖膛螳当铛宕浪狼廊琅囊磅房防方妨芳坊纺仿访放亡忘网往辋芒茫忙盲邙羌枪腔锵镗汤趟躺烫堂糖膛雍臃饔',
  '下平十一尤': '尤邮优忧流留榴骝刘由油游猷悠攸牛修羞秋周州洲舟酬仇柔俦畴筹稠邱抽湫遒收鸠不愁休囚求裘球浮谋牟眸矛侯猴喉讴沤鸥楼陬偷头投钩沟幽彪疣绸浏瘤犹邹酋售韬揉蹂搜馊',
  '上平二冬': '冬彤农宗钟龙舂容庸封胸凶汹浓秾松冲逢峰蜂恭供',
  '上平十四寒': '寒韩丹单安难坛滩弹檀残干肝竿乾阑栏澜兰看刊丸桓纨端湍酸团官观冠宽欢盘蟠瞒漫餐鞍',
};

// ---- 词林正韵 106→19 合并映射（《词林正韵》十九部，公开常识） ----
const CILIN_MAP = [
  ['第一部',   ['上平一东','上平二冬','上声一董','上声二肿','去声一送','去声二宋']],
  ['第二部',   ['上平三江','下平七阳','上声三讲','上声二十二养','去声三绛','去声二十三漾']],
  ['第三部',   ['上平四支','上平五微','上平八齐','上平十灰','上声四纸','上声五尾','上声八荠','上声十贿','去声四寘','去声五未','去声八霁','去声十一队']],
  ['第四部',   ['上平六鱼','上平七虞','上声六语','上声七麌','去声六御','去声七遇']],
  ['第五部',   ['上平九佳','上平十灰','上声九蟹','上声十贿','去声九泰','去声十卦','去声十一队']],
  ['第六部',   ['上平十一真','上平十二文','上平十三元','上声十一轸','上声十二吻','上声十三阮','去声十二震','去声十三问','去声十四愿']],
  ['第七部',   ['上平十三元','上平十四寒','上平十五删','下平一先','上声十三阮','上声十四旱','上声十五潸','上声十六铣','去声十四愿','去声十五翰','去声十六谏','去声十七霰']],
  ['第八部',   ['下平二萧','下平三肴','下平四豪','上声十七筱','上声十八巧','上声十九皓','去声十八啸','去声十九效','去声二十号']],
  ['第九部',   ['下平五歌','上声二十哿','去声二十一箇']],
  ['第十部',   ['上平九佳','下平六麻','上声二十一马','去声十卦','去声二十二祃']],
  ['第十一部', ['下平八庚','下平九青','上平十蒸','上声二十三梗','上声二十四迥','去声二十四敬','去声二十五径']],
  ['第十二部', ['下平十一尤','上声二十五有','去声二十六宥']],
  ['第十三部', ['下平十二侵','上声二十六寝','去声二十七沁']],
  ['第十四部', ['下平十三覃','下平十四盐','下平十五咸','上声二十七感','上声二十八琰','上声二十九豏','去声二十八勘','去声二十九艳','去声三十陷']],
  ['第十五部', ['入声一屋','入声二沃']],
  ['第十六部', ['入声三觉','入声十药']],
  ['第十七部', ['入声四质','入声十一陌','入声十二锡','入声十三职','入声十四缉']],
  ['第十八部', ['入声五物','入声六月','入声七曷','入声八黠','入声九屑','入声十六叶']],
  ['第十九部', ['入声十五合','入声十七洽']],
];

// 中华新韵十四部演示表（常用字，无平仄细分；demo 级，标注警告）
const XINYUN_DEMO = {
  '一麻': '妈麻马骂吧八拔把爬怕发法乏达答打大搭他她它那拿哪阿啊丫牙芽呀压鸭佳家加假价瓜刮夸花华话沙纱茶查差渣扎炸撒洒咱咋擦岔',
  '二波': '波播薄坡破婆摸磨抹佛多夺朵躲拖托脱驼妥唾挪罗锣洛乐落歌哥鸽割格阁各科棵可课渴客喝合河何和贺黑核火热或货阔国锅过果窝卧我握坐座左作昨',
  '三皆': '阶街皆接揭节结截洁杰借姐些歇写血谢协斜鞋学雪穴月越乐约跃缺却确雀鹊略掠觉决绝别撇铁贴帖蝶叠灭蔑列烈裂劣切窃',
  '四开': '开揩该概改盖才材财猜采彩菜在再载栽灾崽代带待呆袋台抬苔太态胎耐奶乃来赖海孩还唉哀爱碍挨矮外',
  '五微': '微威危为围违委尾伟卫位未味归规龟鬼贵柜桂非飞肥匪费肺废灰挥恢辉回悔会惠慧汇亏盔葵魁愧追锥吹垂睡水谁虽随岁遂碎翠崔催脆嘴最醉罪',
  '六豪': '豪毫号好耗浩高膏稿告考拷靠熬凹翱袄奥包胞苞宝保堡饱报暴抱刨袍跑炮抛标彪表飘漂票苗描秒庙猫毛帽冒贸刀掏逃桃陶套讨劳牢老涝捞草操曹槽早澡灶遭招朝昭找照罩烧少绍邵饶扰绕稍勺',
  '七尤': '尤由油邮游优忧悠幽酉有友又右幼谋眸某否浮复负妇夫头投偷透斗豆逗兜都读独堵睹度渡吐途图土兔奴努怒路露鲁炉卢陆绿六溜留流刘柳楼漏娄沟勾狗够口扣寇抠欧殴偶呕藕抽愁仇秋丘求球囚修羞休朽秀袖嗅牛扭纽州周舟粥肘帚宙昼骤收手首守受授寿柔揉蹂搜馊瘦凑邹走奏揍',
  '八寒': '安鞍按案岸暗山三伞散惨残参餐缠禅蝉产颤搀铲咸闲衔现县线先鲜掀弦险显献限陷燃然染冉软山衫删珊闪陕扇善单丹耽担胆淡弹蛋但旦潭谈痰毯探滩贪叹滩摊忐袒坦炭碳坛檀弹禅缠蝉产阐颤铲搀禅馋缠蟾潺孱山杉珊删煽闪陕疝扇赡瞻占沾粘毡展斩盏崭栈站战湛颤',
  '九文': '文闻纹蚊门闷分芬纷奋粉份奔本喷盆真针珍枕震阵镇沉陈尘趁衬称成城诚程承乘惩逞秤晨辰伸身深申呻审婶甚慎肾渗人仁忍刃认任饪春纯唇蠢醇顺舜瞬润闰昏婚魂混温闻稳问困昆坤捆滚棍村存寸尊遵樽孙损笋',
  '十唐': '唐塘糖堂膛棠汤躺烫趟荡当挡党铛葬藏仓苍舱沧床闯创疮窗双霜爽桑嗓丧伤商赏响上让嚷壤瓤糠康扛抗亢炕钢岗港杠缸行航杭航巷洋羊阳杨扬养痒样仰央秧殃鞅氧晾凉粮良梁量两辆亮谅跟郎廊狼朗浪郎榔琅螂囊旁傍磅胖庞螃防房方妨芳坊纺仿访放亡忘网往望芒茫忙盲邙箱镶湘厢想响相香乡像向项象降详翔祥享',
  '十一庚': '庚更耕羹梗更供工公功攻宫恭弓躬拱巩贡共哄红洪虹鸿宏横衡亨轰东冬咚懂动冻栋洞通同铜桐筒童瞳统痛中终钟忠衷肿种众重虫充冲崇从丛聪匆葱笼隆龙拢聋弄农浓脓荣茸绒容溶熔融冗充奉逢缝凤奉风封峰锋蜂丰枫疯讽逢缝冯生升声胜圣盛乘绳省剩成城诚程承惩逞秤称撑橙横恒哼耕坑坑坑空孔恐控',
  '十二齐': '其一其棋奇骑齐旗期七漆妻凄戚起启气汽器泣遗衣依医伊姨移疑仪宜椅倚已以易亿义艺意议一乙忆益异译谊臆翼逸滴敌笛底低滴第帝弟递地缔的堤提题蹄啼体替涕剃离李里理力立丽利例历沥梨黎礼鲤隶励泥尼你拟腻西吸析息栖夕惜稀溪锡熄膝习席袭熄洗喜戏系细隙丝司思斯撕嘶私死四寺饲似肆嗣赐次刺雌祠词辞此茨瓷磁姿滋资子紫字自恣渍仔籽姊',
  '十三支': '支枝肢之芝知脂只指纸止址趾旨志治至制致智质置执直值植职殖侄只得德地秩掷室失实食识时石十什拾世市事是师诗施狮尸适始驶使是式势示视试士氏释柿日蜜必笔毕逼鼻比彼鄙闭避臂痹币弊匹披批劈辟僻屁',
  '十四姑': '姑沽孤菇辜箍古谷骨鼓股故顾固雇枯哭苦裤酷库酥苏素诉塑宿速俗肃束数属署鼠暑树术述竖恕书舒枢输蔬梳殊淑熟赎足族祖组阻卒租促醋粗粗初础楚出除锄厨橱雏触畜矗',
};

function buildXinyun() {
  const groups = {};
  for (const [name, chars] of Object.entries(XINYUN_DEMO)) {
    groups[name] = [...new Set(CJK(chars))];
  }
  return groups;
}

async function main() {
  const { groups: pingshui, source } = await tryDownload();
  const demo = !pingshui;
  if (pingshui) {
    console.log(`[M-04] 平水韵：下载成功（${Object.keys(pingshui).length} 部，${source}）`);
  } else {
    console.warn('[M-04] 平水韵：所有网络源失败 ← 使用内置演示精简表');
    for (const [k, v] of Object.entries(DEMO)) console.warn(`  ⚠ 演示表：${k}（${CJK(v).length} 字）`);
  }
  const base = demo
    ? DEMO
    : Object.fromEntries(Object.entries(pingshui).filter(([, v]) => v.length >= 8));

  const mk = (book, name, groups, extra = {}) => ({
    meta: { book, name, builtAt: new Date().toISOString().slice(0, 10),
      source: demo ? '内置演示精简表（网络源不可用）' : source, demo, ...extra },
    groups,
  });

  const out = {
    'pingshui.json': mk('pingshui', '平水韵', base),
    'cilin.json': mk('cilin', '词林正韵',
      Object.fromEntries(CILIN_MAP.map(([name, list]) => {
        const chars = new Set();
        for (const id of list) for (const c of base[id] ?? []) chars.add(c);
        return [name, [...chars]];
      })), { derivedFrom: '平水韵 × 十九部合并表' }),
    'xinyun.json': mk('xinyun', '中华新韵', buildXinyun(),
      { demo: true, source: '内置常用字演示表（无拼音数据，无法机器派生）',
        note: '无拼音数据无法机器派生，内置常用字演示表（demo）' }),
  };

  await mkdir(OUT_DIR, { recursive: true });
  for (const [file, data] of Object.entries(out)) {
    await writeFile(join(OUT_DIR, file), JSON.stringify(data, null, 1) + '\n');
    const chars = Object.values(data.groups).reduce((n, v) => v.length + n, 0);
    console.log(`[M-04] ✓ ${file}：${Object.keys(data.groups).length} 部 / ${chars} 字`);
  }
  if (demo) console.warn('[M-04] ⚠ 当前为演示级韵书：未收录字会走 AI 兜底，UI 将显示提示。');
}

main().catch((e) => { console.error(e); process.exit(1); });