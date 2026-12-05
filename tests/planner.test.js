import { describe, it, expect } from 'vitest';
import vm from 'node:vm';
import { loadApp, plannerSource } from './helpers.js';

/** Runs planner.js the way a browser does (a plain script setting window.Planner) in an isolated context. */
function loadPlanner() {
  const sandbox = { URLSearchParams };
  sandbox.window = sandbox;
  vm.runInNewContext(plannerSource, sandbox);
  return sandbox.Planner;
}

const P = loadPlanner();

describe('planner.js: months', () => {
  it('converts months to indexes and back', () => {
    expect(P.monthFromIndex(P.monthIndex('2026-12'))).toBe('2026-12');
    expect(P.monthIndex('2027-01') - P.monthIndex('2026-12')).toBe(1);
  });

  it('counts months between two months, negative when going back', () => {
    expect(P.monthsBetween('2026-11', '2027-01')).toBe(2);
    expect(P.monthsBetween('2027-01', '2026-11')).toBe(-2);
    expect(P.monthsBetween('2026-05', '2026-05')).toBe(0);
  });

  it('adds months across years', () => {
    expect(P.addMonths('2026-11', 3)).toBe('2027-02');
    expect(P.addMonths('2027-01', -1)).toBe('2026-12');
  });

  it('validates months and rejects bad input', () => {
    expect(P.isMonth('2026-09')).toBe(true);
    for (const bad of ['2026-13', '2026-00', '2026-1', '26-01', '', null, 202601]) {
      expect(P.isMonth(bad)).toBe(false);
    }
    expect(() => P.monthIndex('2026-13')).toThrow();
    expect(() => P.monthFromIndex(-1)).toThrow();
    expect(() => P.monthFromIndex(1.5)).toThrow();
  });

  it('gives the local month of a date', () => {
    expect(P.monthOf(new Date(2026, 0, 31))).toBe('2026-01');
    expect(P.monthOf(new Date(2026, 11, 1))).toBe('2026-12');
  });
});

describe('planner.js: seeded random numbers', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = P.createRng(42);
    const b = P.createRng(42);
    const seqA = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(seqA);
    expect(Array.from({ length: 5 }, P.createRng(43))).not.toEqual(seqA);
  });

  it('stays in [0, 1) and is roughly uniform', () => {
    const rng = P.createRng(7);
    const n = 20000;
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = rng();
      min = Math.min(min, x);
      max = Math.max(max, x);
      sum += x;
    }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThan(1);
    expect(sum / n).toBeGreaterThan(0.48);
    expect(sum / n).toBeLessThan(0.52);
  });

  it('accepts a zero or missing seed', () => {
    expect(typeof P.createRng(0)()).toBe('number');
    expect(typeof P.createRng()()).toBe('number');
  });
});

describe('planner.js: feature flags', () => {
  const defaults = { plannerProbability: false, plannerGoals: false };

  it('keeps the defaults without ?beta=', () => {
    expect(P.resolveFeatures(defaults, '')).toEqual(defaults);
    expect(P.resolveFeatures(defaults, '?other=1')).toEqual(defaults);
    expect(P.resolveFeatures(defaults, undefined)).toEqual(defaults);
  });

  it('turns on only the known flags listed in ?beta=', () => {
    expect(P.resolveFeatures(defaults, '?beta=plannerGoals,unknown,__proto__,constructor'))
      .toEqual({ plannerProbability: false, plannerGoals: true });
    expect(P.resolveFeatures(defaults, '?beta=%20plannerProbability%20')).toEqual({ plannerProbability: true, plannerGoals: false });
  });

  it('never changes the defaults object', () => {
    P.resolveFeatures(defaults, '?beta=plannerGoals');
    expect(defaults.plannerGoals).toBe(false);
  });

  it('tells whether any of the given flags is on', () => {
    expect(P.anyEnabled({ a: false, b: true }, ['a', 'b'])).toBe(true);
    expect(P.anyEnabled({ a: false, b: false }, ['a', 'b'])).toBe(false);
    expect(P.anyEnabled({ a: 'yes' }, ['a'])).toBe(false);
  });

  it('exposes a frozen API', () => {
    expect(Object.isFrozen(P)).toBe(true);
  });
});

describe('Planner (beta) area in the page', () => {
  it('stays hidden when every flag is off (default)', async () => {
    const app = await loadApp();
    await app.login();
    expect(app.window.Planner).toBeDefined();
    expect(app.document.getElementById('plannerTab').hidden).toBe(true);
    expect(Object.values(app.state('FEATURES')).every((v) => v === false)).toBe(true);
  });

  it('shows the tab with a ?beta= flag and opens an empty panel', async () => {
    const app = await loadApp({ search: '?beta=plannerProbability' });
    await app.login();
    const tab = app.document.getElementById('plannerTab');
    expect(tab.hidden).toBe(false);
    tab.click();
    expect(app.document.getElementById('planner').classList.contains('active')).toBe(true);
    expect(app.document.getElementById('plannerEmpty').hidden).toBe(false);
  });

  it('ignores unknown ?beta= flags', async () => {
    const app = await loadApp({ search: '?beta=somethingElse' });
    expect(app.document.getElementById('plannerTab').hidden).toBe(true);
  });

  it('keeps the app working and the planner hidden if planner.js fails to load', async () => {
    const app = await loadApp({ planner: false, search: '?beta=plannerProbability' });
    await app.login();
    expect(app.window.Planner).toBeUndefined();
    expect(app.document.getElementById('plannerTab').hidden).toBe(true);
    expect(app.document.getElementById('mainApp').style.display).not.toBe('none');
  });
});
