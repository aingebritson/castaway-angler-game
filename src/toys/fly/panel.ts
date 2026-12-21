/**
 * The fly toy's tuning panel, opened from the corner of the page: sliders over the `fly` balance block (changed in
 * memory only, never saved), live counts, a "copy numbers" button and the build's version. Browser code, used
 * only by the toy's page.
 */
import type { FlyTuning } from '../../content/schema';
import type { Counts, FlyToy, HatchMode } from './toy';

type Row = [path: string, label: string, min: number, max: number, step: number, unit?: string];

const GROUPS: { title: string; rows: Row[] }[] = [
  { title: 'The current', rows: [
    ['lanes.nearMps', 'Near side', 0.05, 1.5, 0.05, 'm/s'],
    ['lanes.tongueMps', 'The tongue', 0.1, 2.5, 0.05, 'm/s'],
    ['lanes.farMps', 'Far side', 0.05, 1.5, 0.05, 'm/s'],
  ] },
  { title: 'Drag', rows: [
    ['drag.build', 'How fast it builds', 0, 5, 0.1, '×'],
    ['cast.slackM', 'Slack the cast lands with', 0, 2.5, 0.05, 'm'],
    ['drag.fullM', 'Full drag past', 0.1, 1.5, 0.05, 'm'],
    ['drag.skateMps', 'A full drag skates at', 0.05, 1.5, 0.05, 'm/s'],
  ] },
  { title: 'Straightening the line (the mend)', rows: [
    ['mend.slackM', 'Slack a mend lays back', 0.1, 3, 0.05, 'm'],
    ['mend.maxSlackM', 'Most the line holds', 0.2, 3, 0.05, 'm'],
    ['mend.toleranceM', 'Too big past', 0, 1.5, 0.05, 'm'],
    ['mend.restS', 'Too soon within', 0, 2, 0.05, 's'],
  ] },
  { title: 'The strike, from when a trout starts up', rows: [
    ['strike.pauseS', 'A tap hooks from', 0, 1.5, 0.05, 's'],
    ['strike.lateS', 'It lets go of the fly after', 0.3, 5, 0.1, 's'],
  ] },
  { title: "Each trout's window", rows: [
    ['window.lengthM', 'Upstream of its nose', 0.3, 4, 0.1, 'm'],
    ['window.halfWidthM', 'Either side of its lane', 0.1, 1.5, 0.05, 'm'],
  ] },
  { title: 'Chances of a rise', rows: [
    ['rise.clean', 'Clean drift, right fly', 0, 1, 0.01],
    ['rise.drag', 'Dragging drift', 0, 1, 0.01],
    ['rise.wrong', 'Clean drift, wrong fly', 0, 1, 0.01],
    ['rise.refuse', 'Not taken: refused, not ignored', 0, 1, 0.01],
    ['rise.quietLook', 'Looking up with no hatch', 0, 1, 0.01],
  ] },
  { title: 'Spooking', rows: [
    ['spook.flyM', 'Fly lands within', 0, 1.5, 0.05, 'm'],
    ['spook.lineM', 'Fly line lands within', 0, 1.5, 0.05, 'm'],
    ['cast.leaderM', 'Leader', 0, 8, 0.1, 'm'],
    ['spook.awayS', 'Away for', 5, 180, 5, 's'],
  ] },
  { title: 'The hatch and the rig', rows: [
    ['hatch.onS', 'Hatch on for', 20, 600, 10, 's'],
    ['hatch.offS', 'Hatch off for', 20, 600, 10, 's'],
    ['rig.power', 'Tippet power', 0.6, 6, 0.1],
  ] },
];

const get = (o: unknown, path: string): number => path.split('.').reduce<any>((a, k) => a[k], o) as number;
function set(o: unknown, path: string, v: number): void {
  const keys = path.split('.');
  const last = keys.pop()!;
  (keys.reduce<any>((a, k) => a[k], o))[last] = v;
}

const fmt = (v: number, step: number) => v.toFixed(step >= 1 ? 0 : step >= 0.1 ? 1 : 2);

const COUNTED: [keyof Counts, string][] = [
  ['casts', 'Casts'], ['rises', 'Rises'], ['refusals', 'Refusals'], ['spooks', 'Spooks'], ['hooks', 'Hooked'], ['landed', 'Landed'],
  ['lost', 'Lost in the fight'], ['early', 'Too quick'], ['late', 'Too late or let go'], ['mends', 'Mends'], ['nudges', 'Mends that nudged'],
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export interface Panel {
  open(): void;
  close(): void;
  readonly isOpen: boolean;
  /** Refresh the counts; call often while open. */
  tick(): void;
}

export function mountPanel(root: HTMLElement, toy: FlyToy, tuning: FlyTuning, defaults: FlyTuning, build: string): Panel {
  root.innerHTML = '';
  const head = el('div', 'phead');
  head.append(el('strong', '', 'Fly prototype'));
  const close = el('button', 'close', 'Done');
  head.append(close);
  root.append(head, el('div', 'build', build));

  // Live counts.
  const counts = el('table', 'counts');
  root.append(el('h3', '', 'This visit'), counts);
  const countBtns = el('div', 'btns');
  const resetCounts = el('button', '', 'Start the counts again');
  countBtns.append(resetCounts);
  root.append(countBtns);

  // The hatch, by hand or on its clock, and the trout's windows on the water.
  const hatchRow = el('div', 'seg');
  const modes: [HatchMode, string][] = [['auto', 'Hatch on its clock'], ['on', 'On'], ['off', 'Off']];
  const modeBtns = modes.map(([m, label]) => {
    const b = el('button', '', label);
    b.onclick = () => {
      toy.hatchMode = m;
      paintModes();
    };
    hatchRow.append(b);
    return [m, b] as const;
  });
  const paintModes = () => modeBtns.forEach(([m, b]) => b.classList.toggle('on', toy.hatchMode === m));
  const winLabel = el('label', 'check');
  const win = el('input');
  win.type = 'checkbox';
  win.onchange = () => (toy.showWindows = win.checked);
  winLabel.append(win, document.createTextNode(" Show each trout's window and the seams"));
  root.append(el('h3', '', 'The water'), hatchRow, winLabel);

  // Sliders.
  const sliders: { path: string; input: HTMLInputElement; val: HTMLElement; step: number; unit: string }[] = [];
  for (const grp of GROUPS) {
    root.append(el('h3', '', grp.title));
    for (const [path, label, min, max, step, unit = ''] of grp.rows) {
      const row = el('label', 'row');
      const name = el('span', 'name', label);
      const val = el('span', 'val');
      const input = el('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.oninput = () => {
        set(tuning, path, Number(input.value));
        paintVal(s);
      };
      const s = { path, input, val, step, unit };
      sliders.push(s);
      const top = el('span', 'top');
      top.append(name, val);
      row.append(top, input);
      root.append(row);
    }
  }
  const paintVal = (s: (typeof sliders)[number]) => {
    const v = get(tuning, s.path);
    const d = get(defaults, s.path);
    s.val.textContent = `${fmt(v, s.step)}${s.unit ? ` ${s.unit}` : ''}`;
    s.val.classList.toggle('changed', Math.abs(v - d) > 1e-9);
  };
  const paintSliders = () => {
    for (const s of sliders) {
      s.input.value = String(get(tuning, s.path));
      paintVal(s);
    }
  };

  // Copy, and put it all back.
  const btns = el('div', 'btns');
  const copy = el('button', 'primary', 'Copy numbers');
  const reset = el('button', '', 'Put the numbers back');
  btns.append(copy, reset);
  const note = el('div', 'note');
  const out = el('textarea', 'out');
  out.readOnly = true;
  out.hidden = true;
  root.append(btns, note, out);

  const text = (): string => {
    const c = toy.counts;
    const changed = sliders
      .filter((s) => Math.abs(get(tuning, s.path) - get(defaults, s.path)) > 1e-9)
      .map((s) => `  ${s.path}: ${fmt(get(defaults, s.path), s.step)} → ${fmt(get(tuning, s.path), s.step)}`);
    const mins = c.seconds / 60;
    const per10 = (n: number) => (mins > 0.05 ? ((n / mins) * 10).toFixed(1) : '0');
    return [
      `Fly prototype, ${build}`,
      `${mins.toFixed(1)} minutes, ${c.casts} casts, ${c.drifts ? Math.round((100 * c.clean) / c.drifts) : 0}% clean drifts`,
      `Per ten minutes: ${COUNTED.map(([k, label]) => `${label.toLowerCase()} ${per10(c[k])}`).join(', ')}`,
      `Rises per ten casts: ${c.casts ? ((10 * c.rises) / c.casts).toFixed(1) : '0'}`,
      changed.length ? `Changed:\n${changed.join('\n')}` : 'No numbers changed.',
      '',
      JSON.stringify(tuning, null, 2),
    ].join('\n');
  };

  copy.onclick = async () => {
    const t = text();
    out.value = t;
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(t);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      // Plain http on the home Wi-Fi has no clipboard API: select the text and copy it the old way.
      out.hidden = false;
      out.focus();
      out.select();
      out.setSelectionRange(0, t.length);
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
    }
    note.textContent = ok ? 'Copied. Paste it into a note.' : 'Select the text below and copy it.';
    out.hidden = ok;
  };
  reset.onclick = () => {
    const fresh = structuredClone(defaults);
    for (const s of sliders) set(tuning, s.path, get(fresh, s.path));
    paintSliders();
    note.textContent = 'Back to the numbers in balance.json.';
  };
  resetCounts.onclick = () => {
    toy.resetCounts();
    paint();
  };

  const paint = () => {
    const c = toy.counts;
    const mins = c.seconds / 60;
    const per10 = (n: number) => (mins > 0.05 ? ((n / mins) * 10).toFixed(1) : '–');
    const rows: [string, string, string][] = [
      ['Minutes', mins.toFixed(1), ''],
      ['Clean drifts', `${c.clean} of ${c.drifts}`, c.drifts ? `${Math.round((100 * c.clean) / c.drifts)}%` : '–'],
      ...COUNTED.map(([k, label]) => [label, String(c[k]), per10(c[k])] as [string, string, string]),
      ['Rises per ten casts', c.casts ? ((10 * c.rises) / c.casts).toFixed(1) : '–', ''],
    ];
    counts.innerHTML = '<tr><th></th><th>count</th><th>per 10 min</th></tr>' + rows.map(([a, b, d]) => `<tr><td>${a}</td><td>${b}</td><td>${d}</td></tr>`).join('');
  };

  let isOpen = false;
  const panel: Panel = {
    open() {
      isOpen = true;
      root.hidden = false;
      win.checked = toy.showWindows;
      paintModes();
      paintSliders();
      paint();
      note.textContent = '';
      out.hidden = true;
    },
    close() {
      isOpen = false;
      root.hidden = true;
    },
    get isOpen() {
      return isOpen;
    },
    tick: paint,
  };
  close.onclick = () => panel.close();
  return panel;
}
