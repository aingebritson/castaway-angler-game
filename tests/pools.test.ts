/**
 * The tide pools (decisions entry 145): who is out at a low (src/sim/pools.ts), and the close look
 * (src/toys/tide/pool.ts) under a person's thumb, which is late, a little off, and slides.
 */
import { describe, expect, it } from 'vitest';
import { type LowWater, whoIsOut } from '../src/sim/pools';
import { makeRng } from '../src/sim/rng';
import { ANIMALS, type Animal, POOL_IDS, type PoolId, animal, likeliest } from '../src/toys/tide/animals';
import { PoolLook, WIDE } from '../src/toys/tide/pool';

const HALF_DAY = 12.42 * 3600e3;
const at = (i: number) => Date.parse('2027-01-01T00:00:00Z') + i * HALF_DAY;
const low = (i: number, night = false, outer = false): LowWater<PoolId> => ({ at: at(i), night, pools: outer ? POOL_IDS : POOL_IDS.slice(0, 3) });
/** How many of `n` lows an animal is out at. */
const share = (id: string, n: number, night: boolean, outer: boolean, drawn: Record<string, number> = {}): number => {
  let k = 0;
  for (let i = 0; i < n; i++) if (whoIsOut(ANIMALS, low(i, night, outer), drawn, 7).some((o) => o.id === id)) k++;
  return k / n;
};

describe('who is out at a low', () => {
  it('is three or four animals, no two alike, with somebody in every bare pool', () => {
    for (let i = 0; i < 600; i++) {
      const lw = low(i, i % 2 === 0, i % 3 === 0), out = whoIsOut(ANIMALS, lw, {}, i % 11);
      expect([3, 4]).toContain(out.length);
      expect(new Set(out.map((o) => o.id)).size).toBe(out.length);
      for (const pool of lw.pools) {
        const n = out.filter((o) => o.pool === pool).length;
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(2);
      }
      for (const o of out) expect(lw.pools).toContain(o.pool);
    }
  });

  it('is the same however often you ask, and does not change when you draw one', () => {
    for (let i = 0; i < 100; i++) {
      const out = whoIsOut(ANIMALS, low(i), {}, 3);
      expect(whoIsOut(ANIMALS, low(i), {}, 3)).toEqual(out);
      expect(whoIsOut(ANIMALS, low(i), Object.fromEntries(out.map((o) => [o.id, at(i)])), 3)).toEqual(out);
    }
  });

  it('differs from one low to the next, and from one player to another', () => {
    const lows = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(whoIsOut(ANIMALS, low(i), {}, 3))));
    const players = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(whoIsOut(ANIMALS, low(5), {}, i))));
    expect(lows.size).toBeGreaterThan(35);
    expect(players.size).toBeGreaterThan(35);
  });

  it('makes hour, tide and pool matter, and never makes one impossible', () => {
    for (const a of ANIMALS) for (const night of [false, true]) for (const outer of [false, true]) expect(share(a.id, 2000, night, outer), `${a.id} ${night} ${outer}`).toBeGreaterThan(0.005);
    for (const a of ANIMALS) {
      if (a.day > a.night) expect(share(a.id, 1200, false, true), a.id).toBeGreaterThan(2 * share(a.id, 1200, true, true));
      if (a.night > a.day) expect(share(a.id, 1200, true, true), a.id).toBeGreaterThan(2 * share(a.id, 1200, false, true));
      if (a.home === 'outer' && a.day === a.night) expect(share(a.id, 1200, false, true), a.id).toBeGreaterThan(2 * share(a.id, 1200, false, false));
    }
  });

  it('brings up one you have not drawn about twice as often', () => {
    // Everybody else drawn, against everybody drawn.
    const all = Object.fromEntries(ANIMALS.map((a) => [a.id, 0]));
    let sum = 0;
    for (const a of ANIMALS) {
      const { [a.id]: _, ...others } = all;
      sum += share(a.id, 1500, a.night > a.day, a.home === 'outer', others) / share(a.id, 1500, a.night > a.day, a.home === 'outer', all);
    }
    expect(sum / ANIMALS.length).toBeGreaterThan(1.35);
    expect(sum / ANIMALS.length).toBeLessThan(2.1);
  });
});

describe('the twelve', () => {
  it('has three for each pool, each with a true line, a source and a hint', () => {
    expect(ANIMALS.length).toBe(12);
    for (const pool of POOL_IDS) expect(ANIMALS.filter((a) => a.home === pool).length).toBe(3);
    for (const a of ANIMALS) {
      expect(a.line, a.id).toMatch(/^[A-Z].*\.$/);
      expect(a.line.length, a.id).toBeLessThan(120);
      expect(a.from.some((f) => /^https:\/\//.test(f)), a.id).toBe(true);
      expect(likeliest(a)).toMatch(/pool/);
    }
    // One or two are meant to be hard to see. No more.
    expect(ANIMALS.filter((a) => a.hidden).length).toBe(1);
  });
});

// ---------- the close look ----------

const W = 375, H = 812, DT = 1 / 30;
const run = (l: PoolLook, s: number, each?: () => void) => { for (let t = 0; t < s; t += DT) { each?.(); l.update(DT, W, H); } };
const spot = (l: PoolLook, r = l.residents[0]) => { const p = l.place(r); return { x: (p.x - l.left) * W, y: p.y * H }; };
/** Brings an animal to the middle of the screen, and waits. */
const watch = (l: PoolLook, wait = 12, r = l.residents[0]) => { l.left = Math.min(WIDE - 1, Math.max(0, r.at.x - 0.5)); run(l, wait); };
/** One finger: down, the moves on the way, up, over this long. */
function tap(l: PoolLook, x: number, y: number, slide = 0, seconds = 0.12, angle = 0) {
  l.down(1, x, y);
  let t = 0;
  run(l, seconds, () => { t += DT; const k = Math.min(1, t / seconds); l.move(1, x + Math.cos(angle) * slide * k, y + Math.sin(angle) * slide * k); });
  return l.up(1, x + Math.cos(angle) * slide, y + Math.sin(angle) * slide)?.a.id ?? null;
}
const look = (a: Animal[], seed = 5) => new PoolLook('coral', 0, a, seed);

describe('looking into a pool', () => {
  it('has everything in hiding once your shadow falls on it, and brings it all out while you hold still, bold first', () => {
    const l = look([animal('triggerfish'), animal('moray')]);
    run(l, 0.6);
    for (const r of l.residents) expect(r.out).toBe(0);
    const came: string[] = [];
    run(l, 14, () => { for (const r of l.residents) if (r.out > 0.9 && !came.includes(r.a.id)) came.push(r.a.id); });
    expect(came).toEqual(['triggerfish', 'moray']);
  });

  it('brings every one of the twelve out within a few seconds, wherever you are looking', () => {
    for (const a of ANIMALS) for (let seed = 0; seed < 12; seed++) {
      const l = look([a], seed);
      run(l, 9);
      expect(l.residents[0].out, a.id).toBeGreaterThan(0.95);
    }
  });

  it('draws one in sight for any tap a person makes at it', () => {
    const rng = makeRng(4);
    for (const a of ANIMALS) for (let i = 0; i < 60; i++) {
      const l = look([a], i);
      watch(l);
      const p = spot(l), half = (a.size * W) / 2;
      // Up to a thumb's width off its body, held for up to a second, sliding up to 28 pixels any way.
      const turn = rng.next() * 6.28, off = rng.next() * 0.95;
      const x = p.x + Math.cos(turn) * (half + 28) * off, y = p.y + Math.sin(turn) * (half * a.tall + 28) * off;
      const left = l.left;
      expect(tap(l, x, y, rng.next() * 28, 0.05 + rng.next() * 0.95, rng.next() * 6.28), `${a.id} ${i}`).toBe(a.id);
      expect(l.left).toBe(left);
      run(l, 0.5);
      expect(l.residents[0].out, a.id).toBeGreaterThan(0.95);
    }
  });

  it('draws one that is only looking out, and one that has just gone', () => {
    for (const a of ANIMALS.filter((q) => q.shy)) {
      const l = look([a]);
      l.left = Math.min(WIDE - 1, Math.max(0, l.residents[0].at.x - 0.5));
      for (let t = 0; t < 12 && l.residents[0].out < 0.2; t += DT) l.update(DT, W, H);
      let p = spot(l);
      expect(tap(l, p.x, p.y), `${a.id} looking out`).toBe(a.id);
      run(l, 12);
      p = spot(l);
      // It bolts, and the thumb that was on its way comes down a third of a second after it is out of sight.
      l.residents[0].quiet = 0;
      for (let t = 0; t < 2 && l.inSight(l.residents[0]); t += DT) { l.residents[0].quiet = 0; l.update(DT, W, H); }
      run(l, 0.3);
      expect(l.inSight(l.residents[0]), a.id).toBe(false);
      expect(tap(l, p.x, p.y), `${a.id} just gone`).toBe(a.id);
    }
  });

  it('finds one with only its head in view', () => {
    const l = look([animal('epaulette')]);
    run(l, 12);
    const r = l.residents[0], x = l.place(r).x;
    l.left = Math.min(WIDE - 1, Math.max(0, x > 1 ? x - 1 - 0.1 : x + 0.1));
    expect(l.onScreen(r)).toBe(true);
    expect(l.says(() => false, false)).not.toMatch(/Nobody/);
  });

  it('sends the shy ones in when you move along the pool, leaves the bold ones, and gives the shy ones back', () => {
    const l = look([animal('moray'), animal('lollyfish'), animal('triggerfish')]);
    run(l, 12);
    const by = (id: string) => l.residents.find((r) => r.a.id === id)!;
    l.left = 0.5;
    // Down on bare water, then across and back for a second.
    l.down(1, 180, 790);
    let t = 0;
    run(l, 1, () => { t += DT; l.move(1, 180 + 110 * Math.sin(t * 6), 790); });
    expect(l.up(1, 180, 790)).toBeNull();
    expect(by('moray').out).toBeLessThan(0.3);
    expect(by('lollyfish').out).toBe(1);
    expect(by('triggerfish').out).toBeGreaterThan(0.9);
    expect(l.says(() => false, false)).toBe('Hold still.');
    run(l, 9);
    expect(by('moray').out).toBeGreaterThan(0.95);
  });

  it('goes where the thumb drags it, from end to end, and never past', () => {
    const l = look([]);
    run(l, 1);
    for (const [dx, end] of [[-2000, WIDE - 1], [4000, 0]] as const) {
      l.down(1, 180, 700);
      for (let i = 1; i <= 20; i++) l.move(1, 180 + (dx * i) / 20, 700);
      l.up(1, 180 + dx, 700);
      expect(l.left).toBe(end);
    }
    // A second finger does nothing.
    l.down(1, 100, 700);
    l.down(2, 200, 700);
    l.move(2, 20, 700);
    expect(l.left).toBe(0);
    expect(l.up(2, 20, 700)).toBeNull();
  });

  it('puts every animal where the thumb can get at it: clear of the words, the buttons and each other', () => {
    for (let seed = 0; seed < 300; seed++) {
      const rng = makeRng(seed), two = [...ANIMALS].sort(() => rng.next() - 0.5).slice(0, 2);
      const l = look(two, seed);
      run(l, 12);
      const [a, b] = l.residents.map((r) => l.place(r));
      for (const p of [a, b]) {
        expect(p.y).toBeGreaterThan(0.25);
        expect(p.y).toBeLessThan(0.77);
        expect(p.x).toBeGreaterThan(0.2);
        expect(p.x).toBeLessThan(WIDE - 0.2);
      }
      expect(Math.hypot((a.x - b.x) * W, (a.y - b.y) * H), two.map((q) => q.id).join()).toBeGreaterThan(90);
    }
  });

  it('says one plain thing at a time', () => {
    const l = look([animal('octopus')]);
    run(l, 0.5);
    expect(l.says(() => false, true)).toBe('Your shadow sent them all into hiding. Hold still.');
    watch(l);
    expect(l.says(() => false, true)).toBe('Tap it to draw it.');
    expect(l.says(() => true, false)).toBe('That is everyone in this pool.');
    const hard = look([animal('stonefish')]);
    watch(hard);
    expect(hard.says(() => false, false)).toBe('One of these rocks is not a rock.');
  });
});
