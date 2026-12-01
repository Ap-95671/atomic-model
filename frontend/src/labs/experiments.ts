import { mountTools } from '../app/route';
import { mountDiffraction } from './diffraction';
import { mountFields } from './fields';
import { mountMeasurement } from './measurement';
import { mountOpenSystems } from './open-systems';
import { mountQuantumComputing } from './quantum-computing';
import { mountOscillator } from './quantum-oscillator';
import { mountEntanglement, mountSternGerlach } from './spin-experiments';
import { mountStationaryTunneling } from './stationary-tunneling';
import { mountTunneling } from './tunneling';

const tools = [
  ['measurement','Measurement',mountMeasurement],
  ['diffraction','Double slit',mountDiffraction],
  ['tunneling','Tunneling',mountTunneling],
  ['stationary-tunneling','Stationary barriers',mountStationaryTunneling],
  ['entanglement','Bell & CHSH',mountEntanglement],
  ['oscillator','Harmonic oscillator',mountOscillator],
  ['stern-gerlach','Stern–Gerlach',mountSternGerlach],
  ['quantum','Quantum computing',mountQuantumComputing],
  ['open','Decoherence',mountOpenSystems],
  ['fields','Fields & Spin',mountFields],
] as const;

export function mountExperiments(host: HTMLElement) {
  host.innerHTML = `<nav class="experiment-nav" aria-label="Quantum experiments">
    ${tools.map(([key,name]) => `<button aria-pressed="false" data-experiment="${key}">${name}</button>`).join('')}
    </nav><div data-experiment-host></div>`;
  const target = host.querySelector<HTMLElement>('[data-experiment-host]')!;
  return mountTools(host,'experiment',target,key => tools.find(tool => tool[0]===key)![2](target),'measurement');
}
