// lib/themes/themes.ts
// 主题系统：定稿主题集合（01 绢素·印泥 为默认）
// token 色值从 prototypes/*.html 的 :root 提取；dir/frame 为布局开关（M1 只做横/竖二态）
// accent2 为必备副强调（行号/眉题/卷轴杆），与 styles/themes.css 一一对应；
// 深色主题 11 的 accent/bad 为提亮后色值（原色在乌墨底上对比不足）
export type ThemeDir = 'h' | 'v';

export interface ThemeDef {
  id: string;        // 两位编号（CSS data-theme 用）
  name: string;      // 展示名
  paper: string;     // 画布底色
  paper2: string;    // 面板/卡片衬色
  ink: string;       // 正文
  ink2: string;      // 次要文字
  accent: string;    // 批注/印泥朱
  accent2: string;   // 副强调（金/青/赭）
  line: string;      // 发丝线
  bad: string;       // 出韵/错误
  dir: ThemeDir;     // 诗句走向：横排 | 竖排（按 prototypes/*.html 实测：竖排 05/06/18）
  frame: false | 'box' | 'scroll' | 'keben'; // 画框：无 | 朱丝栏线框（04）| 卷轴（18）| 宋椠双栏版框（06）
  form?: 'ink-sea'; // 形态层（形随诗走）：无（省略）| 墨海景窗（08）；06 宋椠＝纸性贴图、17 曲牌＝竖排双谱（列＋小字列），都不走笔触引擎
  numeral?: 'mono'; // 行号制式：省略＝中文序号 | 'mono'＝零补位 01/02（09 数字极简，DOM 对齐分享面 numMono）
  note: string;      // 视觉隐喻一句
}

export const THEMES: ThemeDef[] = [
  { id: '01', name: '绢素 · 印泥', paper: '#F5F1E4', paper2: '#EFE9D8', ink: '#221A12', ink2: '#5A4E3E', accent: '#9E2B25', accent2: '#7A5C3E', line: '#D8CDB5', bad: '#A63A2E', dir: 'h', frame: false, note: '素绢为底，朱印点睛' },
  { id: '04', name: '朱丝栏稿纸', paper: '#F5EFE0', paper2: '#EFE8D6', ink: '#26231C', ink2: '#6B6252', accent: '#9E2B25', accent2: '#C2A88E', line: '#D9CFBA', bad: '#A63A2E', dir: 'v', frame: 'box', note: '栏界分明，直书如誊稿' },
  { id: '05', name: '册页题跋', paper: '#EFE7D2', paper2: '#E9DFC7', ink: '#20180F', ink2: '#7A6B54', accent: '#9E2B25', accent2: '#8F7A5C', line: '#D6CBB2', bad: '#A63A2E', dir: 'v', frame: false, note: '旧册展阅，字里藏跋' },
  { id: '06', name: '宋椠刻本', paper: '#EFE3C8', paper2: '#E7D9B8', ink: '#1F1A12', ink2: '#6B5F4A', accent: '#8F2B1F', accent2: '#7A6244', line: '#B8A982', bad: '#A63A2E', dir: 'v', frame: 'keben', note: '版片墨气，古刻之光' },
  { id: '07', name: '冬素雪笺', paper: '#FBFAF5', paper2: '#F4F2EA', ink: '#23201B', ink2: '#8A8378', accent: '#A63A2E', accent2: '#9A9284', line: '#E4E0D4', bad: '#A63A2E', dir: 'h', frame: false, note: '雪笺素净，点朱如梅' },
  { id: '08', name: '墨海 · 当代水墨', paper: '#F3F1E8', paper2: '#FFFFFF', ink: '#23201B', ink2: '#7E7668', accent: '#9E2B25', accent2: '#7A7468', line: '#DAD5C6', bad: '#A63A2E', dir: 'h', frame: false, form: 'ink-sea', note: '留白如海，一纸烟云' },
  { id: '09', name: '此刻 · 数字极简', paper: '#FAFAF8', paper2: '#F1F1EC', ink: '#141414', ink2: '#9B9B94', accent: '#C0392B', accent2: '#A8A8A0', line: '#E8E8E2', bad: '#C0392B', dir: 'h', frame: false, numeral: 'mono', note: '删尽浮饰，唯余此刻' },
  { id: '10', name: '山海青绿', paper: '#F2EDDC', paper2: '#EAE4D2', ink: '#1F2725', ink2: '#6E7A75', accent: '#21494B', accent2: '#C9A55C', line: '#DED5BC', bad: '#A0442A', dir: 'h', frame: false, note: '青绿设色，山水有灵' },
  { id: '11', name: '朱拓碑帖', paper: '#1B1613', paper2: '#241C14', ink: '#E9DDBD', ink2: '#B4A685', accent: '#D05A45', accent2: '#B99855', line: '#453A2C', bad: '#E07B5E', dir: 'h', frame: false, note: '夜拓如碑，朱砂醒目' },
  { id: '13', name: '手札行楷', paper: '#F7F0DC', paper2: '#F2EAD4', ink: '#2E2A24', ink2: '#8A8174', accent: '#C23B22', accent2: '#4C5A6B', line: '#E2D9C0', bad: '#B4432F', dir: 'h', frame: false, note: '尺素传情，信手随心' },
  { id: '14', name: '诗展海报', paper: '#F4F0E6', paper2: '#EDE8DC', ink: '#1C1A16', ink2: '#7C7466', accent: '#A6311F', accent2: '#8C8272', line: '#C9C2B4', bad: '#B4432F', dir: 'h', frame: false, note: '大字排布，海报张力' },
  { id: '15', name: '山水画卷', paper: '#E9E5D9', paper2: '#DFDACB', ink: '#2F3E4A', ink2: '#4E5D66', accent: '#A93226', accent2: '#7D8C97', line: '#C7C3B6', bad: '#B4432F', dir: 'h', frame: false, note: '云山生成，诗入留白' },
  { id: '16', name: '活字铅块', paper: '#EDE6D4', paper2: '#E6DFCC', ink: '#3A352B', ink2: '#7A7162', accent: '#9E2B25', accent2: '#7C7568', line: '#D3C9B2', bad: '#A63A2E', dir: 'h', frame: false, note: '铅字压痕，实感厚重' },
  { id: '17', name: '曲牌乐谱', paper: '#F9F3E4', paper2: '#F3EDDC', ink: '#2E2A24', ink2: '#837B6A', accent: '#A6311F', accent2: '#5A6E8A', line: '#D6CDB6', bad: '#B4432F', dir: 'v', frame: false, note: '倚声填词，谱上有律' },
  { id: '18', name: '长卷横轴', paper: '#EFE6CE', paper2: '#E3D9BC', ink: '#2B2620', ink2: '#736A58', accent: '#9E2B25', accent2: '#5B4633', line: '#CFC3A4', bad: '#A63A2E', dir: 'v', frame: 'scroll', note: '徐徐展卷，横轴千里' },
  { id: '19', name: '今声 · 现代排印', paper: '#ECEFF4', paper2: '#F7F9FC', ink: '#15181E', ink2: '#55606F', accent: '#2B56E8', accent2: '#B23A28', line: '#D5DAE3', bad: '#C2371F', dir: 'h', frame: false, note: '蓝脊装订，校红句读' },
  { id: '20', name: '云笺 · 系统', paper: '#F2F2F7', paper2: '#FFFFFF', ink: '#1C1C1E', ink2: '#6C6C70', accent: '#0071E3', accent2: '#8E8E93', line: '#D1D1D6', bad: '#D70015', dir: 'h', frame: false, note: '内容为纸，玻璃只给浮层' },
  { id: '21', name: '玄璃 · 渐进', paper: '#0D0A10', paper2: '#16121B', ink: '#EFE8E4', ink2: '#A898A8', accent: '#C48BA8', accent2: '#8FA0C4', line: '#2A2230', bad: '#E08070', dir: 'h', frame: false, note: '深玻璃为席，渐进模糊为檐' },
  { id: '22', name: '霜璃 · 渐进', paper: '#F5F5F7', paper2: '#FFFFFF', ink: '#1D1D1F', ink2: '#6E6E73', accent: '#0071E3', accent2: '#8E8E93', line: '#D1D1D6', bad: '#D70015', dir: 'h', frame: false, note: '白玻璃为席，晨光渐进为檐' },
  { id: '26', name: '团扇 · 扇面', paper: '#EDE6D2', paper2: '#E2D8BE', ink: '#241C12', ink2: '#6B5B42', accent: '#8A2B2B', accent2: '#A8864A', line: '#CBBB96', bad: '#A63A2E', dir: 'h', frame: false, note: '团扇合欢，曲栏随形' },
  { id: '27', name: '题壁 · 粉墙', paper: '#E9E2D2', paper2: '#DFD6C2', ink: '#2A241A', ink2: '#7A6E58', accent: '#A6311F', accent2: '#8A7A5E', line: '#C9BCA0', bad: '#A63A2E', dir: 'h', frame: false, note: '粉壁留题，字挟风霜' },
  { id: '28', name: '折扇 · 扇面', paper: '#F1EADA', paper2: '#E5DCC6', ink: '#2B2418', ink2: '#7A6B52', accent: '#8A2B2B', accent2: '#B08A4A', line: '#D2C09C', bad: '#A63A2E', dir: 'h', frame: false, note: '摺扇生风，九格成章' },
  { id: '29', name: '回文锦 · 织锦', paper: '#7A2030', paper2: '#8E2A3C', ink: '#F2DDB2', ink2: '#E2C58E', accent: '#D9A05A', accent2: '#C9A55C', line: '#A85560', bad: '#5A1018', dir: 'h', frame: false, note: '锦字回环，织以成诗' },
  { id: '30', name: '瓷铭 · 青花', paper: '#EFF2F0', paper2: '#E2E9E8', ink: '#2B4A7A', ink2: '#5A7AA0', accent: '#2B4A7A', accent2: '#7A9ABF', line: '#B8C8D2', bad: '#A63A2E', dir: 'h', frame: false, note: '青花白釉，瓷上题诗' },
  { id: '31', name: '签诗 · 诗籤', paper: '#E8DCC0', paper2: '#DCCDA8', ink: '#3A2E1C', ink2: '#7A6848', accent: '#B4382E', accent2: '#A8864A', line: '#C4B28E', bad: '#A63A2E', dir: 'h', frame: false, note: '籤中藏命，判在朱书' },
  { id: '32', name: '液态玻璃', paper: '#E9EEF4', paper2: '#F5F9FC', ink: '#1C2430', ink2: '#5A6B7E', accent: '#2B7FE0', accent2: '#7FB4E8', line: '#C3D2E2', bad: '#C2371F', dir: 'h', frame: false, note: '液面流光，玻璃为笺' },
];

export const DEFAULT_THEME = '01';

export function getTheme(id?: string | null): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

// 校样朱笔（19 今声）：排印校对符号贴行——空距/加空/接排/保留，
// 取排印工艺术语不取改错语义（诗无错）。随行序轮换＝同文同画；两面（读页/分享图）共吃一份
export const PROOF_MARKS = ['#', '∨', '∧', '○'] as const;
export const proofMarkOf = (i: number): string => PROOF_MARKS[i % PROOF_MARKS.length];
