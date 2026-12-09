// scripts/selfcheck.test.ts — 自检向导纯逻辑（lib/engine/selfcheck.ts）验收断言
// 三态探测（PRD §5.2 环境自检 / §10 首条）：未装 missing / 未登录 no-auth / 就绪 ready
// 不装 CLI 也能进主界面（生成被禁用并解释）；「装了没登录」单独成态，不再混报「未检测」
import { describe, it, expect } from 'bun:test';
import {
  selfcheckRows,
  canGenerate,
  blockedReason,
  type EnginesState,
} from '../lib/engine/selfcheck.ts';

describe('自检向导 · 检测行 selfcheckRows（三态）', () => {
  it('两行恒在（claude / codex 都展示检测结果）', () => {
    const none: EnginesState = { claude: 'missing', codex: 'missing' };
    const both: EnginesState = { claude: 'ready', codex: 'ready' };
    expect(selfcheckRows(none).map((r) => r.id).join()).toBe('claude,codex');
    expect(selfcheckRows(both).length).toBe(2);
  });

  it('状态标签随输入（就绪 / 未登录 / 未检测）', () => {
    const rows = selfcheckRows({ claude: 'ready', codex: 'no-auth' });
    expect(rows[0].label).toBe('就绪');
    expect(rows[1].label).toBe('未登录');
    expect(selfcheckRows({ claude: 'missing', codex: 'missing' })[0].label).toBe('未检测');
  });

  it('未装 → 安装＋登录＋重检；未登录 → 只给登录（不重复装）；就绪 → 无步骤', () => {
    const rows = selfcheckRows({ claude: 'missing', codex: 'no-auth' });
    const claudeSteps = rows[0].steps.join('\n');
    expect(claudeSteps).toContain('npm install -g @anthropic-ai/claude-code');
    expect(claudeSteps).toContain('登录');
    expect(claudeSteps).toContain('重新检测');
    const codexSteps = rows[1].steps.join('\n');
    expect(codexSteps).not.toContain('npm install');
    expect(codexSteps).toContain('登录');
    expect(codexSteps).toContain('重新检测');
    expect(selfcheckRows({ claude: 'ready', codex: 'ready' }).every((r) => r.steps.length === 0)).toBe(true);
  });

  it('claude 登录引导＝引擎专用配置目录登录命令（不是「复用本机登录态」——隔离目录看不到那份登录）', () => {
    const steps = selfcheckRows({ claude: 'no-auth', codex: 'missing' })[0].steps.join('\n');
    expect(steps).toContain('CLAUDE_CONFIG_DIR=~/.zhenyun/claude-engine');
    expect(steps).toContain('claude auth login');
    expect(steps).not.toContain('复用本机登录态');
  });

  it('codex 登录引导＝codex login（走本机默认登录态，命令可直接复制执行）', () => {
    const steps = selfcheckRows({ claude: 'missing', codex: 'no-auth' })[1].steps.join('\n');
    expect(steps).toContain('codex login');
  });
});

describe('自检向导 · 生成门禁 canGenerate / blockedReason', () => {
  it('任一引擎就绪 → 可生成，无解释', () => {
    expect(canGenerate({ claude: 'ready', codex: 'no-auth' })).toBe(true);
    expect(canGenerate({ claude: 'missing', codex: 'ready' })).toBe(true);
    expect(blockedReason({ claude: 'ready', codex: 'missing' })).toBeNull();
  });

  it('已装未登录 → 不可生成，解释指登录（不是安装）', () => {
    const s: EnginesState = { claude: 'no-auth', codex: 'no-auth' };
    expect(canGenerate(s)).toBe(false);
    const why = blockedReason(s)!;
    expect(why).toContain('登录');
    expect(why).not.toContain('安装');
    expect(why).toContain('生成');
  });

  it('全缺 → 不可生成，解释指装 CLI（生成禁用 + 编辑不受影响）', () => {
    const s: EnginesState = { claude: 'missing', codex: 'missing' };
    expect(canGenerate(s)).toBe(false);
    const r = blockedReason(s)!;
    expect(r).toContain('claude');
    expect(r).toContain('生成');
    expect(r).toContain('编辑');
  });
});
