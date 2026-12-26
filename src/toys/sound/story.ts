/** A whole catch, moment by moment, for the old sounds and the new alike. Pure: it only says what happens when. */
import { airOf, build, runSeconds } from '../../sound/catch';

export interface Moment {
  /** Seconds from the start. */
  at: number;
  /** What the page says is happening. */
  say?: string;
  play?: 'cast' | 'plop' | 'nibble' | 'bite' | 'hook' | 'run' | 'jump' | 'landing' | 'snap' | 'tune';
  /** The line from now on: reeling in 0 to 1, and how near it is to breaking. */
  line?: readonly [reel: number, tension: number];
}

export function story(kg: number, lands: boolean): { moments: Moment[]; seconds: number } {
  const { big } = build(kg);
  const moments: Moment[] = [
    { at: 0, say: 'Casting', play: 'cast' },
    { at: 1.05, say: 'The lure lands', play: 'plop' },
    { at: 2.7, say: 'A nibble', play: 'nibble' },
    { at: 3.4, play: 'nibble' },
    { at: 4.3, say: 'Bite!', play: 'bite' },
    { at: 4.85, say: 'Hooked', play: 'hook' },
  ];
  let t = 5.2;
  const reel = (seconds: number, from: number, to: number) => {
    moments.push({ at: t, say: 'Reeling in', line: [0.5, from] });
    for (let u = 0.25; u < seconds; u += 0.25) moments.push({ at: t + u, line: [0.5, from + ((to - from) * u) / seconds] });
    t += seconds;
  };
  const runs = big < 0.3 ? 1 : 2;
  for (let i = 0; i < runs; i++) {
    reel(1.3 + 0.7 * big, 0.25, 0.4 + 0.25 * big);
    const long = runSeconds(kg);
    moments.push({ at: t, say: 'It runs', play: 'run', line: [0, 0.45 + 0.4 * big] });
    t += long + 0.1;
    if (i === 0) {
      moments.push({ at: t, say: 'It jumps', play: 'jump', line: [0, 0] });
      t += airOf(kg) + 0.7 + 0.6 * big;
    }
  }
  if (!lands) {
    reel(1.8, 0.6, 1);
    moments.push({ at: t, say: 'The line snaps', play: 'snap', line: [0, 0] });
    return { moments, seconds: t + 1.6 };
  }
  reel(2.2 + 1.6 * big, 0.45, 0.25);
  moments.push({ at: t, say: 'Landing it', play: 'landing', line: [0, 0] });
  t += 1.3 + 1.2 * big;
  moments.push({ at: t, say: 'Caught', play: 'tune' });
  return { moments, seconds: t + 2.3 };
}
