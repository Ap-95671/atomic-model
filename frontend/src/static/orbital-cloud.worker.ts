/// <reference lib="webworker" />
import { orbitalSampler, type OrbitalSampleState } from './orbital-sampling';

type Start = OrbitalSampleState & { count: number; seed: number };
const batchSize = 32_768;
const scope = self as unknown as DedicatedWorkerGlobalScope;
let next: ReturnType<typeof orbitalSampler> | undefined;
let count = 0;
let sent = 0;

scope.onmessage = ({ data }: MessageEvent<Start | 'continue'>) => {
  try {
    if (data !== 'continue') {
      const { n, l, m, basis, count: requested, seed } = data;
      if (next || ![n, l, m, requested, seed].every(Number.isInteger) || n < 1 || n > 8 || l < 0 || l >= n || l > 3 ||
          Math.abs(m) > l || !['real', 'complex'].includes(basis) || requested < 10_000 || requested > 1_000_000 || seed < 0 || seed > 0xffffffff) {
        throw new Error('Invalid orbital cloud state, count or seed.');
      }
      next = orbitalSampler(data, seed);
      count = requested;
    }
    if (!next || sent >= count) return;
    const length = Math.min(batchSize, count - sent);
    const positions = new Float32Array(length * 3);
    const phases = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const [x, y, z, phase] = next();
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      phases[i] = phase;
    }
    sent += length;
    scope.postMessage({ positions, phases, done: sent === count }, [positions.buffer, phases.buffer]);
  } catch (error) {
    scope.postMessage({ error: (error as Error).message });
  }
};
