import { lazyMount } from '../app/navigation';
import { mountTools } from '../app/route';
import { mountFields } from './fields';
import { mountMeasurement } from './measurement';
import { mountOpenSystems } from './open-systems';
import { mountQuantumComputing } from './quantum-computing';
import { mountTunneling } from './tunneling';

const tools = [
  ['measurement','Measurement',mountMeasurement],
  ['diffraction','Double slit',lazyMount(async()=>(await import('./diffraction')).mountDiffraction)],
  ['tunneling','Tunneling',mountTunneling],
  ['stationary-tunneling','Stationary barriers',lazyMount(async()=>(await import('./stationary-tunneling')).mountStationaryTunneling)],
  ['entanglement','Bell & CHSH',lazyMount(async()=>(await import('./spin-experiments')).mountEntanglement)],
  ['oscillator','Harmonic oscillator',lazyMount(async()=>(await import('./quantum-oscillator')).mountOscillator)],
  ['stern-gerlach','Stern–Gerlach',lazyMount(async()=>(await import('./spin-experiments')).mountSternGerlach)],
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
