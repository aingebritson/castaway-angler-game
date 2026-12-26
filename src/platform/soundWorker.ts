/** Makes sounds off the main thread, so that the page never freezes for them. One job in, one sound out. */
import { type Job, make } from '../sound/bank';
import { channels } from '../sound/dsp';

const here = self as unknown as { onmessage: (e: MessageEvent<{ n: number; job: Job }>) => void; postMessage(m: unknown, move: Transferable[]): void };
here.onmessage = ({ data: { n, job } }) => {
  const t = performance.now();
  const sound = make(job);
  here.postMessage({ n, sound, ms: performance.now() - t }, channels(sound).map((c) => c.buffer as ArrayBuffer));
};
