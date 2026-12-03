import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';

const compiled = await build({
  entryPoints: [fileURLToPath(new URL('../frontend/src/science/atomic-evolution.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm',
});
const { rutherfordScattering, ringWave } = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
let checks = 0;
const close = (actual, expected, tolerance = 1e-10) => {
  checks++;
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
};

const z = 79;
const k = 2 * z * 1.43996455;
const energy = k / 120;
const headOn = rutherfordScattering(z, energy, 0, 200);
const rightAngle = rutherfordScattering(z, energy, 60, 200);
close(headOn.deflectionDeg, 180);
close(headOn.closestApproachFm, 120);
close(rightAngle.deflectionDeg, 90);
close(rightAngle.backscatter, 0.09);
for (const impact of [0, 1, 30, 60, 200]) {
  const r = rutherfordScattering(z, energy, impact, 200);
  const rMin = r.closestApproachFm;
  close(k / rMin + energy * (impact / rMin) ** 2, energy);
  close(Math.min(...r.trajectoryFm.map(([x, y]) => Math.hypot(x, y))), rMin, 1e-8);
  close(Math.hypot(...r.trajectoryFm[0]), r.viewRadiusFm, 1e-8);
  close(Math.hypot(...r.trajectoryFm.at(-1)), r.viewRadiusFm, 1e-8);
  close(r.bins.reduce((sum, bin) => sum + bin.probability, 0), 1);
  close(r.bins.filter(bin => bin.lowerDeg >= 90).reduce((sum, bin) => sum + bin.probability, 0), r.backscatter);
}
close(ringWave(0.1, 2).wavelengthNm, Math.PI * 0.1);
close(ringWave(0.1, 2).seamRadians, 0);
close(ringWave(0.1, 2.25).seamRadians, Math.PI / 2);
for (const run of [() => ringWave(0, 3), () => rutherfordScattering(79, 5, 201, 200), () => rutherfordScattering(0, 5, 20, 200)]) {
  checks++;
  assert.throws(run);
}
console.log(`PASS: ${checks} Rutherford trajectory, beam normalization, standing-wave and input checks.`);
