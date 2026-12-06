import { describe, expect, it } from 'vitest';
import { SUBREQUEST_BUDGET, reserve } from '../../functions/api/standings.js';

describe('reserve() budget boundary', () => {
  it('allows exactly limit reserves in default mode', () => {
    const stats = { subrequests: 0, limit: 3, budget: 5 };
    reserve(stats);
    reserve(stats);
    reserve(stats);
    expect(stats.subrequests).toBe(3);
  });

  it('throws subrequest-budget error on (limit + 1)th reserve without incrementing', () => {
    const stats = { subrequests: 0, limit: 3, budget: 5 };
    reserve(stats);
    reserve(stats);
    reserve(stats);

    let thrown;
    try {
      reserve(stats);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown.message).toBe('Too many subrequests');
    expect(thrown.code).toBe('subrequest-budget');
    expect(stats.subrequests).toBe(3);
  });

  it('respects SUBREQUEST_BUDGET cap of 50 and throws on 51st call', () => {
    const stats = { subrequests: 0, limit: SUBREQUEST_BUDGET, budget: SUBREQUEST_BUDGET };
    for (let i = 0; i < SUBREQUEST_BUDGET; i += 1) {
      reserve(stats);
    }
    expect(stats.subrequests).toBe(50);
    expect(() => reserve(stats)).toThrow('Too many subrequests');
  });

  it('uses budget instead of limit in tail mode and throws past budget', () => {
    const stats = { subrequests: 2, limit: 2, budget: 4 };
    expect(() => reserve(stats)).toThrow('Too many subrequests');

    reserve(stats, { tail: true });
    reserve(stats, { tail: true });
    expect(stats.subrequests).toBe(4);

    let thrown;
    try {
      reserve(stats, { tail: true });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown.code).toBe('subrequest-budget');
    expect(stats.subrequests).toBe(4);
  });
});
