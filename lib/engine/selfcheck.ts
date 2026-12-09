// lib/engine/selfcheck.ts
// 自检向导纯逻辑（PRD §5.2 环境自检、§10 验收首条）：
// 三态探测结果 → 展示行 + 按态引导（未装＝安装＋登录；未登录＝登录）+ 生成门禁与解释。零 React、零 IO。
export type EngineId = 'claude' | 'codex';

/** 引擎专用配置目录（相对 home）——词汇表常量（客户端可安全引用；drivers/claude.ts 与 detect 探测共用这一个决定） */
export const ENGINE_CONFIG_DIR_REL = '.zhenyun/claude-engine';

/** 三态词汇（探测端 detect.ts 产出同款）：未装 / 未登录 / 就绪 */
export type EngineState = 'missing' | 'no-auth' | 'ready';

export interface EnginesState {
  claude: EngineState;
  codex: EngineState;
}

export interface EngineCheck {
  id: EngineId;
  name: string;
  state: EngineState;
  label: string;   // 就绪 / 未登录 / 未检测
  steps: string[]; // 按态给引导；就绪 → 空
}

const RECHECK = '回到本页点「重新检测」';

const GUIDE: Record<EngineId, { install: string; login: string }> = {
  claude: {
    install: '安装：npm install -g @anthropic-ai/claude-code',
    // 引擎用专用配置目录（隔离 skills/插件）——那份目录看不到交互环境的登录，须单独登录一次
    login: `终端运行 CLAUDE_CONFIG_DIR=~/${ENGINE_CONFIG_DIR_REL} claude auth login 完成登录（引擎专用登录，一次即可）`,
  },
  codex: {
    install: '安装：npm install -g @openai/codex',
    login: '终端运行 codex login 完成登录（复用本机默认登录态）',
  },
};

const LABEL: Record<EngineState, string> = { ready: '就绪', 'no-auth': '未登录', missing: '未检测' };

/** 计费透明（pi-claude-code 同款警示位）：不配置 API Key ≠ 零成本——生成消耗该登录的套餐内用量 */
export const BILLING_NOTE = '生成消耗所选引擎登录的套餐内用量额度（claude 按订阅计划内计量）；斟韵不配置、不托管任何 API Key';

const NAMES: Record<EngineId, string> = { claude: 'Claude CLI', codex: 'Codex CLI' };

// 按态组装引导：未装先装再登录；未登录只补登录（不重复装）
function stepsOf(id: EngineId, state: EngineState): string[] {
  if (state === 'ready') return [];
  const g = GUIDE[id];
  return state === 'missing' ? [g.install, g.login, RECHECK] : [g.login, RECHECK];
}

export function selfcheckRows(state: EnginesState): EngineCheck[] {
  return (['claude', 'codex'] as EngineId[]).map((id) => ({
    id,
    name: NAMES[id],
    state: state[id],
    label: LABEL[state[id]],
    steps: stepsOf(id, state[id]),
  }));
}

export function canGenerate(state: EnginesState): boolean {
  return state.claude === 'ready' || state.codex === 'ready';
}

/** 生成被禁用时的解释文案；可生成时为 null */
export function blockedReason(state: EnginesState): string | null {
  if (canGenerate(state)) return null;
  const anyInstalled = state.claude !== 'missing' || state.codex !== 'missing';
  return anyInstalled
    ? 'CLI 已装但未登录——生成暂不可用；编辑与格律校验不受影响，按引导登录其一即可恢复'
    : '未检测到本机 CLI（claude / codex）——生成暂不可用；编辑与格律校验不受影响，按引导安装登录其一即可恢复';
}
