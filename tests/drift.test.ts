/** The dry-fly drift (src/sim/drift.ts, decisions entry 136): the fly prototype's pure model. */
import { describe, expect, it } from 'vitest';
import {
  type Drift, type FlyTuning, MENDERS, bestFly, decideRise, hatchOn, hookedTrout, inWindow, isDragging, landFly, landingSpooks,
  laneAt, laneSpeed, lineSpeed, mend, riseOdds, simulateSession, stationOf, stepDrift, type StrikeRule, strikeAt,
} from '../src/sim/drift';
import { makeRng } from '../src/sim/rng';
import { content } from './helpers';

const f = content.balance.fly as FlyTuning;
const dt = 1 / 30;
const station = (id: string) => stationOf(f.trout.find((t) => t.id === id)!);
const fly = (id: string) => f.flies.find((x) => x.id === id)!;
/** The lane each trout holds in, so the tests read the same if the stations move. */
const troutIn = (lane: string) => f.trout.map(stationOf).find((s) => laneAt(f, s.x) === lane)!;

/** Drift a fly landed here until it reaches the trout's window (null if it never does); `mends` at these seconds. */
function driftTo(at: { x: number; y: number }, trout: { x: number; y: number }, mends: (d: Drift) => boolean = () => false): Drift | null {
  const d = landFly(f, at);
  while (d.t < 20 && d.fly.y > trout.y - 1) {
    if (mends(d)) mend(d, f);
    stepDrift(d, f, dt);
    if (inWindow(f, trout, d.fly)) return d;
  }
  return null;
}

/** Share of outcomes over many trout deciding on the same fly. */
function verdicts(flyId: string, hatch: boolean, dragging: boolean, n = 4000) {
  const rng = makeRng(11);
  const out = { take: 0, refuse: 0, ignore: 0 };
  for (let i = 0; i < n; i++) out[decideRise(f, fly(flyId), hatch, dragging, rng)]++;
  return { take: out.take / n, refuse: out.refuse / n, ignore: out.ignore / n };
}

describe('the pool', () => {
  it('has a fly block, a borrowed trout that exists, and a trout in each lane', () => {
    expect(f).toBeTruthy();
    expect(content.species[f.speciesId]).toBeTruthy();
    for (const lane of ['near', 'tongue', 'far']) expect(troutIn(lane), lane).toBeTruthy();
  });

  it('runs fast in the tongue and slow either side, blending over the seams', () => {
    const near = laneSpeed(f, f.lanes.tongueFromM - f.lanes.seamM);
    const mid = laneSpeed(f, (f.lanes.tongueFromM + f.lanes.tongueToM) / 2);
    const far = laneSpeed(f, f.lanes.tongueToM + f.lanes.seamM);
    expect(near).toBeCloseTo(f.lanes.nearMps, 5);
    expect(mid).toBeCloseTo(f.lanes.tongueMps, 5);
    expect(far).toBeCloseTo(f.lanes.farMps, 5);
    const seam = laneSpeed(f, f.lanes.tongueFromM);
    expect(seam).toBeGreaterThan(near);
    expect(seam).toBeLessThan(mid);
  });
});

describe('the drift', () => {
  it('never drags while the line lies in the same water as the fly', () => {
    const r = { x: f.pool.rodXM, y: f.pool.rodYM };
    const d = landFly(f, { x: r.x, y: r.y + 12 });
    for (let i = 0; i < 30 * 15 && d.fly.y > r.y + 1; i++) stepDrift(d, f, dt);
    expect(d.dragged).toBe(false);
    expect(d.fly.x).toBeCloseTo(r.x, 5);
  });

  it('drags once the line across the tongue has taken up its slack, and the fly leaves its lane', () => {
    const t = troutIn('far');
    const at = { x: t.x, y: t.y + 4 };
    expect(lineSpeed(f, at)).toBeGreaterThan(laneSpeed(f, at.x));
    const d = landFly(f, at);
    const startX = d.fly.x;
    let dragAt = -1;
    for (let i = 0; i < 30 * 8; i++) {
      stepDrift(d, f, dt);
      if (dragAt < 0 && isDragging(d)) dragAt = d.t;
    }
    expect(dragAt).toBeGreaterThan(0);
    expect(dragAt).toBeLessThan(f.cast.slackM / (f.drag.build * 0.05));
    expect(Math.abs(d.slip.x) + Math.abs(d.slip.y)).toBeGreaterThan(0);
    // pulled toward the rod's side of the pool
    expect(d.fly.x).toBeLessThan(startX - 0.3);
  });

  it('stops dragging when mended, and a mend too big or too soon nudges the fly', () => {
    const t = troutIn('far');
    const d = landFly(f, { x: t.x, y: t.y + 4 });
    while (!isDragging(d) && d.t < 10) stepDrift(d, f, dt);
    for (let i = 0; i < 30; i++) stepDrift(d, f, dt);
    expect(d.drag).toBeGreaterThan(0.3);
    const x = d.fly.x;
    const r = mend(d, f);
    expect(r.nudged).toBe(false);
    expect(isDragging(d)).toBe(false);
    expect(d.fly.x).toBe(x);
    // straight away again: too soon, and too big, since the line is already slack
    const again = mend(d, f);
    expect(again.nudged).toBe(true);
    expect(isDragging(d)).toBe(true);
    expect(d.fly.x).not.toBe(x);

    // a mend the moment the fly lands has nothing to lift
    const fresh = landFly(f, { x: t.x, y: t.y + 4 });
    expect(mend(fresh, f).excess).toBeGreaterThan(f.mend.toleranceM);
  });
});

describe('the rise', () => {
  it('a clean drift of the matching fly raises a feeding trout most of the time', () => {
    const t = troutIn('near');
    const d = driftTo({ x: t.x, y: t.y + f.window.lengthM + 0.8 }, t);
    expect(d).not.toBeNull();
    expect(isDragging(d!)).toBe(false);
    const v = verdicts(bestFly(f, true).id, true, isDragging(d!));
    expect(v.take).toBeGreaterThan(0.6);
  });

  it('a dragging drift rarely does', () => {
    const t = troutIn('far');
    // Landed well above the window and left alone, the belly has taken the slack by the time it gets there.
    const d = driftTo({ x: t.x + 0.3, y: t.y + f.window.lengthM + 1.6 }, t);
    expect(d).not.toBeNull();
    expect(isDragging(d!)).toBe(true);
    const v = verdicts(bestFly(f, true).id, true, true);
    expect(v.take).toBeLessThan(0.15);
    expect(v.refuse).toBeGreaterThan(v.take);
  });

  it('the same drift, mended in time, arrives clean', () => {
    const t = troutIn('far');
    const d = driftTo({ x: t.x + 0.3, y: t.y + f.window.lengthM + 1.6 }, t, (x) => x.slack < 0.3 && x.t - x.lastMend > f.mend.restS);
    expect(d).not.toBeNull();
    expect(isDragging(d!)).toBe(false);
  });

  it('the wrong fly during a hatch mostly gets refusals', () => {
    const wrong = f.flies.reduce((a, b) => (b.hatch < a.hatch ? b : a));
    const v = verdicts(wrong.id, true, false);
    expect(v.refuse).toBeGreaterThan(0.5);
    expect(v.take).toBeLessThan(0.2);
  });

  it('outside a hatch trout rise less, and best to the fly that matches the quiet', () => {
    const quiet = bestFly(f, false);
    const dun = bestFly(f, true);
    expect(quiet.id).not.toBe(dun.id);
    expect(riseOdds(f, quiet, false, false).take).toBeGreaterThan(riseOdds(f, dun, false, false).take);
    expect(riseOdds(f, quiet, false, false).take).toBeLessThan(riseOdds(f, dun, true, false).take);
  });

  it('only a fly in the window counts: just upstream of the nose, in its lane', () => {
    const t = station(f.trout[0].id);
    expect(inWindow(f, t, { x: t.x, y: t.y + f.window.lengthM / 2 })).toBe(true);
    expect(inWindow(f, t, { x: t.x + f.window.halfWidthM * 1.5, y: t.y + 0.5 })).toBe(false);
    expect(inWindow(f, t, { x: t.x, y: t.y - 0.2 })).toBe(false);
    expect(inWindow(f, t, { x: t.x, y: t.y + f.window.lengthM * 2 })).toBe(false);
  });
});

describe('spooking', () => {
  it('a fly landing on a trout spooks it', () => {
    const t = troutIn('near');
    expect(landingSpooks(f, t, { x: t.x, y: t.y - 0.1 })).toBe('fly');
    expect(landingSpooks(f, t, { x: t.x + 0.1, y: t.y + 0.2 })).toBe('fly');
  });

  it('so does the fly line landing across it, but not the leader', () => {
    const t = troutIn('near');
    // Far over the top of it: the fly line lies on the trout.
    expect(landingSpooks(f, t, { x: t.x, y: t.y + f.cast.leaderM + 3 })).toBe('line');
    // A little above its window: only the leader reaches it.
    expect(landingSpooks(f, t, { x: t.x, y: t.y + f.window.lengthM + 0.5 })).toBeNull();
  });
});

describe('the strike', () => {
  it('hooks from the moment a trout starts up, before or after it reaches the fly, until it lets go', () => {
    expect(f.strike.pauseS).toBe(0);
    expect(strikeAt(f, 0, null)).toBe('hooked');
    expect(strikeAt(f, 0.3, null)).toBe('hooked');
    expect(strikeAt(f, 1, 0.2)).toBe('hooked');
    expect(strikeAt(f, f.strike.lateS + 0.5, f.strike.lateS)).toBe('hooked');
    expect(strikeAt(f, f.strike.lateS + 1, f.strike.lateS + 0.1)).toBe('late');
    // a pause set on the panel makes a tap before it too quick
    expect(strikeAt({ ...f, strike: { ...f.strike, pauseS: 0.4 } }, 0.2, null)).toBe('early');
  });

  it('a person tapping as a trout starts up hooks at least 80% of takes', () => {
    for (const hatch of [true, false]) {
      const c = simulateSession(f, 'sometimes', { casts: 3000, hatch, rng: makeRng(17) });
      expect(c.rises, `hatch ${hatch}`).toBeGreaterThan(300);
      expect(c.hooks / c.rises, `hatch ${hatch}`).toBeGreaterThanOrEqual(0.8);
      expect(c.hooks + c.early + c.late).toBe(c.rises);
    }
  });

  it("round one's rule, a window from half a second after the take, missed nearly every such tap", () => {
    const roundOne: StrikeRule = (_up, held) => (held === null || held < 0.5 ? 'early' : held <= 1.4 ? 'hooked' : 'late');
    const c = simulateSession(f, 'sometimes', { casts: 3000, hatch: true, rng: makeRng(17), strike: roundOne });
    expect(c.hooks / c.rises).toBeLessThan(0.05);
    expect(c.early / c.rises).toBeGreaterThan(0.95);
  });

  it('a hooked trout fights at its pull over the light rig', () => {
    const t = hookedTrout(content.species[f.speciesId], f, content.balance, makeRng(3));
    expect(t.lengthCm).toBeGreaterThan(0);
    expect(t.ratio).toBeGreaterThan(0);
    const stronger = hookedTrout(content.species[f.speciesId], { ...f, rig: { ...f.rig, power: f.rig.power * 2 } }, content.balance, makeRng(3));
    expect(stronger.ratio).toBeCloseTo(t.ratio / 2, 5);
  });
});

describe('the hatch', () => {
  it('starts on, goes off after its time, and comes back', () => {
    expect(hatchOn(f, 0)).toBe(true);
    expect(hatchOn(f, f.hatch.onS + 1)).toBe(false);
    expect(hatchOn(f, f.hatch.onS + f.hatch.offS + 1)).toBe(true);
  });
});

describe('three simulated anglers', () => {
  const per10 = (who: (typeof MENDERS)[number], hatch: boolean) => {
    const c = simulateSession(f, who, { casts: 1500, hatch, rng: makeRng(5) });
    return (10 * c.rises) / c.casts;
  };

  it('skill matters clearly, but one who never mends still sees a rise every few casts', () => {
    for (const hatch of [true, false]) {
      const [well, sometimes, never] = MENDERS.map((w) => per10(w, hatch));
      expect(well, `hatch ${hatch}`).toBeGreaterThan(sometimes);
      expect(sometimes, `hatch ${hatch}`).toBeGreaterThan(never);
      expect(well / never, `hatch ${hatch}`).toBeGreaterThan(1.4);
      // a rise every few casts: at least one in four with the hatch off, one in three with it on
      expect(never, `hatch ${hatch}`).toBeGreaterThan(hatch ? 3.3 : 2.5);
    }
  });

  it('a bot that mends well rarely spooks a trout and drifts clean', () => {
    const c = simulateSession(f, 'well', { casts: 1000, hatch: true, rng: makeRng(9) });
    expect(c.spooks / c.casts).toBeLessThan(0.05);
    expect(c.clean / c.drifts).toBeGreaterThan(0.9);
  });
});
