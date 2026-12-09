// scripts/detect.test.ts — CLI 探测（lib/engine/detect.ts）行为验收
// 背景 bug：dev server 进程 PATH 常不含 ~/.local/bin、nvm bin → 裸 which 落空误报「未检测」；
// 探测缓存只存不失效 → 「重新检测」按钮重读缓存也是假的。
import { describe, it, expect } from 'bun:test';
import { augmentPath, detectCli, clearDetectCache } from '../lib/engine/detect.ts';

describe('探测路径增强 augmentPath', () => {
  it('原 PATH 在前，已知安装目录兜底在后', () => {
    const dirs = augmentPath('/usr/bin:/bin', '/home/u', ['v24.13.0']).split(':');
    expect(dirs[0]).toBe('/usr/bin');
    expect(dirs[1]).toBe('/bin');
    for (const d of [
      '/home/u/.local/bin', // claude 常见用户安装位
      '/home/u/.bun/bin', // bun 全局
      '/home/u/.local/share/pnpm', // pnpm 全局
      '/home/u/.nvm/versions/node/v24.13.0/bin', // nvm 节点 bin
      '/usr/local/bin',
      '/opt/homebrew/bin', // macOS
    ]) {
      expect(dirs).toContain(d);
    }
  });
  it('nvm 多版本按语义新者优先（v24 先于 v9），且都在原 PATH 之后', () => {
    const dirs = augmentPath('/usr/bin', '/home/u', ['v9.5.0', 'v24.13.0', 'v20.11.1']).split(':');
    const i24 = dirs.indexOf('/home/u/.nvm/versions/node/v24.13.0/bin');
    const i20 = dirs.indexOf('/home/u/.nvm/versions/node/v20.11.1/bin');
    const i9 = dirs.indexOf('/home/u/.nvm/versions/node/v9.5.0/bin');
    expect(i24).toBeGreaterThan(0);
    expect(i24).toBeLessThan(i20);
    expect(i20).toBeLessThan(i9);
    expect(i9).toBeGreaterThan(dirs.indexOf('/usr/bin'));
  });
});

describe('探测缓存与重探', () => {
  it('detectCli 缓存命中返回同一结果对象', async () => {
    const a = await detectCli('claude');
    const b = await detectCli('claude');
    expect(b).toBe(a);
  });
  it('clearDetectCache 后真重探（新结果对象）', async () => {
    const a = await detectCli('claude');
    clearDetectCache();
    const b = await detectCli('claude');
    expect(b).not.toBe(a);
  });
});

describe('/api/health 探测缓存开关', () => {
  it('不带参数：不重探（维持缓存）', async () => {
    const a = await detectCli('claude');
    const { GET } = await import('../app/api/health/route.ts');
    const res = await GET(new Request('http://localhost/api/health'));
    expect(res.status).toBe(200);
    expect(await detectCli('claude')).toBe(a);
  });
  it('?fresh=1：服务端清缓存真重探（「重新检测」按钮的承诺）', async () => {
    const a = await detectCli('claude');
    const { GET } = await import('../app/api/health/route.ts');
    const res = await GET(new Request('http://localhost/api/health?fresh=1'));
    expect(res.status).toBe(200);
    expect(await detectCli('claude')).not.toBe(a);
  });
});
