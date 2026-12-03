import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';

const compiled = await build({
  stdin: {
    contents: `
      export { completeConfiguration, densityEvaluator } from './science/complete-atom';
      export { species } from './static/science';
    `,
    resolveDir: fileURLToPath(new URL('../frontend/src/', import.meta.url)),
  },
  bundle: true,
  write: false,
  format: 'esm',
});
const model = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
const catalog = JSON.parse(await readFile(new URL('../frontend/static-data/reference.json', import.meta.url), 'utf8'));
let input = '';
for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
const { cases, radii, angular } = JSON.parse(input);

const profiles = Object.fromEntries(cases.map(({ symbol, z, isotope }) => {
  const params = new URLSearchParams({ z, a: isotope, charge: 0 });
  const states = model.completeConfiguration(model.species(params, catalog));
  const shells = [...new Set(states.map(state => state.n))];
  return [symbol, Object.fromEntries(shells.map(n => {
    const density = model.densityEvaluator(states.filter(state => state.n === n));
    const profile = radii.map(r => 4 * Math.PI * r * r * angular.reduce(
      (sum, [x, y, z, weight]) => sum + weight * density(r * x, r * y, r * z), 0,
    ));
    return [n, profile];
  }))];
}));

process.stdout.write(JSON.stringify(profiles));
