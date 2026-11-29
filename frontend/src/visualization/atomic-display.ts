import type { OrbitalData } from '../types';
import type { OrbitalSampleState } from '../static/orbital-sampling';
import type { OrbitalViewer } from './viewer';

export const atomicDisplayMarkup = `<details id="atomic-display" class="atomic-display" hidden>
  <summary>Particle styling &amp; clipping</summary>
  <label>Cloud samples<select name="cloudCount"><option value="standard">Standard</option><option value="auto">Automatic</option><option value="10000">10,000</option><option value="100000">100,000</option><option value="250000">250,000</option><option value="1000000">1,000,000</option></select></label>
  <label data-cloud-detail>Sampling seed<input name="cloudSeed" type="number" min="0" max="4294967295" step="1" value="42" required></label>
  <label data-cloud-detail>Visible sample fraction<input name="fraction" type="range" min="0.05" max="1" step="0.05" value="1"></label>
  <label>Particle size<input name="pointSize" type="range" min="0.5" max="2" step="0.1" value="1"></label>
  <label>Particle brightness<input name="brightness" type="range" min="0.25" max="1.5" step="0.05" value="1"></label>
  <label>Clipping plane<select name="clip"><option value="off">Off</option><option value="x">YZ plane (x)</option><option value="y">XZ plane (y)</option><option value="z">XY plane (z)</option><option value="custom">Custom normal</option></select></label>
  <div data-clip-offset hidden><label for="atomic-clip-offset">Plane offset</label><output for="atomic-clip-offset" name="clipDistance">0 a₀</output><input id="atomic-clip-offset" name="offset" type="range" min="-100" max="100" step="1" value="0"></div>
  <div data-clip-custom hidden><label>Normal azimuth / °<input name="azimuth" type="range" min="-180" max="180" step="1" value="45"></label><label>Normal elevation / °<input name="elevation" type="range" min="-90" max="90" step="1" value="30"></label></div>
  <div data-slice-control hidden><label class="slice-toggle">Density cross-section<input name="slice" type="checkbox"></label></div>
  <label class="slice-toggle">Transparent PNG background<input name="transparentPng" type="checkbox"></label>
  <p data-cloud-progress class="subtle" role="status" hidden></p>
</details>`;

type Chunk = { positions: Float32Array; phases: Float32Array; done: boolean } | { error: string };
const axes = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] } as const;

export class AtomicDisplay {
  private fields: Record<string, HTMLInputElement | HTMLSelectElement>;
  private defaults: Record<string, string>;
  private progress: HTMLElement;
  private current?: { data: OrbitalData; state: OrbitalSampleState; allowDense: boolean; allowSlice: boolean };
  private worker?: Worker;
  private timer?: ReturnType<typeof setTimeout>;
  private sliceRevision = 0;
  private sliceFrame = 0;
  private sliceKey = '';
  private captionBase = '';
  private loaded = 0;
  private capacity = 0;

  constructor(private root: HTMLElement, private viewer: OrbitalViewer, private caption: HTMLElement, private figure: HTMLElement, private remember: () => void) {
    this.fields = Object.fromEntries([...root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')].map(field => [field.name, field]));
    this.defaults = this.values();
    this.progress = root.querySelector('[data-cloud-progress]')!;
    root.hidden = false;
    root.addEventListener('input', event => {
      const { name } = event.target as HTMLInputElement;
      if (name === 'cloudCount' || name === 'cloudSeed') return;
      this.applyStyle();
      this.remember();
    });
    root.addEventListener('change', event => {
      const field = event.target as HTMLInputElement;
      if ((field.name !== 'cloudCount' && field.name !== 'cloudSeed') || !field.reportValidity()) return;
      this.start();
      this.remember();
    });
    this.applyStyle();
  }

  private values() {
    return Object.fromEntries(Object.entries(this.fields).map(([name, input]) => [name, input instanceof HTMLInputElement && input.type === 'checkbox' ? String(input.checked) : input.value]));
  }

  serialize() { return JSON.stringify(this.values()); }

  restore(raw?: string) {
    let saved: Record<string, string> | undefined;
    try { saved = JSON.parse(raw ?? '{}') as Record<string, string>; }
    catch { /* Invalid display state uses defaults. */ }
    for (const [name, field] of Object.entries(this.fields)) {
      const candidate = saved?.[name];
      if (field instanceof HTMLInputElement && field.type === 'checkbox') { field.checked = candidate === 'true'; continue; }
      field.value = typeof candidate === 'string' && candidate.length < 32 ? candidate : this.defaults[name];
      if (!field.value || !field.checkValidity()) field.value = this.defaults[name];
    }
    this.applyStyle();
  }

  setOrbital(data: OrbitalData, state: OrbitalSampleState, allowDense: boolean, allowSlice: boolean) {
    this.current = { data, state, allowDense, allowSlice };
    this.captionBase = this.caption.textContent ?? '';
    this.start();
  }

  clear() {
    if (this.loaded) this.caption.textContent = this.captionBase;
    this.stop();
    this.current = undefined;
    this.progress.hidden = true;
    this.applyStyle();
  }

  exportNote() {
    const { cloudSeed, clip, azimuth, elevation } = this.fields;
    const distance = this.root.querySelector<HTMLOutputElement>('[name="clipDistance"]')!.value;
    const plane = clip.value === 'custom' ? `${azimuth.value}° az / ${elevation.value}° el` : clip.value;
    return (this.loaded ? ` · cloud seed ${cloudSeed.value}` : '') + (clip.value !== 'off' ? ` · clip ${plane} at ${distance}` : '');
  }

  get transparentPng() { return (this.fields.transparentPng as HTMLInputElement).checked; }

  private stop() {
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = undefined;
    this.viewer.endDenseCloud();
    this.loaded = 0;
    this.capacity = 0;
  }

  private updateCaption() {
    if (!this.loaded) return;
    const shown = Math.min(this.loaded, Math.ceil(this.capacity * Number(this.fields.fraction.value)));
    const sampleText = this.fields.cloudCount.value === 'auto' ? `Up to ${shown.toLocaleString()} probability samples · adaptive display` : `${shown.toLocaleString()} displayed probability samples`;
    this.caption.textContent = `${sampleText} · seed ${this.fields.cloudSeed.value} · repeated position measurements.`;
  }

  private applyStyle() {
    const { cloudCount, fraction, pointSize, brightness, clip, offset, azimuth, elevation } = this.fields;
    cloudCount.disabled = !this.current?.allowDense;
    const dense = !cloudCount.disabled && cloudCount.value !== 'standard';
    for (const field of this.root.querySelectorAll<HTMLElement>('[data-cloud-detail]')) field.hidden = !dense;
    this.root.querySelector<HTMLElement>('[data-clip-offset]')!.hidden = clip.value === 'off';
    this.root.querySelector<HTMLElement>('[data-clip-custom]')!.hidden = clip.value !== 'custom';
    const distance = (this.current?.data.extent_a0 ?? 0) * Number(offset.value) / 100;
    this.root.querySelector<HTMLOutputElement>('[name="clipDistance"]')!.value = `${Number(distance.toPrecision(4))} a₀`;
    const az = Number(azimuth.value) * Math.PI / 180;
    const el = Number(elevation.value) * Math.PI / 180;
    const normal: [number, number, number] | undefined = clip.value === 'off' ? undefined : clip.value === 'custom'
      ? [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)]
      : [...axes[clip.value as keyof typeof axes]];
    this.viewer.setClipping(normal, distance);
    this.viewer.setPointStyle(Number(pointSize.value), Number(brightness.value), Number(fraction.value), cloudCount.value === 'auto');
    this.updateCaption();
    this.updateSlice(normal, distance);
  }

  private updateSlice(normal: [number, number, number] | undefined, distance: number) {
    const current = this.current;
    const available = Boolean(normal && current?.allowSlice);
    this.root.querySelector<HTMLElement>('[data-slice-control]')!.hidden = !available;
    if (!normal || !current?.allowSlice || !(this.fields.slice as HTMLInputElement).checked) {
      ++this.sliceRevision;
      cancelAnimationFrame(this.sliceFrame);
      this.sliceKey = '';
      this.figure.hidden = true;
      return;
    }
    const key = JSON.stringify([current.state, current.data.extent_a0, current.data.length_scale_a0, normal, distance]);
    if (key === this.sliceKey) return;
    this.sliceKey = key;
    const revision = ++this.sliceRevision;
    cancelAnimationFrame(this.sliceFrame);
    this.sliceFrame = requestAnimationFrame(() => {
      void import('./density-slice').then(({ renderDensitySlice }) => {
        if (revision !== this.sliceRevision) return;
        renderDensitySlice(this.figure, current.state, normal, distance, current.data.extent_a0, current.data.length_scale_a0);
      }).catch(() => {
        if (revision !== this.sliceRevision) return;
        this.figure.querySelector('figcaption')!.textContent = 'The cross-section could not render.';
        this.figure.hidden = false;
      });
    });
  }

  private start() {
    this.stop();
    this.progress.hidden = true;
    this.applyStyle();
    if (!this.current) return;
    this.caption.textContent = this.captionBase;
    const { cloudCount, cloudSeed } = this.fields;
    if (!this.current.allowDense || cloudCount.value === 'standard' || !cloudSeed.checkValidity()) return;
    const count = cloudCount.value === 'auto'
      ? (navigator.hardwareConcurrency >= 8 && matchMedia('(pointer: fine)').matches ? 250_000 : 100_000)
      : Number(cloudCount.value);
    this.capacity = count;
    this.progress.hidden = false;
    this.progress.textContent = `Sampling ${count.toLocaleString()} points…`;
    const failed = (reason: string) => {
      this.stop();
      this.caption.textContent = this.captionBase;
      this.progress.textContent = `${reason} The standard cloud is visible.`;
    };
    try {
      const worker = new Worker(new URL('../static/orbital-cloud.worker.ts', import.meta.url), { type: 'module' });
      this.worker = worker;
      const append = this.viewer.beginDenseCloud(count);
      this.timer = setTimeout(() => failed('Cloud sampling exceeded 20 seconds.'), 20_000);
      worker.onerror = () => failed('The cloud worker could not run.');
      worker.onmessage = ({ data }: MessageEvent<Chunk>) => {
        if (this.worker !== worker) return;
        if ('error' in data) { failed(data.error); return; }
        this.loaded += data.phases.length;
        append(data.positions, data.phases);
        this.updateCaption();
        if (data.done) {
          clearTimeout(this.timer);
          worker.terminate();
          this.worker = undefined;
          this.progress.textContent = `${count.toLocaleString()} samples ready.`;
        } else worker.postMessage('continue');
      };
      worker.postMessage({ ...this.current.state, count, seed: Number(cloudSeed.value) });
    } catch (error) { failed((error as Error).message); }
  }
}
