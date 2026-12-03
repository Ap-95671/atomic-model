import type { Species } from '../types';
import type { OrbitalViewer } from '../visualization/viewer';
import { densityVolume } from '../visualization/density-volume';
import { showBohr } from '../visualization/live-bohr';
import { Playback } from '../components/playback';
import { plot } from '../components/plot';
import { esc } from '../components/dom';
import { csv, download } from '../services/export';
import { api } from '../services/api';
import { runtime } from '../services/runtime';
import { completeConfiguration, configurationExtent, configurationQuantile, densityEvaluator, electronCount, inverseReducedMass, orbitalKey, radialConfiguration, shellSwatch, subshellName, type ElectronContribution } from '../science/complete-atom';
import { evolveCoefficients, waveAtIndex, type ComplexCoefficient } from '../science/coherent-state';
import { atomicTimeAs, axialObservables, dipoleZ, ground, normalizeCoefficients, twoS, twoP, threeP, type LiveState, type ProposalCloud } from '../science/live-atom-dynamics';
import { coherentDrive, photonFrequency } from '../science/coherent-drive';
import { opticalBloch } from '../science/optical-bloch';
import { interpolate } from '../static/math';
import { type Transition } from './spectroscopy-state';

export const liveModes = [
  ['configuration','Complete quantum atom'], ['sampling','Live probability cloud'], ['bohr','Historical Bohr model'],
  ['coherent','Coherent evolution'], ['volume','Density volume'], ['photon','Photon interaction'], ['fields','External fields'],
] as const;
type Mode = typeof liveModes[number][0];
const speeds = [.1,.25,.5,1,2,5,10];
const approximation = 'Independent-orbital Coulomb density · Slater screening for many-electron atoms';
const recipes = [
  ['sp','1s + 2p_z',[ground,twoP]],
  ['ss','1s + 2s',[ground,twoS]],
  ['three','1s + 2s + 2p_z',[ground,twoS,twoP]],
  ['beats','Quantum beats · 1s + 2p_z + 3p_z',[ground,twoP,threeP]],
  ['ground','Stationary 1s',[ground]],
] as const;
const budgetChoices = [10000,50000,100000,250000,500000,1000000];
const branches = (preview: boolean) => preview ? liveModes.filter(([m])=>m==='configuration'||m==='sampling'||m==='bohr') : liveModes;
export function liveModeOptions(preview = false) {
  return branches(preview).map(([mode,label])=>`<option value="${mode}">${label}</option>`).join('');
}

export interface LiveVisualStyle {
  normal?: [number,number,number];
  distance: number;
  opacity: number;
  exposure: number;
  intensity: number;
}

interface Hosts {
  config: HTMLElement;
  display: HTMLElement;
  timeline: HTMLElement;
  analysis: HTMLDetailsElement;
  inspector: HTMLElement;
  status: HTMLElement;
  slice: HTMLElement;
}

interface Frame {
  caption: string;
  title: string;
  model: string;
}

interface FieldResult {
  mj:number[];
  lande_shifts_ev:number[];
  stark_shifts_ev:number[];
  mixing_coefficients_2s_2pz:number[][];
  electric_v_per_m:number;
}

export class LiveAtom {
  private atom?: Species;
  private model: ElectronContribution[] = [];
  private visible = new Set<string>();
  private selectionKey = '';
  private extent = 1;
  private range = 1;
  private mode: Mode = 'configuration';
  private preview = false;
  private quality = 100_000;
  private seed = 42;
  private color = 'identity';
  private valenceContrast?: number;
  private rate = 40_000;
  private lifetime = 2.5;
  private sampleWorker?: Worker;
  private worker?: Worker;
  private request?: AbortController;
  private playback?: Playback;
  private timer?: number;
  private deadline?: number;
  private sliceTimer?: number;
  private sliceKey = '';
  private revision = 0;
  private volume?: ReturnType<typeof densityVolume>;
  private sceneActive = false;
  private isPlaying = false;
  private sampleReady = 0;
  private sampleTotal = 0;
  private samplePosition = 0;
  private sampleCapacity = 0;
  private samplePending = false;
  private lastSample = 0;
  private budget = 0;
  private burst = 0;
  private drawSample?: ReturnType<OrbitalViewer['beginDenseCloud']>;
  private setFrame?: (time: number) => void;
  private time = 0;
  private metadata: Record<string,unknown> = {};
  private prepared = false;
  private excited = false;
  private volumeGamma = .61;
  private volumeThreshold = .00025;
  private volumeQuality = 72;
  private sliceEnabled = false;
  private physicalNucleus = false;
  private background = 'default';
  private showNucleus?: boolean;
  private indicator?: (visible: boolean)=>void;
  private showIndicator = true;
  private readonly maxBudget = navigator.hardwareConcurrency >= 8 && !matchMedia('(pointer:coarse)').matches &&
    (((navigator as Navigator & {deviceMemory?:number}).deviceMemory ?? 8) >= 4) ? 1_000_000 : 250_000;

  constructor(private viewer: OrbitalViewer, private hosts: Hosts,
    private report: (frame: Frame) => void,
    private visualStyle: (extent: number) => LiveVisualStyle,
    private reference: () => void,
    private prepare: () => void) {
    this.hosts.analysis.ontoggle = () => { if (this.hosts.analysis.open && this.sceneActive) this.renderAnalysis(); };
  }

  show(atom: Species, prepared: boolean, preview: boolean, mode?: string) {
    this.sceneActive = true;
    const key = JSON.stringify([atom.z,atom.a,atom.charge,atom.electronic.configuration,prepared,atom.electronic.occupancy]);
    if (this.selectionKey !== key || this.preview !== preview) {
      this.atom = atom;
      this.model = completeConfiguration(atom);
      this.visible = new Set(this.model.map(orbitalKey));
      this.selectionKey = key;
      this.prepared = prepared;
      this.preview = preview;
      this.buildConfiguration();
    }
    if (mode && branches(preview).some(([key])=>key===mode)) this.mode = mode as Mode;
    else if (!branches(preview).some(([key])=>key===this.mode)) this.mode = 'configuration';
    this.buildDisplay();
    this.render(true);
  }

  changeMode(mode: string) {
    if (!branches(this.preview).some(([key])=>key===mode) || mode === this.mode) return;
    this.mode = mode as Mode;
    this.buildDisplay();
    this.render(false);
  }

  get selectedMode() { return this.mode; }
  get ready() { return this.sceneActive && !!this.atom; }

  private selected() { return this.model.filter(state=>this.visible.has(orbitalKey(state))); }
  private find<T extends HTMLElement>(root: HTMLElement, selector: string) { return root.querySelector<T>(selector)!; }
  private buildConfiguration() {
    const atom = this.atom!;
    const panels = [...new Set(this.model.map(s=>s.n))].map(n=>{
      const shell = this.model.filter(s=>s.n===n);
      const entries = [...new Set(shell.map(subshellName))].map(name=>{
        const orbitals = shell.filter(s=>subshellName(s)===name);
        return `<div class="live-subshell"><label><input type="checkbox" data-live-subshell="${name}" checked><span class="live-swatch" style="--swatch:${shellSwatch(n,orbitals[0].l)}"></span>${name}<sup>${electronCount(orbitals)}</sup></label>
        <div class="live-orbital-boxes">${orbitals.map(state=>`<button type="button" data-live-orbital="${orbitalKey(state)}" aria-pressed="true" aria-label="${name}, basis index ${state.m}, ${state.occupancy} electrons" title="${name} · index ${state.m} · ${state.occupancy} e⁻ · Shift-click to isolate">${state.spins.map(spin=>spin>0?'↑':'↓').join('')}<small>${state.m}</small></button>`).join('')}</div></div>`;
      }).join('');
      return `<details ${shell.some(s=>s.valence)||this.model.length<7?'open':''}><summary>Shell ${n} <span>${electronCount(shell)} e⁻</span></summary><div class="live-shell-controls"><button data-live-shell="${n}" type="button">Isolate shell</button><label><input type="checkbox" data-live-shell-visible="${n}" checked> Show shell</label></div>${entries}</details>`;
    }).join('');
    this.hosts.config.innerHTML = `<div class="section-heading"><span>Electronic configuration</span></div>
      <p class="live-config-string">${esc(atom.electronic.text)}</p>
      <p class="subtle">${esc(atom.electronic.status)}</p>
      <div class="live-filter-buttons"><button type="button" data-live-filter="all">All occupied</button><button type="button" data-live-filter="core">Core only</button><button type="button" data-live-filter="valence">Valence only</button><button type="button" data-live-filter="none">Nucleus only</button></div>
      <p data-live-count class="live-number" role="status"></p>
      <div class="live-shell-tree">${panels}</div>
      <p class="subtle">Visibility changes the rendered contributions. Ion charge and preparation change the configured occupancy.</p>
      <div class="live-filter-buttons"><button type="button" data-live-ground>Reference state</button><button type="button" data-live-prepare>Prepare configuration</button><button type="button" data-live-compare>Compare ion</button></div>
      <div data-live-ion-comparison></div>`;
    this.hosts.config.onclick=event=>{
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!button) return;
      if (button.hasAttribute('data-live-ground')) { this.reference(); return; }
      if (button.hasAttribute('data-live-prepare')) { this.prepare(); return; }
      if (button.hasAttribute('data-live-compare')) { void this.compareIon(); return; }
      if (button.dataset.liveFilter) {
        const filter = button.dataset.liveFilter;
        this.visible = new Set(this.model.filter(s=>filter==='all'||filter==='core'&&!s.valence||filter==='valence'&&s.valence).map(orbitalKey));
      } else if (button.dataset.liveShell) {
        this.visible = new Set(this.model.filter(s=>s.n===Number(button.dataset.liveShell)).map(orbitalKey));
      } else if (button.dataset.liveOrbital) {
        const key = button.dataset.liveOrbital;
        if (event.shiftKey) this.visible = new Set([key]);
        else if (this.visible.has(key)) this.visible.delete(key);
        else this.visible.add(key);
      } else return;
      this.refreshSelection();
    };
    this.hosts.config.onchange=event=>{
      const input = event.target as HTMLInputElement;
      const states = this.model.filter(s=>input.dataset.liveSubshell===subshellName(s)||Number(input.dataset.liveShellVisible)===s.n);
      if (!states.length) return;
      for (const state of states) {
        if(input.checked) this.visible.add(orbitalKey(state));
        else this.visible.delete(orbitalKey(state));
      }
      this.refreshSelection();
    };
    this.syncConfiguration();
  }

  private refreshSelection() {
    this.syncConfiguration();
    if (['configuration','sampling','bohr','volume'].includes(this.mode)) this.render(true);
  }

  private syncConfiguration() {
    const selected = this.selected();
    const count = electronCount(selected);
    this.find(this.hosts.config,'[data-live-count]').textContent = `${count} displayed / ${this.atom!.electrons} configured e⁻`;
    for (const button of this.hosts.config.querySelectorAll<HTMLButtonElement>('[data-live-orbital]')) {
      button.setAttribute('aria-pressed',String(this.visible.has(button.dataset.liveOrbital!)));
    }
    for (const field of this.hosts.config.querySelectorAll<HTMLInputElement>('[data-live-subshell],[data-live-shell-visible]')) {
      const belongs = (s: ElectronContribution)=>field.dataset.liveSubshell===subshellName(s)||Number(field.dataset.liveShellVisible)===s.n;
      const total = this.model.filter(belongs).length, shown = selected.filter(belongs).length;
      field.checked = shown > 0;
      field.indeterminate = shown > 0 && shown < total;
    }
  }

  private async compareIon() {
    const atom = this.atom!;
    const panel = this.find(this.hosts.config,'[data-live-ion-comparison]');
    panel.textContent = 'Loading reference configurations…';
    try {
      const other = await api<Species>(`/api/species?z=${atom.z}&a=${atom.a}&charge=${atom.charge===0?1:0}`);
      const neutral = atom.charge===0 ? atom : other;
      const ion = atom.charge===0 ? other : atom;
      panel.innerHTML = `<dl class="live-comparison"><dt>Neutral · ${neutral.electrons} e⁻</dt><dd>${esc(neutral.electronic.text)}</dd><dt>Charge ${ion.charge>0?'+':''}${ion.charge} · ${ion.electrons} e⁻</dt><dd>${esc(ion.electronic.text)}</dd></dl>`;
    } catch(error) { panel.textContent=(error as Error).message; }
  }

  private buildDisplay() {
    if (!this.ready) return;
    const settings = this.hosts.display;
    const samples = this.mode==='sampling';
    const cloud = samples || this.mode==='configuration';
    const select = (key: string,label: string,values: readonly (string|number)[],current: string|number) =>
      `<label>${label}<select data-live-setting="${key}">${values.map(value=>`<option value="${value}" ${String(value)===String(current)?'selected':''}>${typeof value==='number'?value.toLocaleString():value}</option>`).join('')}</select></label>`;
    settings.innerHTML = `<details class="settings-group" open><summary>Live Atom settings</summary>
      ${cloud?select('quality','Total sample budget',budgetChoices.filter(v=>v<=this.maxBudget),this.quality):''}
      ${cloud?select('color','Color by',['identity','density'],this.color)
        +select('valenceContrast','Visual valence contrast',[1,2,3,4,6],this.currentContrast()):''}
      ${(cloud || this.mode==='coherent')?`<label>Random seed<input type="number" data-live-setting="seed" min="0" max="4294967295" step="1" value="${this.seed}"></label>`:''}
      ${samples?select('rate','Sample rate / second',[10000,20000,40000,80000,160000,320000],this.rate)+select('lifetime','Sample lifetime / s',[.5,1,2,2.5,5,10],this.lifetime):''}
      ${this.mode==='volume'?`<label>Threshold / % of sampled peak<input type="number" data-live-setting="threshold" min="0" max="25" step=".001" value="${this.volumeThreshold*100}"></label>
        <label>Transfer exponent<input type="range" data-live-setting="gamma" min=".1" max="2" step=".05" value="${this.volumeGamma}"></label>
        ${select('volumeQuality','Volume ray samples',[40,72,112],this.volumeQuality)}
        <label class="toggle-row">Cross-section<input type="checkbox" data-live-setting="slice" ${this.sliceEnabled?'checked':''}></label>`:''}
      <label class="toggle-row">Show live nucleus<input type="checkbox" data-live-setting="nucleus" ${(this.showNucleus??this.mode==='bohr')?'checked':''}></label>
      ${this.mode==='photon'||this.mode==='fields'?`<label class="toggle-row">Show schematic direction<input type="checkbox" data-live-setting="indicator" ${this.showIndicator?'checked':''}></label>`:''}
      ${select('background','Observation background',['default','black','charcoal'],this.background)}
      ${select('nucleusScale','Nucleus representation',['Illustrative','Indicative physical radius'],this.physicalNucleus?'Indicative physical radius':'Illustrative')}
      <p class="settings-note">The illustrative nucleus is enlarged. The physical marker uses an approximate nuclear radius at the atom’s common physical scale.</p>
      </details>`;
    settings.oninput=event=>{
      const field=event.target as HTMLInputElement;
      switch(field.dataset.liveSetting) {
        case 'gamma': this.volumeGamma=Number(field.value); this.style(); break;
        case 'threshold': if(field.validity.valid) { this.volumeThreshold=Number(field.value)/100; this.style(); } break;
      }
    };
    settings.onchange=event=>{
      const field=event.target as HTMLInputElement;
      switch(field.dataset.liveSetting) {
        case 'quality': this.quality=Number(field.value); this.render(false); break;
        case 'color': this.color=field.value; this.viewer.setDenseColor(this.color==='identity'?2:0); this.setFrame?.(this.time); break;
        case 'valenceContrast': this.valenceContrast=Number(field.value);this.viewer.setValenceContrast(this.currentContrast());break;
        case 'seed': if(field.validity.valid) {this.seed=Number(field.value);this.render(false);} break;
        case 'rate': this.rate=Number(field.value); this.render(false); break;
        case 'lifetime': this.lifetime=Number(field.value); this.render(false); break;
        case 'volumeQuality': this.volumeQuality=Number(field.value);this.style();break;
        case 'nucleus': this.showNucleus=field.checked;this.style();break;
        case 'indicator': this.showIndicator=field.checked;this.indicator?.(this.showIndicator);break;
        case 'nucleusScale': this.physicalNucleus=field.value!=='Illustrative';this.style();break;
        case 'background': this.background=field.value;this.style();break;
        case 'slice': this.sliceEnabled=field.checked;this.style();break;
      }
    };
  }

  private render(frame: boolean) {
    if (!this.atom) return;
    this.cancel();
    this.hosts.slice.hidden = true;
    this.metadata = {};
    this.hosts.status.textContent = '';
    this.hosts.timeline.replaceChildren();
    this.hosts.timeline.hidden = true;
    const selected = this.selected();
    this.extent = configurationExtent(this.model) || 1;
    // Isolation fits the selected component while preserving its exported physical coordinates.
    const isCloud=this.mode==='configuration'||this.mode==='sampling';
    this.range=selected.length ? (isCloud?configurationQuantile(selected,.99):configurationExtent(selected)) : this.extent;
    if (!this.model.length) this.range = 1;
    this.viewer.beginLiveScene(this.atom,this.range,frame,this.mode==='volume'||this.mode==='bohr'||selected.some(s=>s.l>0));
    this.applyNucleus();
    this.style();
    const represented = electronCount(selected);
    const model = this.atom.one_electron?'NONRELATIVISTIC COULOMB MODEL':'OCCUPANCY-WEIGHTED · SCREENED COULOMB';
    const tag = this.prepared?'Prepared configuration':'Reference occupancy';
    this.report({title:branches(this.preview).find(([key])=>key===this.mode)?.[1]??'Live Atom',model,
      caption:`${tag} · ${represented} visible / ${this.atom.electrons} configured e⁻ · ${isCloud?'99% radial fit':'Physical frame reference'} ${this.range.toPrecision(4)} a₀${isCloud&&this.currentContrast()>1?' · valence display emphasis':''}`});
    if (this.mode==='coherent') this.coherentPanel();
    else if (this.mode==='photon') this.photonPanel();
    else if (this.mode==='fields') this.fieldsPanel();
    else if (!selected.length) {
      this.hosts.status.textContent = this.atom.electronic.configuration ? 'No electronic contributions selected.' : this.atom.electronic.status;
    } else if (this.mode==='bohr') this.bohr(selected);
    else if (this.mode==='volume') this.startVolume(selected);
    else this.startSamples(selected);
    this.renderInspector();
    if (this.hosts.analysis.open) this.renderAnalysis();
  }

  private applyNucleus() {
    if (!this.atom) return;
    const isolate=this.visible.size===0 && !!this.atom.electronic.configuration;
    this.viewer.nucleus.visible=isolate||(this.showNucleus??this.mode==='bohr');
    if (this.physicalNucleus && this.mode!=='bohr') {
      const radius = 1.2 * Math.cbrt(this.atom.a) / 52917.7210544;
      this.viewer.approximateNucleusScale(radius,this.range);
    } else {
      const field=document.querySelector<HTMLInputElement>('[name="nuclearScale"]');
      this.viewer.nucleus.scale.setScalar(Number(field?.value??1));
    }
    this.viewer.invalidate();
  }

  style() {
    if (!this.sceneActive) return;
    const style=this.visualStyle(this.range);
    this.viewer.setClipping(style.normal,style.distance);
    const viewport=this.viewer.renderer.domElement.parentElement!;
    viewport.style.backgroundColor=this.background==='default'?'':this.background==='black'?'#000':'#1e1e22';
    if (this.volume) {
      this.volume.uniforms.plane.value.set(...(style.normal??[0,0,0]),style.normal?style.distance/(2*this.range):-1);
      this.volume.uniforms.samples.value=this.volumeQuality;
      this.volume.uniforms.threshold.value=this.volumeThreshold;
      this.volume.uniforms.opacity.value=style.opacity;
      this.volume.uniforms.exposure.value=style.exposure;
      this.volume.uniforms.intensity.value=style.intensity;
      this.volume.uniforms.gamma.value=this.volumeGamma;
    }
    this.applyNucleus();
    const sliceKey=this.mode==='volume'&&this.sliceEnabled?JSON.stringify([this.revision,style.normal,style.distance]):'';
    if (sliceKey!==this.sliceKey) {
      this.sliceKey=sliceKey;
      window.clearTimeout(this.sliceTimer);
      if(sliceKey) this.sliceTimer=window.setTimeout(()=>this.drawSlice(style),100);
      else this.hosts.slice.hidden=true;
    }
  }

  private drawSlice({normal=[0,0,1],distance}: LiveVisualStyle) {
    const figure=this.hosts.slice, canvas=this.find<HTMLCanvasElement>(figure,'canvas'), context=canvas.getContext('2d')!;
    const density=densityEvaluator(this.selected());
    const size=73, image=context.createImageData(size,size), values=new Float32Array(size*size);
    canvas.width=canvas.height=size;
    // A perpendicular unit basis in the physical clipping plane.
    const [nx,ny,nz]=normal, length=Math.hypot(nx,ny);
    const u = length>1e-8 ? [-ny/length,nx/length,0] : [1,0,0];
    const v = [ny*u[2]-nz*u[1],nz*u[0]-nx*u[2],nx*u[1]-ny*u[0]];
    let peak=0;
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){
      const a=(2*x/(size-1)-1)*this.range,b=(1-2*y/(size-1))*this.range;
      const value=density(nx*distance+u[0]*a+v[0]*b,ny*distance+u[1]*a+v[1]*b,nz*distance+u[2]*a+v[2]*b);
      values[y*size+x]=value;
      peak=Math.max(peak,value);
    }
    for(let i=0;i<values.length;i++){
      const t=peak?Math.log1p(1e4*values[i]/peak)/Math.log1p(1e4):0;
      image.data.set([12+65*t,12+177*t,17+219*t,255],i*4);
    }
    context.putImageData(image,0,0);
    this.find(figure,'figcaption').textContent=`Electron-number density cross-section · offset ${distance.toPrecision(3)} a₀ · log display · peak ${peak.toPrecision(4)} a₀⁻³`;
    figure.hidden=false;
  }

  private bohr(states: ElectronContribution[]) {
    const populations = [...new Set(states.map(s=>s.n))].map(n=>[n,electronCount(states.filter(s=>s.n===n))] as [number,number]);
    this.excited=false;
    const draw=showBohr(this.viewer,populations);
    this.report({title:'Bohr model',model:'HISTORICAL · SCHEMATIC PATHS',caption:populations.map(([n,count])=>`n=${n} · ${count} e⁻`).join('   /   ')});
    this.hosts.timeline.hidden=false;
    this.hosts.timeline.innerHTML=`<div data-live-player></div>${this.atom?.one_electron&&populations[0]?.[0]===1?`<button type="button" data-bohr-excite>Demonstrate excitation</button>`:''}`;
    this.playback=new Playback(this.find(this.hosts.timeline,'[data-live-player]'),30,1,t=>{this.time=t;draw(t,this.excited);},'Presentation seconds',false,{step:.1,loop:true,redrawMs:20,speedOptions:speeds});
    const button=this.hosts.timeline.querySelector<HTMLButtonElement>('[data-bohr-excite]');
    if(button) button.onclick=()=>{ this.excited=!this.excited;button.textContent=this.excited?'Demonstrate de-excitation':'Demonstrate excitation';draw(this.time,this.excited); };
  }

  private currentContrast() { return this.valenceContrast ?? (this.atom!.electrons>18?4:1); }

  private startSamples(states: ElectronContribution[]) {
    const sampling=this.mode==='sampling';
    const limit=this.preview?35_000:this.quality;
    this.sampleCapacity=sampling ? Math.max(1,Math.min(limit,Math.round(this.rate*this.lifetime))) : limit;
    this.sampleReady=this.samplePosition=this.sampleTotal=0;
    this.samplePending=false;
    this.lastSample=performance.now();
    this.budget=0;
    this.burst=0;
    this.drawSample=this.viewer.beginDenseCloud(this.sampleCapacity);
    this.viewer.setDenseColor(this.color==='identity'?2:0);
    this.viewer.setValenceContrast(this.currentContrast());
    const worker=new Worker(new URL('../science/live-atom.worker.ts',import.meta.url),{type:'module'});
    this.sampleWorker=worker;
    this.metadata={seed:this.seed,sampleBudget:this.sampleCapacity,ratePerSecond:sampling?this.rate:null,lifetimeSeconds:sampling?this.sampleCapacity/this.rate:null};
    this.hosts.status.textContent=sampling?'Ready to sample repeated measurements.':`Sampling ${electronCount(states)} electron contributions…`;
    worker.postMessage({kind:'start',states,seed:this.seed});
    worker.onerror=()=>this.fail('The complete-cloud worker could not start.');
    worker.onmessage=({data}:MessageEvent<{positions:Float32Array;colors:Float32Array;error?:string}>)=>{
      if (this.sampleWorker!==worker) return;
      this.samplePending = false;
      window.clearTimeout(this.deadline);
      if(data.error){this.fail(data.error);return;}
      const count=data.colors.length;
      this.drawSample?.(data.positions,data.colors,this.samplePosition);
      this.samplePosition=(this.samplePosition+count)%this.sampleCapacity;
      this.sampleReady=Math.min(this.sampleCapacity,this.sampleReady+count);
      this.sampleTotal+=count;
      const tally=`${this.sampleReady.toLocaleString()} shown · ${this.sampleTotal.toLocaleString()} sampled`;
      this.metadata={seed:this.seed,sampleBudget:this.sampleCapacity,ratePerSecond:sampling?this.rate:null,lifetimeSeconds:sampling?this.sampleCapacity/this.rate:null};
    this.hosts.status.textContent=sampling?tally:this.sampleReady===this.sampleCapacity?`${this.sampleReady.toLocaleString()} probability samples ready · seed ${this.seed}`:tally;
      if(!sampling&&this.sampleReady<this.sampleCapacity) this.requestSamples(32768);
      else if(!sampling) {worker.terminate();this.sampleWorker=undefined;}
      else this.find(this.hosts.timeline,'[data-sample-time]').textContent=`${(this.sampleTotal/this.rate).toFixed(2)} s of sampling`;
    };
    if (!sampling) { this.requestSamples(32768); return; }
    this.hosts.timeline.hidden=false;
    this.hosts.timeline.innerHTML=`<div class="live-sampling-playback"><button type="button" data-sample-play>Play</button><button type="button" data-sample-restart>Restart</button><button type="button" data-sample-step>Step</button><label>Playback speed<select data-sample-speed>${speeds.map(speed=>`<option value="${speed}" ${speed===1?'selected':''}>${speed}×</option>`).join('')}</select></label><output data-sample-time>0.00 s of sampling</output></div>`;
    const play=this.find<HTMLButtonElement>(this.hosts.timeline,'[data-sample-play]');
    play.onclick=()=>{
      this.isPlaying=!this.isPlaying;
      play.textContent=this.isPlaying?'Pause':'Play';
      if(this.isPlaying) {this.lastSample=performance.now();this.tickSamples();}
      else window.clearTimeout(this.timer);
    };
    this.find<HTMLButtonElement>(this.hosts.timeline,'[data-sample-step]').onclick=()=>{
      this.isPlaying=false;
      play.textContent='Play';
      window.clearTimeout(this.timer);
      this.requestSamples(Math.round(this.rate*.075));
    };
    this.find<HTMLButtonElement>(this.hosts.timeline,'[data-sample-restart]').onclick=()=>this.render(false);
  }

  private requestSamples(count: number) {
    if (this.samplePending || !this.sampleWorker) return;
    const batch=Math.min(count,32768,this.sampleCapacity-this.samplePosition);
    if (batch<1) return;
    this.samplePending=true;
    this.sampleWorker.postMessage({kind:'samples',count:batch});
    this.deadline=window.setTimeout(()=>this.fail('Complete-cloud sampling exceeded its time limit.'),10000);
  }

  private tickSamples = () => {
    if(!this.isPlaying) return;
    const now=performance.now();
    if(!document.hidden && this.viewer.renderVisible) {
      const speed=Number(this.find<HTMLSelectElement>(this.hosts.timeline,'[data-sample-speed]').value);
      this.budget=Math.min(65536,this.budget+Math.min(.2,(now-this.lastSample)/1000)*this.rate*speed);
      if (!this.samplePending && this.budget>0) {
        this.burst=Math.min(Math.floor(this.budget),32768,this.sampleCapacity-this.samplePosition);
        this.budget-=this.burst;
        this.requestSamples(this.burst);
      }
    }
    this.lastSample=now;
    this.timer=window.setTimeout(this.tickSamples,50);
  };

  private startVolume(states: ElectronContribution[]) {
    const size=this.preview?25:49;
    this.hosts.status.textContent=`Evaluating all visible contributions on a ${size}³ grid…`;
    this.compute<{values:Float32Array}>({kind:'volume',states,extent:this.range,size},result=>{
      this.volume=densityVolume(result.values,size,.3);
      this.viewer.scene.add(this.volume.mesh);
      this.style();
      this.hosts.status.textContent=`${size}³ ray-marched density · grid peak ${this.volume.peak.toPrecision(4)} a₀⁻³`;
    });
  }

  private timeline(max: number, label: string, draw: (time: number)=>void, options: { loop?: boolean } = {}) {
    this.hosts.timeline.hidden=false;
    this.time=0;
    this.setFrame=draw;
    this.playback=new Playback(this.hosts.timeline,max,max/10,t=>{this.time=t;draw(t);},label,false,{step:max/100,loop:options.loop,speedOptions:speeds});
  }

  private oneElectron(tool: string) {
    if (this.atom?.one_electron && this.atom.z===1) return true;
    this.hosts.status.textContent=`${tool} is available for one-electron hydrogen. Select hydrogen or use the complete density for this species.`;
    return false;
  }

  private coherentPanel() {
    if (!this.oneElectron('Coherent evolution')) return;
    const host=this.hosts.status;
    host.innerHTML=`<div class="live-inline-controls"><label>Prepared states<select data-coherent-basis>${recipes.map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select></label>
      <label>Real coefficients<input data-coherent-real value="1,1" aria-label="Real coefficients"></label><label>Imaginary coefficients<input data-coherent-imag value="0,0" aria-label="Imaginary coefficients"></label>
      <label>Wavefunction view<select data-coherent-color><option value="phase">Phase + density</option><option value="density">Density</option><option value="amplitude">Amplitude</option></select></label>
      <button data-coherent-run type="button">Prepare state</button><span data-coherent-value></span></div>`;
    const recipe=this.find<HTMLSelectElement>(host,'[data-coherent-basis]');
    const re=this.find<HTMLInputElement>(host,'[data-coherent-real]'), im=this.find<HTMLInputElement>(host,'[data-coherent-imag]');
    const color=this.find<HTMLSelectElement>(host,'[data-coherent-color]');
    const metrics=this.find(host,'[data-coherent-value]');
    const run=()=>{
      const states=[...recipes.find(([key])=>key===recipe.value)![2]];
      const numberList=(field: HTMLInputElement)=>field.value.split(',').map(v=>v.trim()?Number(v):NaN);
      const a=numberList(re), b=numberList(im);
      try {
        if(a.length!==states.length || b.length!==states.length) throw new Error('The coefficient lists must match the selected basis.');
        const initial=normalizeCoefficients(a.map((real,i)=>({real,imag:b[i]})));
        this.beginTimeRequest();
        const mu=1/inverseReducedMass(this.atom!);
        const energies=states.map(s=>-mu/(2*s.n*s.n));
        const frequencies=energies.flatMap((e,i)=>energies.slice(i+1).map(other=>Math.abs(e-other))).filter(v=>v>0);
        const period=frequencies.length?2*Math.PI/Math.min(...frequencies):16;
        const end=period*atomicTimeAs;
        this.metadata={states,initial,energies,positionUnit:'a0',timeUnit:'as',columns:['time_as','mean_z_a0','density_at_z1_a0_minus3','amplitude_at_z1_a0_minus3_over_2','phase_at_z1_rad','axial_current_at_z1_au'],timeWindowAs:end};
        metrics.textContent='Preparing the display basis…';
        this.makeProposal(states,(data,display)=>{
          const paint=(t: number)=>{
            const coefficients=evolveCoefficients(initial,energies,t/atomicTimeAs);
            display(coefficients,color.value,false);
            const populations=coefficients.map(c=>c.real**2+c.imag**2);
            const mean=dipoleZ(coefficients,data.matrix);
            const axial=axialObservables(states,inverseReducedMass(this.atom!),coefficients,1);
            metrics.textContent=`⟨z⟩ ${mean.toFixed(4)} a₀ · d_z ${(-mean).toFixed(4)} e a₀ · P ${populations.map(v=>v.toFixed(3)).join(' / ')} · j_z(1 a₀) ${axial.current.toExponential(2)} a.u.`;
          };
          this.metadata={...this.metadata, expectation:Array.from({length:201},(_,i)=>{
            const t=end*i/200;
            const coeff=evolveCoefficients(initial,energies,t/atomicTimeAs);
            const axial=axialObservables(states,inverseReducedMass(this.atom!),coeff,1);
            return [t,dipoleZ(coeff,data.matrix),axial.density,axial.amplitude,axial.phase,axial.current];
          })};
          this.timeline(end,'Physical time / as',paint,{loop:true});
          if(this.hosts.analysis.open) this.renderAnalysis();
        });
      } catch(error) { metrics.textContent=(error as Error).message; }
    };
    recipe.onchange=()=>{
      const count=recipes.find(([key])=>key===recipe.value)![2].length;
      re.value=Array(count).fill('1').join(',');
      im.value=Array(count).fill('0').join(',');
      run();
    };
    color.onchange=()=>this.setFrame?.(this.time);
    this.find<HTMLButtonElement>(host,'[data-coherent-run]').onclick=run;
    run();
  }

  private beginTimeRequest() {
    this.cancel();
    this.hosts.timeline.replaceChildren();
    this.hosts.timeline.hidden=true;
    this.metadata={};
    this.viewer.beginLiveScene(this.atom!,this.range,false);
    this.style();
  }

  private makeProposal(states: LiveState[], complete: (data: ProposalCloud, paint: (coeff: ComplexCoefficient[], mode:string, incoherent: boolean)=>void)=>void) {
    this.compute<ProposalCloud>({kind:'proposal',states,scale:inverseReducedMass(this.atom!),count:this.preview?12_000:52_000,seed:this.seed},data=>{
      this.range=data.extent;
      this.viewer.beginLiveScene(this.atom!,this.range,true,states.some(state=>state.l>0));
      this.style();
      const write=this.viewer.beginLiveWeighted(data.positions);
      const weights=new Float32Array(data.proposal.length), phases=new Float32Array(weights.length);
      const paint = (coeff: ComplexCoefficient[], mode: string, incoherent: boolean)=>{
        for(let i=0;i<weights.length;i++){
          const q=data.proposal[i];
          if(q<=0){weights[i]=0;continue;}
          if (incoherent) {
            let value=0;
            for(let j=0;j<coeff.length;j++) value+=(coeff[j].real**2+coeff[j].imag**2)*(data.real[j][i]**2+data.imag[j][i]**2);
            weights[i]=value/(states.length*q);
          } else {
            const value=waveAtIndex(data.real,data.imag,coeff,i);
            const weight=Math.min(1,value.density/(states.length*q));
            weights[i]=mode==='amplitude'?Math.sqrt(weight):weight;
            phases[i]=value.phase;
          }
        }
        write(weights,phases,mode==='phase'&&!incoherent);
      };
      complete(data,paint);
    });
  }

  private photonPanel() {
    if (!this.oneElectron('Photon interaction')) return;
    const host=this.hosts.status;
    host.innerHTML=`<form class="live-inline-controls" data-photon-form>
      <label>Preparation<select name="preparation"><option value="lower">1s · absorption</option><option value="upper">2p · stimulated emission</option><option value="decay">2p · spontaneous decay model</option></select></label>
      <label>Final magnetic component<select name="m"><option value="0">2p_z · m=0</option><option value="1">2p · m=+1</option><option value="-1">2p · m=−1</option></select></label>
      <label>Polarization<select name="q"><option value="0">π</option><option value="1">σ⁺</option><option value="-1">σ⁻</option></select></label>
      <label>Field / V m⁻¹<input name="field" type="number" min="0" max="1000000" value="53000" required></label>
      <label>Laser input<select name="tuning"><option value="detuning">Detuning / GHz</option><option value="wavelength">Wavelength / nm</option><option value="frequency">Frequency / THz</option><option value="energy">Photon energy / eV</option></select></label>
      <label>Laser value<input name="detuning" type="number" step="any" value="0" required></label>
      <label>Duration / ns<input name="duration" type="number" min=".001" max="1000" step=".001" value="1" required></label>
      <label>Decay rate / ns⁻¹<input name="gamma" type="number" min="0" max="20" step=".001" value=".626" required></label>
      <button type="submit">Calculate pulse</button><span data-photon-value></span>
      </form>`;
    const form=this.find<HTMLFormElement>(host,'form'), metrics=this.find(host,'[data-photon-value]');
    let resonance: Transition | undefined;
    this.find<HTMLSelectElement>(form,'[name="tuning"]').onchange=event=>{
      if (!resonance) return;
      const field=this.find<HTMLInputElement>(form,'[name="detuning"]');
      const unit=(event.target as HTMLSelectElement).value;
      field.value=String(unit==='wavelength'?resonance.wavelength_nm:unit==='frequency'?resonance.frequency_hz/1e12:unit==='energy'?resonance.delta_ev:0);
    };
    const run=async()=>{
      if (!form.reportValidity()) return;
      this.beginTimeRequest();
      const owner=new AbortController();this.request=owner;
      const values=new FormData(form);
      const component=Number(values.get('m')), q=String(values.get('q')), preparation=String(values.get('preparation'));
      const upper={...twoP,m:component};
      const decay=preparation==='decay';
      const atom=this.atom!;
      const query=new URLSearchParams({z:String(atom.z),a:String(atom.a),charge:String(atom.charge),i_n:'1',i_l:'0',i_m:'0',f_n:'2',f_l:'1',f_m:String(component),polarization:({'0':'pi','1':'sigma+','-1':'sigma-'}[decay?String(component):q]??'pi')});
      metrics.textContent='Evaluating the selected dipole component…';
      try {
        const {transition}=await api<{transition:Transition}>(`/api/spectroscopy?${query}`,owner.signal);
        if(owner.signal.aborted) return;
        resonance=transition;
        const laserHz=photonFrequency(Number(values.get('detuning')),String(values.get('tuning')),transition.frequency_hz);
        const deltaGHz=decay?0:(laserHz-transition.frequency_hz)/1e9;
        const result=coherentDrive({transitionHz:transition.frequency_hz,dipoleSquaredA0:transition.allowed?transition.dipole_squared_a0:0,
          fieldVPerM:decay?0:Number(values.get('field')),durationNs:Number(values.get('duration')),detuningGHz:deltaGHz,preparation:preparation==='lower'?'lower':'upper'});
        const open=decay?opticalBloch(0,0,result.durationNs,true,Number(values.get('gamma')),0):null;
        const time=open?.timeNs??result.timeNs, upperPopulation=open?.upperPopulation??result.upperPopulation;
        const threshold=transition.delta_ev*(preparation==='lower'?4/3:1/3);
        const optical = `${result.laserNm.toFixed(5)} nm · ${result.photonEv.toFixed(5)} eV · ${result.laserHz.toExponential(5)} Hz · ${result.laserNm<380?'UV':result.laserNm<=750?'visible':'IR'}`;
        this.metadata={model:result.model,transition,thresholdEv:threshold,optical,result,open};
        this.report({title:'Photon interaction',model:decay?'MARKOVIAN RADIATIVE-RATE MODEL':'HYDROGEN · TWO-STATE OPTICAL DRIVE',caption:
          decay?`Emitted line ${transition.wavelength_nm.toFixed(5)} nm · upper-state decay rate · incoherent spatial populations`:
          `Incident ${optical} · population-weighted spatial view · drive relative to resonance`});

        this.makeProposal([ground,upper],(_data,display)=>{
          if (!decay) {
            this.indicator=this.viewer.addLiveIndicator(q==='0'?[1,0,0]:[0,0,1],0xeaa876);
            this.indicator(this.showIndicator);
          }
          this.timeline(result.durationNs,'Physical time / ns',t=>{
            const p=interpolate(time,upperPopulation,t);
            display([{real:Math.sqrt(1-p),imag:0},{real:Math.sqrt(p),imag:0}],'density',true);
            metrics.textContent=`P(2p) ${(p*100).toFixed(2)}% · ${transition.allowed?'E1 allowed':'E1 forbidden'} · ${decay?'Radiative-rate demonstration':optical}`;
          });
          if (this.hosts.analysis.open) this.renderAnalysis();
        });
      } catch(error){if(!owner.signal.aborted)metrics.textContent=(error as Error).message;}
    };
    form.onsubmit=event=>{event.preventDefault();void run();};
    void run();
  }

  private fieldsPanel() {
    if (!this.oneElectron('External fields')) return;
    if (this.atom?.a!==1) {
      this.hosts.status.textContent='The weak-field solver is calibrated for ordinary hydrogen (hydrogen-1).';
      return;
    }
    if (runtime.static_demo) {
      this.hosts.status.textContent='The validated Stark and Zeeman solvers require the full local Python application.';
      return;
    }
    const host=this.hosts.status;
    host.innerHTML=`<form class="live-inline-controls">
      <label>Field model<select name="kind"><option value="stark">Stark · electric along z</option><option value="zeeman">Zeeman · magnetic along z</option></select></label>
      <label>Electric / a.u.<input name="electric" type="number" min="-.00001" max=".00001" step=".0000001" value=".000003" required></label>
      <label>Magnetic / T<input name="magnetic" type="number" min="0" max=".05" step=".001" value=".01" required></label>
      <label>Branch<select name="index"><option value="0">Lower Stark branch</option><option value="1">Upper Stark branch</option></select></label>
      <button type="submit">Calculate field response</button><span data-field-value></span></form>`;
    const form=this.find<HTMLFormElement>(host,'form'), metrics=this.find(host,'[data-field-value]');
    const run=async()=>{
      if(!form.reportValidity()) return;
      this.beginTimeRequest();
      const owner=new AbortController();this.request=owner;
      const values=new FormData(form), stark=values.get('kind')==='stark';
      const query=new URLSearchParams({electric:stark?String(values.get('electric')):'0',magnetic:stark?'0':String(values.get('magnetic')),l:'1',j:'1.5'});
      metrics.textContent='Calculating the weak-field model…';
      try{
        const response=await api<FieldResult>(`/api/fields?${query}`,owner.signal);
        if(owner.signal.aborted) return;
        const zero=Number(query.get('electric'))===0;
        const basis=stark?[twoS,twoP]:[twoP];
        const coefficient=stark&&!zero? response.mixing_coefficients_2s_2pz[Number(values.get('index'))] : stark?[1,0]:[1];
        this.metadata={field:stark?'Linear Stark':'Weak Zeeman',response};
        this.report({title:'External fields',model:stark?'FIRST-ORDER LINEAR STARK':'FIRST-ORDER WEAK ZEEMAN',
          caption:stark?'Electric field along z · stationary eigenstate of the reduced n=2 model':'Magnetic field along z · zero-field spatial reference with separate energy shifts'});
        this.makeProposal(basis,(_data,display)=>{
          const field=Number(query.get(stark?'electric':'magnetic'));
          if (field!==0){
            this.indicator=this.viewer.addLiveIndicator([0,0,Math.sign(field)],stark?0xefad79:0x9db2ff);
            this.indicator(this.showIndicator);
          }
          display(coefficient.map(real=>({real,imag:0})),'density',false);
          metrics.textContent=stark?`Stark eigenvalues ${response.stark_shifts_ev.map(x=>x.toExponential(3)).join(' / ')} eV · ${zero?'zero field: prepared 2s':'stationary mixed density'}`:
            `Zeeman splitting ${response.lande_shifts_ev.map(x=>x.toExponential(3)).join(' / ')} eV · 2p_z shown as zero-field spatial reference`;
          if(this.hosts.analysis.open) this.renderAnalysis();
        });
      }catch(error){if(!owner.signal.aborted)metrics.textContent=(error as Error).message;}
    };
    form.onsubmit=event=>{event.preventDefault();void run();};
    void run();
  }

  private renderInspector() {
    const atom=this.atom!;
    const selected=this.selected();
    this.hosts.inspector.innerHTML=`<div class="section-heading">Live Atom inspector</div>
      <div class="orbital-name">${esc(atom.symbol)}<small>ISOTOPE ${atom.a} · CHARGE ${atom.charge}</small></div>
      <div class="quantum-grid"><div><span>Protons</span><strong>${atom.protons}</strong></div><div><span>Neutrons</span><strong>${atom.neutrons}</strong></div><div><span>Configured e⁻</span><strong>${atom.electrons}</strong></div><div><span>Visible e⁻</span><strong>${electronCount(selected)}</strong></div></div>
      <p class="body-copy">${esc(atom.electronic.status)}</p>
      <p class="body-copy">ρ(r) = Σ fᵢ |ψᵢ(r)|². Orbital colors identify subshells in complete-density views. An isolated occupied orbital keeps its configured weight.</p>
      <p class="body-copy">Valence isolation uses the element’s outer shell and includes the relevant d or f subshells for transition groups. It is a display convention within this model.</p>
      <p class="body-copy">Coherent evolution, photon populations and weak-field demonstrations use separate one-electron hydrogen preparations.</p>
      <p class="body-copy"><a href="#lab=dynamics&tool=spatial">Numerical wave propagation ↗</a></p>`;
  }

  private renderAnalysis() {
    if (!this.sceneActive || !this.atom) return;
    const host=this.find(this.hosts.analysis,'[data-live-analysis-content]');
    const selected=this.selected();
    const profile=radialConfiguration(selected,selected.length?configurationExtent(selected):1);
    const all=radialConfiguration(this.model,this.extent).integral;
    const metadata=this.metadata;
    const atomic=metadata.expectation as number[][] | undefined;
    const photon=metadata.result as ReturnType<typeof coherentDrive> | undefined;
    const relaxation=metadata.open as ReturnType<typeof opticalBloch> | undefined;
    const response=metadata.response as FieldResult|undefined;
    const radialPlot=selected.length?plot([{label:'Total visible',x:profile.r,y:profile.total,color:'#59c8e8'},...profile.shells.map(s=>({label:`n=${s.n}`,x:profile.r,y:s.values,color:shellSwatch(s.n,0),dashed:true}))],
      'Radius / a₀','Electron count per a₀','Radial electron-number density'):'';
    host.innerHTML=`<div class="live-analysis-summary"><strong>${esc(this.atom.electronic.text)}</strong><span>Integrated configuration ${all.toFixed(6)} e⁻ · displayed integral ${profile.integral.toFixed(6)} e⁻</span></div>
      ${atomic?plot([{label:'⟨z⟩',x:atomic.map(row=>row[0]),y:atomic.map(row=>row[1]),color:'#59c8e8'}],'Physical time / as','Position / a₀','Axial position expectation'):''}
      ${photon?`<figure class="drive-levels" aria-label="Selected hydrogen energy levels">
        <div><strong>Upper</strong><span>2p</span></div><figcaption>Gap ${(metadata.transition as Transition).delta_ev.toFixed(5)} eV · emitted line ${(metadata.transition as Transition).wavelength_nm.toFixed(5)} nm</figcaption><div><strong>Lower</strong><span>1s</span></div></figure><p>${esc(String(metadata.optical))} · level gap ${(metadata.transition as Transition).delta_ev.toFixed(5)} eV · prepared-state ionization threshold ${Number(metadata.thresholdEv).toFixed(5)} eV. The displayed spatial field is population-weighted. The threshold compares energies.</p>
        ${plot([{label:'Upper state',x:relaxation?.timeNs??photon.timeNs,y:relaxation?.upperPopulation??photon.upperPopulation,color:'#59c8e8'}],'Physical time / ns','State population','Two-level transition',[0,1])}`:''}
      ${response?plot([{label:String(metadata.field),x:metadata.field==='Linear Stark'?[0,1]:response.mj,y:metadata.field==='Linear Stark'?response.stark_shifts_ev:response.lande_shifts_ev,color:'#59c8e8'}],metadata.field==='Linear Stark'?'Mixed eigenstate index':'mⱼ','Energy shift / eV','Field-dependent energy levels'):''}
      <details ${atomic||photon||response?'':'open'}><summary>Radial and orbital contributions</summary>${radialPlot}
      <div class="lab-table-scroll"><table><thead><tr><th>Subshell</th><th>Basis index</th><th>Occupancy</th><th>Z_eff</th><th>Scale / a₀</th></tr></thead><tbody>
      ${selected.map(s=>`<tr><td>${subshellName(s)}</td><td>${s.m}</td><td>${s.occupancy}</td><td>${s.charge.toFixed(2)}</td><td>${s.scaleA0.toPrecision(5)}</td></tr>`).join('')}</tbody></table></div></details>
      <p class="subtle">${approximation}. Normalization integrates each radial component on its own grid. Angular brightness, clipping and camera choices do not enter these values.</p>
      <div class="lab-actions"><button data-live-export-csv>Export radial CSV</button><button data-live-export-json>Export scientific JSON</button></div>`;
    this.find(host,'[data-live-export-csv]').onclick=()=>csv('live-atom-radial.csv',approximation,this.atom!.electronic.text,
      [['radius_a0','total_e_per_a0',...profile.shells.map(s=>`shell_${s.n}_e_per_a0`)],...profile.r.map((r,i)=>[r,profile.total[i],...profile.shells.map(s=>s.values[i])])]);
    this.find(host,'[data-live-export-json]').onclick=()=>download('live-atom.json',JSON.stringify({model:approximation,
      species:{z:this.atom!.z,a:this.atom!.a,charge:this.atom!.charge,text:this.atom!.electronic.text},prepared:this.prepared,occupied:this.model,
      visible:selected,fullIntegral:all,radial:profile,simulation:metadata},null,2),'application/json');
  }

  private compute<T>(message: unknown, done: (result:T)=>void) {
    const worker=new Worker(new URL('../science/live-atom.worker.ts',import.meta.url),{type:'module'});
    const revision=this.revision;
    this.worker=worker;
    this.deadline=window.setTimeout(()=>this.fail('The density calculation exceeded its time limit.'),12000);
    worker.onerror=()=>this.fail('The simulation worker could not start.');
    worker.onmessage=({data}:MessageEvent<T&{error?:string}>)=>{
      if(this.worker!==worker||revision!==this.revision) return;
      worker.terminate();
      this.worker=undefined;
      window.clearTimeout(this.deadline);
      if(data.error)this.fail(data.error);
      else done(data);
    };
    worker.postMessage(message);
  }

  private fail(message: string) {
    this.cancel();
    this.hosts.status.textContent=message;
  }

  private cancel() {
    ++this.revision;
    this.request?.abort();
    this.request=undefined;
    this.worker?.terminate();
    this.worker=undefined;
    this.sampleWorker?.terminate();
    this.sampleWorker=undefined;
    this.playback?.dispose();
    this.playback=undefined;
    this.setFrame=undefined;
    this.indicator=undefined;
    this.isPlaying=false;
    window.clearTimeout(this.timer);
    window.clearTimeout(this.deadline);
    window.clearTimeout(this.sliceTimer);
    if(this.volume){
      this.viewer.scene.remove(this.volume.mesh);
      this.volume.dispose();
      this.volume=undefined;
    }
  }

  suspend() { this.cancel(); }

  leave() {
    if(!this.sceneActive)return;
    this.cancel();
    this.sceneActive=false;
    this.viewer.endLiveScene();
    this.viewer.renderer.domElement.parentElement!.style.backgroundColor='';
    this.hosts.timeline.hidden=true;
    this.hosts.status.replaceChildren();
    this.hosts.status.hidden=true;
    this.hosts.slice.hidden=true;
  }
}
