/**
 * Looks at every made sound (src/sound/), since nobody building them can be sure of hearing them: length, start delay,
 * loudness, pitch, how much a phone's speaker can play, how far the cues stand above each background, and how long
 * they take to make. Given a folder it also writes each as a WAV file, and pictures of them all.
 *
 *   npx tsx scripts/sound-check.ts [folder] [effects|places]
 */
import { mkdirSync } from 'node:fs';
import { EFFECTS, type EffectId, type Job, jobsFor, make, nameOf } from '../src/sound/bank';
import { type Sound, channels, peakOf } from '../src/sound/dsp';
import { levelOf } from '../src/sound/level';
import { BACKGROUNDS, type BackgroundId } from '../src/sound/places';
import type { Voice } from '../src/sound/score';
import { picture, playPlace, report, standsOut, wav } from './lib/listen';

const [folder, only] = process.argv.slice(2);
if (folder) mkdirSync(folder, { recursive: true });
const save = (name: string, s: Sound) => { if (folder) wav(`${folder}/${name.replace(/[^\w.]+/g, '-')}.wav`, s); };
const FISH = [0.3, 3, 60];

const pictures: Promise<void>[] = [];
if (only !== 'places') {
  const shown: { name: string; sound: Sound }[] = [];
  let ms = 0;
  let bytes = 0;
  for (const id of Object.keys(EFFECTS) as EffectId[]) {
    for (const kg of 'fish' in EFFECTS[id] ? FISH : [undefined]) {
      for (let take = 0; take < EFFECTS[id].takes; take++) {
        const job: Job = { of: 'effect', id, take, kg, rate: id === 'music' ? 24000 : 48000 };
        const t = performance.now();
        const s = make(job);
        ms += performance.now() - t;
        bytes += channels(s).length * s.left.length * 4;
        if (peakOf(s) > 0.99) console.log(`!! ${nameOf(job)} is too loud to play`);
        if (take) continue;
        const name = kg ? `${id} ${kg} kg` : id;
        console.log(report(name, s));
        save(name, s);
        shown.push({ name, sound: s });
      }
    }
  }
  console.log(`\nAll effects, every take: ${ms.toFixed(0)} ms to make, ${(bytes / 1e6).toFixed(1)} MB\n`);
  if (folder) {
    pictures.push(picture(`${folder}/1-tackle.png`, shown.slice(0, 6), { cols: 3, width: 420 }));
    pictures.push(picture(`${folder}/2-fish.png`, shown.slice(6, 18), { cols: 3, width: 420 }));
    pictures.push(picture(`${folder}/3-reel-and-menus.png`, shown.slice(18, 25), { cols: 4, width: 380 }));
    pictures.push(picture(`${folder}/4-tunes.png`, shown.slice(25, 29), { cols: 2, width: 560 }));
    pictures.push(picture(`${folder}/5-music.png`, shown.slice(29), { cols: 1, width: 1300 }));
  }
}

if (only !== 'effects') {
  const shown: { name: string; sound: Sound }[] = [];
  for (const place of Object.keys(BACKGROUNDS) as BackgroundId[]) {
    const p = playPlace(place, 60);
    const mean = levelOf(p.sound, 60);
    console.log(report(place, p.sound));
    console.log(`   average ${mean.toFixed(1)} dB, half way to the loudest ${((mean + levelOf(p.sound)) / 2).toFixed(1)} dB; ${jobsFor(place, 24000).length} sounds, ${p.ms.toFixed(0)} ms to make, ${(p.bytes / 1e6).toFixed(1)} MB`);
    const over = (s: Sound) => { const x = standsOut(s, p.sound); return `${x.median.toFixed(0)} and ${x.loud.toFixed(0)} dB at ${x.hz.toFixed(0)} Hz`; };
    for (const id of ['nibble', 'bite'] as const) console.log(`   ${id} over its middle and its loudest tenth: ${over(make({ of: 'effect', id, take: 0, rate: 24000 }))}`);
    for (const [id, v] of Object.entries(BACKGROUNDS[place].voices as Record<string, Voice>)) if (v.who) console.log(`   ${v.who} at its loudest: ${over(make({ of: 'voice', place, id, take: 0, rate: 24000 }))}, ${p.cues.filter((c) => c.voice === id).length} in the minute`);
    save(place, p.sound);
    shown.push({ name: place, sound: p.sound });
  }
  if (folder) pictures.push(picture(`${folder}/6-places.png`, shown, { cols: 1, width: 1300 }));
}
void Promise.all(pictures);
