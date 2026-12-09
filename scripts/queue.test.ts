// scripts/queue.test.ts
// 引擎并发队列：三路上限、FIFO 补位、超时只算开跑后、busy 真值（红→绿）
import { describe, expect, it } from 'bun:test';
import { enqueue, engineBusy } from '../lib/engine/queue.ts';

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

// 可观察的 run：记启动序、计并行峰值、按闸门放行；闸门关着就不结束
function makeRun(order: number[], i: number, gate: { promise: Promise<void> }, counter: { running: number; max: number }) {
  return () => {
    order.push(i);
    counter.running++;
    counter.max = Math.max(counter.max, counter.running);
    return gate.promise.then(() => { counter.running--; });
  };
}

describe('引擎并发队列（三路上限）', () => {
  it('前三路同跑，第四路排队；空位一出立补', async () => {
    const gates = [deferred(), deferred(), deferred(), deferred()];
    const order: number[] = [];
    const counter = { running: 0, max: 0 };
    const ps = gates.map((g, i) => enqueue(makeRun(order, i, g, counter), 30_000));
    await tick();
    expect(order).toEqual([0, 1, 2]); // 第 4 路还在排
    expect(counter.max).toBe(3);
    gates[0].resolve();
    await tick();
    expect(order).toEqual([0, 1, 2, 3]); // 空位一出，第 4 路上
    gates[1].resolve(); gates[2].resolve(); gates[3].resolve();
    await Promise.all(ps);
    expect(counter.max).toBe(3); // 全程不超过三路
  });

  it('排队 FIFO：先来的先补位', async () => {
    const gates = [deferred(), deferred(), deferred(), deferred(), deferred()];
    const order: number[] = [];
    const counter = { running: 0, max: 0 };
    const ps = gates.map((g, i) => enqueue(makeRun(order, i, g, counter), 30_000));
    await tick();
    expect(order).toEqual([0, 1, 2]);
    gates[0].resolve(); await tick();
    expect(order).toEqual([0, 1, 2, 3]); // 3 号先来先上
    gates[1].resolve(); await tick();
    expect(order).toEqual([0, 1, 2, 3, 4]);
    gates[2].resolve(); gates[3].resolve(); gates[4].resolve();
    await Promise.all(ps);
  });

  it('超时只从开跑起算：排队久等不算进自己的时限', async () => {
    // 占满三路 80ms，第 4 路时限 30ms——若从入队起算它必死，从开跑起算它该活
    const hold = [deferred(), deferred(), deferred()];
    const counter = { running: 0, max: 0 };
    const order: number[] = [];
    const blockers = hold.map((g, i) => enqueue(makeRun(order, i, g, counter), 30_000));
    const victim = enqueue(
      (signal) => {
        if (signal.aborted) return Promise.reject(new Error('入队即超时（超时算错了起点）'));
        return new Promise<void>((resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('跑中超时')), { once: true });
          setTimeout(resolve, 5);
        });
      },
      30,
    );
    setTimeout(() => hold.forEach((g) => g.resolve()), 80);
    await expect(victim).resolves.toBeUndefined();
    await Promise.all(blockers);
  });

  it('超时拒信带「引擎超时」且绝不含「退出码」（重试契约）', async () => {
    const never = deferred();
    const p = enqueue(() => never.promise, 40);
    const msg = await p.then(() => '', (e: Error) => e.message);
    expect(msg).toContain('引擎超时');
    expect(msg).not.toContain('退出码'); // 含了就会被 useSession 自动重跑，白等双倍
    never.resolve(); // 收尾，别把死任务留给下一例
  });

  it('一路抛错不堵队：槽位照常放给后来者', async () => {
    const bad = enqueue(() => Promise.reject(new Error('boom')), 30_000);
    const gate = deferred();
    const order: number[] = [];
    const counter = { running: 0, max: 0 };
    const good = enqueue(makeRun(order, 0, gate, counter), 30_000);
    await expect(bad).rejects.toThrow('boom');
    gate.resolve();
    await expect(good).resolves.toBeUndefined();
  });

  it('engineBusy：在跑或在排都算忙，全清才算闲', async () => {
    expect(engineBusy()).toBe(false);
    const gates = [deferred(), deferred(), deferred(), deferred()];
    const order: number[] = [];
    const counter = { running: 0, max: 0 };
    const ps = gates.map((g, i) => enqueue(makeRun(order, i, g, counter), 30_000));
    expect(engineBusy()).toBe(true); // 入队即忙（哪怕还在排）
    gates.forEach((g) => g.resolve());
    await Promise.all(ps);
    expect(engineBusy()).toBe(false);
  });
});
