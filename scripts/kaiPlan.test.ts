import { describe, expect, it } from 'bun:test';
import { kaiPlan } from '../lib/flow/kai';

describe('kaiPlan 开栏计划（经折装）', () => {
  it('短诗一开随文宽，不补空栏', () => {
    expect(kaiPlan(7)).toEqual({ sizes: [7], pad: [0] });
    expect(kaiPlan(12)).toEqual({ sizes: [12], pad: [0] });
  });
  it('超出一开折多开：开宽均匀，末开空栏界行补满', () => {
    expect(kaiPlan(23)).toEqual({ sizes: [12, 11], pad: [0, 1] });
    expect(kaiPlan(24)).toEqual({ sizes: [12, 12], pad: [0, 0] });
    expect(kaiPlan(25)).toEqual({ sizes: [9, 9, 7], pad: [0, 0, 2] });
    expect(kaiPlan(13)).toEqual({ sizes: [7, 6], pad: [0, 1] });
  });
  it('零句骨架一开', () => {
    expect(kaiPlan(0)).toEqual({ sizes: [0], pad: [0] });
  });
});
