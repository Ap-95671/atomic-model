import type { OrbitalData } from '../types';
import type { OrbitalSampleState } from '../static/orbital-sampling';
import type { OrbitalViewer } from './viewer';
import type { densityVolume } from './density-volume';
import { download } from '../services/export';

export const atomicDisplayMarkup = `<details id="atomic-display" class="atomic-display" hidden>
  <summary>Particle styling &amp; clipping</summary>
  <p class="settings-note">Appearance settings affect only the display. Clipping and thresholds hide parts of the displayed field.</p>
  <label data-orbital-sampling>Cloud samples<select name="cloudCount"><option value="auto">Automatic</option><option value="standard">Standard (server)</option><option value="10000">10,000</option><option value="50000">50,000</option><option value="100000">100,000</option><option value="250000">250,000</option><option value="500000">500,000</option><option value="1000000">1,000,000</option></select></label>
  <label data-cloud-detail>Sampling seed<input name="cloudSeed" type="number" min="0" max="4294967295" step="1" value="42" required></label>
  <label data-cloud-detail>Visible sample fraction<input name="fraction" type="range" min="0.05" max="1" step="0.05" value="1"></label>
  <label>Particle size<input name="pointSize" type="range" min="0.45" max="2.5" step="0.05" value="1"></label>
  <label>Particle brightness<input name="brightness" type="range" min="0.25" max="2" step="0.05" value="1.15"></label>
  <label>Color intensity<input name="intensity" type="range" min="0" max="1" step=".05" value="1"></label>
  <label>Edge softness<input name="softness" type="range" min="0" max="5" step=".1" value="1"></label>
  <label>Exposure / stops<input name="exposure" type="range" min="-2" max="2" step=".1" value="0"></label>
  <label class="slider-label">Opacity <output for="opacity" id="opacity-value">60%</output><input id="opacity" type="range" min=".1" max="1" step=".05" value=".6"></label>
  <label>Clipping plane<select name="clip"><option value="off">Off</option><option value="x">YZ plane (x)</option><option value="y">XZ plane (y)</option><option value="z">XY plane (z)</option><option value="custom">Custom normal</option></select></label>
  <div data-clip-offset hidden><label for="atomic-clip-offset">Plane offset</label><output for="atomic-clip-offset" name="clipDistance">0 a₀</output><input id="atomic-clip-offset" name="offset" type="range" min="-100" max="100" step="1" value="0"></div>
  <div data-clip-custom hidden><label>Normal azimuth / °<input name="azimuth" type="range" min="-180" max="180" step="1" value="45"></label><label>Normal elevation / °<input name="elevation" type="range" min="-90" max="90" step="1" value="30"></label></div>
  <div data-slice-control hidden><label class="slice-toggle">Density cross-section<input name="slice" type="checkbox"></label></div>
  <label class="slice-toggle" data-volume-choice>Density volume<input name="volume" type="checkbox"></label>
  <div data-volume-options hidden><label>Volume threshold / % of peak<input name="volumeThreshold" type="range" min="0" max="25" step=".25" value=".5"></label>
  <label>Volume ray samples<select name="volumeSamples"><option value="40">40 · low</option><option value="72" selected>72</option><option value="112">112 · high</option></select></label><p data-volume-state role="status" class="subtle"></p></div>
  <label class="slice-toggle">Transparent PNG background<input name="transparentPng" type="checkbox"></label>
  <button type="button" data-capture-motion hidden>Export 4-second animation</button><p data-motion-status role="status" hidden></p>
  <p data-cloud-progress class="subtle" role="status" hidden></p>
</details>`;

export const atomicCameraMarkup = `
<details class="settings-group camera-settings" open>
 <summary>Camera &amp; scale</summary>
 <div class="camera-actions"><button type="button" data-fit>Fit orbital</button><button type="button" data-zoom="1.25" aria-label="Zoom out">−</button><button type="button" data-zoom=".8" aria-label="Zoom in">+</button></div>
 <label>Display scale <output for="display-scale" id="display-scale-value">1.00×</output><input id="display-scale" name="magnification" type="range" min=".45" max="2.5" step=".05" value="1"></label>
 <label>Field of view / °<input name="fov" type="range" min="24" max="66" step="1" value="38"></label>
 <label>Camera direction<select id="camera-preset"><option value="default">Orbital preset</option><option value="x">Along x</option><option value="y">Along y</option><option value="z">Along z</option></select></label>
 <label>Projection<select name="projection"><option value="perspective">Perspective</option><option value="orthographic">Orthographic</option></select></label>
 <label class="toggle-row">Fixed physical frame <input name="fixedScale" type="checkbox"></label>
 <button type="button" class="text-button" data-reset-scale>Reset display scale</button>
 <p class="settings-note">Fit follows the occupied region using the 99.9% radial extent as a reference. At 1×, the fixed frame spans 24 a₀ across the shorter edge in the plane through the nucleus.</p>
</details>`;

export const atomicVisibilityMarkup = `
<label class="toggle-row">Grid<input name="grid" type="checkbox"></label>
<label class="toggle-row">Axis labels<input name="axisLabels" type="checkbox"></label>
<label>Nucleus display scale<input name="nuclearScale" type="range" min=".2" max="3" step=".1" value="1"></label>
<p class="settings-note">The nucleus is enlarged for illustration.</p>
${[['title','Orbital title',true],['annotation','Model annotation',true],['scale','Scale indicator',true],['legend','Phase / density legend',true],['instructions','Navigation instructions',false],['pattern','Background pattern',false],['statistics','Sample statistics',true],['overlays','All viewport readouts',true]].map(([name,label,on])=>`<label class="toggle-row">${label}<input name="${name}" type="checkbox" ${on?'checked':''}></label>`).join('')}`;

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
  private volume?: ReturnType<typeof densityVolume>;
  private volumeAbort?: AbortController;
  private volumeUnavailable = false;
  private volumePlane: [number,number,number,number] = [0,0,0,-1];
  private recording?: AbortController;
  private volumeOpacity = .6;
  private frameStyle = '';
  private readonly maxSamples: number;

  constructor(private root: HTMLElement, private viewer: OrbitalViewer, private caption: HTMLElement, private figure: HTMLElement, private remember: () => void) {
    const settings = root.parentElement!;
    this.fields = Object.fromEntries([...settings.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input[name], select[name]')].map(field => [field.name, field]));
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    this.maxSamples = memory !== undefined && memory < 4 ? 250_000 : 1_000_000;
    for (const option of (this.fields.cloudCount as HTMLSelectElement).options) {
      if (Number(option.value) > this.maxSamples) option.disabled = true;
    }
    settings.querySelector<HTMLButtonElement>('[data-fit]')!.onclick = () => { this.viewer.fitOrbital(); this.remember(); };
    for (const button of settings.querySelectorAll<HTMLButtonElement>('[data-zoom]')) {
      button.onclick = () => { this.viewer.zoomBy(Number(button.dataset.zoom)); this.remember(); };
    }
    settings.querySelector<HTMLButtonElement>('[data-reset-scale]')!.onclick = () => {
      this.fields.magnification.value = this.defaults.magnification;
      this.fields.fov.value = this.defaults.fov;
      this.applyStyle();
      this.viewer.fitOrbital();
      this.remember();
    };
    this.defaults = this.values();
    this.progress = root.querySelector('[data-cloud-progress]')!;
    const motion=root.querySelector<HTMLButtonElement>('[data-capture-motion]')!;
    motion.hidden=typeof MediaRecorder==='undefined'||typeof HTMLCanvasElement.prototype.captureStream!=='function';
    motion.onclick=()=>void this.captureMotion(motion);
    root.hidden = false;
    settings.addEventListener('input', event => {
      const { name } = event.target as HTMLInputElement;
      if (!this.fields[name] || name === 'cloudCount' || name === 'cloudSeed') return;
      if (name === 'volume') this.start();
      else this.applyStyle();
      this.remember();
    });
    settings.addEventListener('change', event => {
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
      if (field instanceof HTMLInputElement && field.type === 'checkbox') { field.checked = (candidate ?? this.defaults[name]) === 'true'; continue; }
      field.value = typeof candidate === 'string' && candidate.length < 32 ? candidate : this.defaults[name];
      if (!field.value || !field.checkValidity() || field instanceof HTMLSelectElement && field.selectedOptions[0]?.disabled) field.value = this.defaults[name];
    }
    this.applyStyle();
  }

  setOrbital(data: OrbitalData, state: OrbitalSampleState, allowDense: boolean, allowSlice: boolean) {
    this.current = { data, state, allowDense, allowSlice };
    this.captionBase = this.caption.textContent ?? '';
    this.start();
  }

  clear() {
    this.recording?.abort();
    this.releaseVolume();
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
    return (this.volume ? ` · 49³ density volume, threshold ${this.fields.volumeThreshold.value}%` : this.loaded ? ` · cloud seed ${cloudSeed.value}` : '') + (clip.value !== 'off' ? ` · clip ${plane} at ${distance}` : '');
  }

  get showingVolume() { return !!this.volume; }

  get volumeEnabled() { return this.checked('volume') && !!this.current?.allowSlice; }

  setVolume(active: boolean, refresh = true) {
    if (this.checked('volume') === active) return;
    (this.fields.volume as HTMLInputElement).checked = active;
    if (refresh) this.start();
    this.remember();
  }

  setOpacity(value: number) {
    this.volumeOpacity = value;
    this.viewer.setOpacity(value);
    if (this.volume) this.volume.uniforms.opacity.value = value;
    this.viewer.invalidate();
  }

  private checked(name: string) { return (this.fields[name] as HTMLInputElement).checked; }

  get transparentPng() { return (this.fields.transparentPng as HTMLInputElement).checked; }

  private async captureMotion(button: HTMLButtonElement) {
    if(!this.current||this.recording)return;
    const owner=new AbortController();this.recording=owner;button.disabled=true;
    const status=this.root.querySelector<HTMLElement>('[data-motion-status]')!;
    status.hidden=false;status.textContent='Recording the orbital viewport…';
    this.viewer.rotation=true;this.viewer.invalidate();
    try{
      const {captureCanvas}=await import('./canvas-recorder');
      const {video,extension}=await captureCanvas(this.viewer.renderer.domElement,owner.signal);
      if(!owner.signal.aborted){download('qal-orbital.'+extension,video,video.type);status.textContent='Animation exported.';}
    }catch(error){
      status.textContent=owner.signal.aborted?'Animation cancelled.':(error as Error).message;
    }finally{
      this.recording=undefined;button.disabled=false;
      this.viewer.rotation=(document.getElementById('rotate') as HTMLInputElement).checked;this.viewer.invalidate();
    }
  }

  private stop() {
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = undefined;
    this.viewer.endDenseCloud();
    this.loaded = 0;
    this.capacity = 0;
  }

  private updateCaption() {
    if (this.volume || !this.loaded) return;
    const shown = Math.min(this.loaded, Math.ceil(this.capacity * Number(this.fields.fraction.value)));
    const sampleText = this.fields.cloudCount.value === 'auto' ? `Up to ${shown.toLocaleString()} probability samples · adaptive display` : `${shown.toLocaleString()} displayed probability samples`;
    this.caption.textContent = `${sampleText} · seed ${this.fields.cloudSeed.value} · repeated position measurements.`;
  }

  visualStyle(extent: number) {
    const { clip, offset, azimuth, elevation } = this.fields;
    const distance = extent * Number(offset.value) / 100;
    const az = Number(azimuth.value) * Math.PI / 180;
    const el = Number(elevation.value) * Math.PI / 180;
    const normal: [number, number, number] | undefined = clip.value === 'off' ? undefined : clip.value === 'custom'
      ? [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)]
      : [...axes[clip.value as keyof typeof axes]];
    this.root.querySelector<HTMLOutputElement>('[name="clipDistance"]')!.value = `${Number(distance.toPrecision(4))} a₀`;
    return {normal,distance,opacity:this.volumeOpacity,exposure:Number(this.fields.exposure.value),intensity:Number(this.fields.intensity.value)};
  }

  private applyStyle() {
    const { cloudCount, fraction, pointSize, brightness, clip } = this.fields;
    const volume = this.volumeEnabled;
    cloudCount.disabled = !this.current?.allowDense || volume;
    const volumeButton = document.getElementById('volume-mode') as HTMLButtonElement;
    volumeButton.disabled = !this.current?.allowSlice;
    volumeButton.classList.toggle('selected', volume);
    volumeButton.setAttribute('aria-pressed', String(volume));
    for (const mode of ['cloud','surface']) {
      const button = document.getElementById(mode)!;
      const active = !volume && document.getElementById('atomic-scene')!.dataset.atomicMode === mode;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', String(active));
    }
    for (const color of ['phase', 'density']) (document.getElementById(color) as HTMLButtonElement).disabled = volume;
    const dense = !cloudCount.disabled && cloudCount.value !== 'standard';
    for (const field of this.root.querySelectorAll<HTMLElement>('[data-cloud-detail]')) field.hidden = !dense;
    this.root.querySelector<HTMLElement>('[data-clip-offset]')!.hidden = clip.value === 'off';
    this.root.querySelector<HTMLElement>('[data-clip-custom]')!.hidden = clip.value !== 'custom';
    const {normal,distance} = this.visualStyle(this.current?.data.extent_a0 ?? 0);
    this.viewer.setClipping(normal, distance);
    this.viewer.setPointStyle(Number(pointSize.value), Number(brightness.value), Number(fraction.value), true,
      Number(this.fields.softness.value), Number(this.fields.intensity.value), Number(this.fields.exposure.value));
    const { magnification, fov, projection, nuclearScale } = this.fields;
    const fixed = this.checked('fixedScale');
    const frameStyle = [magnification.value, fov.value, fixed, projection.value].join(',');
    if (this.frameStyle !== frameStyle) {
      this.frameStyle = frameStyle;
      this.viewer.setFraming(Number(magnification.value), Number(fov.value), fixed, projection.value);
    }
    document.getElementById('display-scale-value')!.textContent = `${Number(magnification.value).toFixed(2)}×`;
    this.viewer.setSceneDetails(this.checked('grid'), this.checked('axisLabels'), Number(nuclearScale.value));
    const home = document.body.dataset.page === 'home';
    const scene = document.getElementById('atomic-scene')!;
    const readouts = this.checked('overlays');
    for (const [selector, field] of [['#orbital-heading-copy','title'],['#model-badge','annotation'],['#scale-readout','scale'],['#legend','legend'],['.mouse-help','instructions'],['#viewport-caption','statistics']]) {
      scene.querySelector<HTMLElement>(selector)!.hidden = !this.checked(field) || (field === 'legend' && !!this.volume);
    }
    scene.querySelector<HTMLElement>('.scene-readouts')!.hidden = !readouts;
    scene.querySelector<HTMLElement>('.viewport-heading')!.hidden = !readouts || (!this.checked('title') && !this.checked('annotation'));
    scene.querySelector<HTMLElement>('.viewport')!.classList.toggle('scene-pattern', !home && this.checked('pattern'));
    this.updateCaption();
    this.updateSlice(normal, distance);
    this.updateVolume(normal,distance);
  }

  private releaseVolume() {
    this.volumeAbort?.abort();this.volumeAbort=undefined;
    if(this.volume){
      this.viewer.scene.remove(this.volume.mesh);this.volume.dispose();this.volume=undefined;
      document.getElementById('legend')!.hidden=!this.checked('legend');
      this.viewer.orbitals.visible=true;this.caption.textContent=this.captionBase;this.updateCaption();this.viewer.invalidate();
    }
    this.volumeUnavailable=false;
  }

  private updateVolume(normal: [number,number,number] | undefined, distance: number) {
    const current=this.current;
    const enabled=current?.allowSlice && this.checked('volume');
    this.root.querySelector<HTMLElement>('[data-volume-choice]')!.hidden=!current?.allowSlice;
    this.root.querySelector<HTMLElement>('[data-volume-options]')!.hidden=!enabled;
    if(!enabled){this.releaseVolume();return;}
    this.volumePlane=normal?[...normal,distance/(2*current.data.extent_a0)]:[0,0,0,-1];
    const style=()=>{
      if(!this.volume)return;
      this.volume.uniforms.plane.value.set(...this.volumePlane);
      this.volume.uniforms.threshold.value=Number(this.fields.volumeThreshold.value)/100;
      this.volume.uniforms.samples.value=Number(this.fields.volumeSamples.value);
      this.volume.uniforms.opacity.value=this.volumeOpacity;
      this.volume.uniforms.exposure.value=Number(this.fields.exposure.value);
      this.volume.uniforms.intensity.value=Number(this.fields.intensity.value);
      this.viewer.invalidate();
    };
    if(this.volume){style();return;}
    if(this.volumeAbort||this.volumeUnavailable)return;
    const owner=new AbortController();this.volumeAbort=owner;
    const status=this.root.querySelector('[data-volume-state]')!;
    status.textContent='Sampling the 49³ Coulomb density grid…';
    const sample=new Promise<Float32Array>((resolve,reject)=>{
      const worker=new Worker(new URL('../science/orbital-volume.worker.ts',import.meta.url),{type:'module'});
      const cleanup=()=>{worker.terminate();clearTimeout(timer);owner.signal.removeEventListener('abort',cancel);};
      const cancel=()=>{cleanup();reject(new DOMException('Cancelled','AbortError'));};
      const fail=(message:string)=>{cleanup();reject(new Error(message));};
      const timer=setTimeout(()=>fail('The volume calculation exceeded its deadline.'),8000);
      owner.signal.addEventListener('abort',cancel,{once:true});
      worker.onerror=()=>fail('The volume worker could not start.');
      worker.onmessage=({data})=>{
        if(data.error){fail(data.error);return;}
        cleanup();resolve(data.values);
      };
      worker.postMessage({state:current.state,extentA0:current.data.extent_a0,lengthScale:current.data.length_scale_a0});
    });
    void Promise.all([sample,import('./density-volume')]).then(([values,renderer])=>{
      if(owner.signal.aborted||this.volumeAbort!==owner)return;
      this.volume=renderer.densityVolume(values,49);
      this.viewer.scene.add(this.volume.mesh);this.viewer.orbitals.visible=false;
      document.getElementById('legend')!.hidden=true;
      this.caption.textContent='49³ probability density grid · opacity integrates relative density along the view ray.';
      status.textContent=`Sampled peak ${this.volume.peak.toPrecision(4)} a₀⁻³`;
      style();
    }).catch(()=>{
      if(owner.signal.aborted||this.volumeAbort!==owner)return;
      this.volumeUnavailable=true;
      status.textContent='The volume could not be generated. The existing orbital view remains available.';
    }).finally(()=>{if(this.volumeAbort===owner)this.volumeAbort=undefined;});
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
    if (!this.current.allowDense || this.volumeEnabled || cloudCount.value === 'standard' || !cloudSeed.checkValidity()) return;
    const home = document.body.dataset.page === 'home';
    const count = cloudCount.value === 'auto'
      ? (home || matchMedia('(pointer: coarse)').matches ? 50_000 : navigator.hardwareConcurrency >= 8 ? 100_000 : 50_000)
      : Math.min(Number(cloudCount.value), this.maxSamples);
    this.capacity = count;
    this.progress.hidden = false;
    this.progress.textContent = `Sampling ${count.toLocaleString()} points…`;
    // Avoid redrawing an increasingly large cloud after every transfer on software GPUs.
    const previewLimit = Math.min(count, 100_000);
    const failed = (reason: string) => {
      this.stop();
      this.caption.textContent = this.captionBase;
      this.progress.textContent = `${reason} The standard cloud is visible.`;
    };
    try {
      const worker = new Worker(new URL('../static/orbital-cloud.worker.ts', import.meta.url), { type: 'module' });
      this.worker = worker;
      const append = this.viewer.beginDenseCloud(count, previewLimit);
      this.timer = setTimeout(() => failed('Cloud sampling exceeded 20 seconds.'), 20_000);
      worker.onerror = () => failed('The cloud worker could not run.');
      worker.onmessage = ({ data }: MessageEvent<Chunk>) => {
        if (this.worker !== worker) return;
        if ('error' in data) { failed(data.error); return; }
        this.loaded = data.done ? count : Math.min(this.loaded + data.phases.length, previewLimit);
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
