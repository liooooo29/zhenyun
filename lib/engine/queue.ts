// lib/engine/queue.ts
// 引擎并发队列：最多 MAX_CONCURRENT 路并行 + FIFO 排队 + 超时中断 + 取消（AbortController）
// 并发数唯一决策点：「三种都试」三稿同发正好铺满三路，判词/改写穿插不再堵整队
const MAX_CONCURRENT = 3;

// 槽位上的活＝闭包擦除泛型（resolve/reject 各自随闭包走，无需类型强转）
type Start = () => Promise<void>;
const waiting: Start[] = [];
let running = 0;

export function enqueue<T>(run: (signal: AbortSignal) => Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    waiting.push(() => execute(run, timeoutMs, resolve, reject));
    pump();
  });
}

function pump(): void {
  while (running < MAX_CONCURRENT && waiting.length > 0) {
    const start = waiting.shift()!;
    running++;
    void start();
  }
}

async function execute<T>(
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number, // 从开跑起算（排队久等不算进时限）
  resolve: (v: T) => void,
  reject: (e: unknown) => void,
): Promise<void> {
  const ctrl = new AbortController();
  let timer!: ReturnType<typeof setTimeout>;
  // 超时双保险：既 abort 信号（child 进程照杀），又直接拒结算
  // ——run 若不理会 abort，调用方的 promise 也能按时脱身，不会吊死
  const timeout = new Promise<never>((_, rejectTimeout) => {
    timer = setTimeout(() => {
      ctrl.abort('timeout');
      rejectTimeout(new Error(`引擎超时（${(timeoutMs / 1000).toFixed(0)}s）`));
    }, timeoutMs);
  });
  let out: T;
  try {
    out = await Promise.race([run(ctrl.signal), timeout]);
  } catch (e) {
    clearTimeout(timer);
    release();
    reject(e);
    return;
  }
  clearTimeout(timer);
  release();
  resolve(out); // 先放槽再结算：await 调用方醒来时槽位已让出，busy 不假报
}

function release(): void {
  running--;
  pump();
}

export function engineBusy(): boolean {
  return running > 0 || waiting.length > 0;
}
