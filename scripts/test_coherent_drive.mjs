import assert from 'node:assert/strict';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';
import { fileURLToPath } from 'node:url';

const compiled = await build({
  entryPoints: [fileURLToPath(new URL('../frontend/src/science/coherent-drive.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm',
});
const { coherentDrive } = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
const input = { transitionHz: 2.466e15, dipoleSquaredA0: 1, fieldVPerM: 39079.32534064, detuningGHz: 0, durationNs: 1, preparation: 'lower' };
let checks = 0;
const close = (actual, expected, tolerance = 1e-10) => {
  checks++;
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
};

const drive = coherentDrive(input);
close(drive.laserHz, input.transitionHz);
close(drive.laserHz * drive.laserNm * 1e-9, 299792458, 1e-6);
close(drive.finalTransfer, 1, 1e-6);
const piPulse = coherentDrive({ ...input, durationNs: drive.resonantPiPulseNs });
close(piPulse.finalTransfer, 1);
close(coherentDrive({ ...input, durationNs: 2 * drive.resonantPiPulseNs }).finalTransfer, 0);
const stopped = coherentDrive({ ...input, fieldVPerM: 0, detuningGHz: 2 });
close(stopped.finalTransfer, 0);
close(coherentDrive({ ...input, dipoleSquaredA0: 0 }).finalTransfer, 0);

const detuned = coherentDrive({ ...input, durationNs: 3.7, detuningGHz: 0.37 });
const detunedUpper = coherentDrive({ ...input, durationNs: 3.7, detuningGHz: -0.37, preparation: 'upper' });
close(detuned.finalTransfer, detunedUpper.finalTransfer);
close(detunedUpper.upperPopulation[0], 1);
for (let i = 0; i < detuned.timeNs.length; i++) {
  close(detuned.lowerPopulation[i] + detuned.upperPopulation[i], 1);
  close(detunedUpper.upperPopulation[i], detuned.lowerPopulation[i]);
  checks++;
  assert.ok(detuned.upperPopulation[i] >= 0 && detuned.upperPopulation[i] <= 1);
}

// Independent complex-state RK4 integration of H/h in GHz.
const delta = 0.37;
const omega = detuned.rabiHz / 1e9;
const derivative = ([a, b, c, d]) => [
  Math.PI * (-delta * b + omega * d), -Math.PI * (-delta * a + omega * c),
  Math.PI * (omega * b + delta * d), -Math.PI * (omega * a + delta * c),
];
const add = (y, k, scale) => y.map((v, i) => v + k[i] * scale);
let state = [1, 0, 0, 0];
const dt = 3.7 / 2000;
for (let step = 0; step < 2000; step++) {
  const k1 = derivative(state);
  const k2 = derivative(add(state, k1, dt / 2));
  const k3 = derivative(add(state, k2, dt / 2));
  const k4 = derivative(add(state, k3, dt));
  state = state.map((v, i) => v + dt * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
}
close(detuned.finalTransfer, state[2] ** 2 + state[3] ** 2, 1e-9);
close(state.reduce((sum, x) => sum + x * x, 0), 1, 1e-9);
close(detuned.transferSpectrum[0], detuned.transferSpectrum.at(-1));
for (const params of [{ durationNs: NaN }, { fieldVPerM: -1 }, { transitionHz: 1e10 }, { durationNs: 1000 }, { detuningGHz: 51 }]) {
  checks++;
  assert.throws(() => coherentDrive({ ...input, ...params }));
}
console.log(`PASS: ${checks} coherent-drive analytical limits, normalization, validity and independent RK4 checks.`);
