import { Playback } from '../components/playback';
import { fieldImage } from '../components/field-image';
import { LabSession, numberField, assumptions } from './session';
import { csv } from '../services/export';
import { esc } from '../components/dom';
import type { OrbitalViewer } from '../visualization/viewer';
import type { densityVolume } from '../visualization/density-volume';

interface Snapshot {
  time:number;norm:number;energy:number|null;position:number[];momentum:number[];edge:number;
  left:number;interaction:number;right:number;real:number[];imag:number[];
}
interface Cube {
  grid:number;axis:number[];dx:number;dt:number;steps:number;frames:Snapshot[];density:number[];
  max_norm_error:number;max_energy_change:number|null;warnings:string[];
}

export function mountSpatial3D(host:HTMLElement) {
  const vector=(name:string,label:string,initial:number,min:number,max:number)=>['x','y','z'].map((axis,i)=>
    numberField(name+axis,label+' '+axis,i===0?initial:0,min,max,.01)).join('');
  const session=new LabSession(host,'spatial-tdse-3d','3D numerical propagation','Run a bounded local Python job. Inspect recorded complex slices and the final numerical density cube.',`
    <label>Samples per axis<select name="spatial_grid"><option>24</option><option selected>32</option></select></label>
    <label>Potential<select name="potential"><option value="free">Free particle</option><option value="harmonic">Harmonic oscillator</option><option value="barrier">Rectangular wall</option></select></label>
    <label>Boundary<select name="boundary"><option value="periodic">Periodic</option><option value="absorbing">Absorbing edge layer</option></select></label>
    ${numberField('length','Domain length / a₀',20,8,40,.01)}
    ${numberField('duration','Duration / atomic time',2,.05,20,.001)}
    ${numberField('dt','Maximum time step / atomic time',.025,.005,.1,.001)}
    <fieldset><legend>Gaussian packet</legend><div class="lab-field-grid">
    ${vector('c','Position / a₀',-2,-20,20)}${vector('p','Momentum / ℏ a₀⁻¹',1,-20,20)}
    ${numberField('sigma','Position σ / a₀',1.65,.5,6,.01)}</div></fieldset>
    <fieldset><legend>Potential parameters</legend><div class="lab-field-grid">
    ${numberField('omega','Oscillator ω / atomic units',.25,.05,1,.01)}
    ${numberField('height','Barrier height / Eₕ',1,0,10,.01)}${numberField('width','Barrier width / a₀',2,.5,8,.01)}
    ${numberField('field','Linear driving coefficient / Eₕ a₀⁻¹',0,-.5,.5,.001)}
    ${numberField('frequency','Driving angular frequency / atomic units',0,0,5,.01)}</div></fieldset>`);
  let playback:Playback|undefined, viewer:OrbitalViewer|undefined, volume: ReturnType<typeof densityVolume>|undefined;
  let revision=0;
  const release=()=>{
    revision++;playback?.dispose();playback=undefined;
    if(volume){viewer?.orbitals.remove(volume.mesh);volume.dispose();volume=undefined;}
    viewer?.dispose();viewer=undefined;
  };
  session.form.addEventListener('input', release);
  session.form.onsubmit=event=>{
    event.preventDefault();release();
    const p=session.params();
    const request:Record<string,string|number|number[]>=Object.fromEntries([...p].filter(([k])=>!['cx','cy','cz','px','py','pz'].includes(k)).map(([k,v])=>[
      k==='spatial_grid'?'grid':k,['potential','boundary'].includes(k)?v:Number(v),
    ]));
    request.center=['cx','cy','cz'].map(k=>Number(p.get(k)));
    request.momentum=['px','py','pz'].map(k=>Number(p.get(k)));
    void session.runJob<Cube>({operation:'tdse3d',request},d=>{
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">NUMERICAL SOLUTION · LOCAL PYTHON</span>
        <h2>3D split-operator FFT</h2><p>${d.grid}³ cells · ${d.steps} steps · Δx = ${d.dx.toPrecision(4)} a₀ · Δt = ${d.dt.toPrecision(4)} a.u.</p></div>
        <div data-playback></div><dl class="result-metrics" data-frame-metrics></dl>
        <label>Recorded wavefunction slice<select data-view><option value="density">Probability density</option><option value="amplitude">Magnitude</option><option value="phase">Phase</option></select></label>
        <canvas data-slice role="img" aria-label="Central xy wavefunction slice" style="width:min(100%, 28rem)"></canvas><p data-slice-legend class="lab-explanation"></p>
        <p>Maximum recorded norm error ${d.max_norm_error.toExponential(3)}. ${d.max_energy_change===null?'Energy conservation is not evaluated for time-dependent or absorbing runs.':`Maximum recorded energy drift ${d.max_energy_change.toExponential(3)} Eₕ.`}</p>
        ${d.warnings.map(w=>`<p class="callout">${esc(w)}</p>`).join('')}
        <h3>Final density across the cube</h3>
        <label>Final density z index<input data-plane type="range" min="0" max="${d.grid-1}" step="1" value="${Math.floor(d.grid/2)}"></label>
        <canvas data-final-slice role="img" aria-label="Final density xy slice" style="width:min(100%, 28rem)"></canvas><p data-plane-legend></p>
        <div class="lab-actions"><button type="button" data-open-volume>Show final 3D volume</button><button type="button" data-export>Export diagnostics CSV</button></div>
        <div data-volume-panel hidden>
          <label>Minimum displayed density / % of peak<input data-volume-threshold type="range" min="0" max="25" step=".25" value="1.5"></label>
          <label>Ray samples<select data-samples><option value="40">40 · low</option><option value="72" selected>72</option><option value="112">112 · high</option></select></label>
          <div data-volume-view class="lab-viewer" style="height:340px;position:relative"></div><p data-volume-note role="status"></p>
        </div>
        ${assumptions('The cube uses atomic units and a periodic FFT. An optional edge layer removes probability without renormalizing. Position, momentum and energy describe the surviving state. Regional probabilities identify spatial regions and require separation checks before scattering interpretation. The WebGL volume uses 8-bit relative density for presentation. Numeric slices and norms use the propagated grid.')}`;
      const allPeak=d.density.reduce((max,v)=>Math.max(max,v),1e-12);
      const initialPeak=d.frames[0].real.reduce((max,v,i)=>Math.max(max,v*v+d.frames[0].imag[i]**2),1e-12);
      let currentIndex=0;
      const view=session.result.querySelector<HTMLSelectElement>('[data-view]')!;
      const draw=(index:number)=>{
        currentIndex=index;
        const f=d.frames[index], mode=view.value;
        const values=[['Time / a.u.',f.time.toFixed(5)],['Norm',f.norm.toPrecision(7)],['Energy / Eₕ',f.energy?.toPrecision(6)??'—'],
          ['Position / a₀',f.position.map(v=>v.toPrecision(4)).join(', ')],['Momentum / ℏ a₀⁻¹',f.momentum.map(v=>v.toPrecision(4)).join(', ')],
          ['Left / interaction / right',[f.left,f.interaction,f.right].map(v=>v.toPrecision(4)).join(' / ')]];
        session.result.querySelector('[data-frame-metrics]')!.innerHTML=values.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
        const norm=(i:number)=>Math.hypot(f.real[i],f.imag[i]);
        fieldImage(session.result.querySelector('[data-slice]')!,d.grid,i=>mode==='phase'?Math.atan2(f.imag[i],f.real[i]):mode==='amplitude'?norm(i):norm(i)**2,mode,mode==='density'?initialPeak:Math.sqrt(initialPeak),norm);
        const units=mode==='density'?'a₀⁻³':mode==='amplitude'?'a₀⁻³⁄²':'rad';
        session.result.querySelector('[data-slice-legend]')!.textContent=`xy slice at z = ${d.axis[Math.floor(d.grid/2)].toFixed(3)} a₀ · ${units} · fixed scale from initial slice peak`;
      };
      playback=new Playback(session.result.querySelector('[data-playback]')!,d.frames.length-1,(d.frames.length-1)/6,draw,'Recorded frame',true);
      view.onchange=()=>draw(currentIndex);
      const slider=session.result.querySelector<HTMLInputElement>('[data-plane]')!;
      const finalSlice=()=>{
        const plane=Number(slider.value);
        fieldImage(session.result.querySelector('[data-final-slice]')!,d.grid,i=>d.density[plane*d.grid*d.grid+i],'density',allPeak);
        session.result.querySelector('[data-plane-legend]')!.textContent=`z = ${d.axis[plane].toFixed(3)} a₀ · x right, y up · cube peak ${allPeak.toPrecision(4)} a₀⁻³`;
      };
      slider.oninput=finalSlice;finalSlice();
      const open=session.result.querySelector<HTMLButtonElement>('[data-open-volume]')!;
      open.onclick=async()=>{
        open.disabled=true;
        const owner=revision;
        const panel=session.result.querySelector<HTMLElement>('[data-volume-panel]')!;
        panel.hidden=false;
        const status=panel.querySelector('[data-volume-note]')!;
        try{
          const [{OrbitalViewer},{densityVolume}]=await Promise.all([import('../visualization/viewer'),import('../visualization/density-volume')]);
          if(revision!==owner)return;
          viewer=new OrbitalViewer(panel.querySelector('[data-volume-view]')!,()=>{});
          volume=densityVolume(d.density,d.grid);
          viewer.orbitals.add(volume.mesh);viewer.axes.visible=false;viewer.setQuality('preview');
          status.textContent=`Final density · cube peak ${allPeak.toPrecision(4)} a₀⁻³ · opacity maps relative density`;
          panel.querySelector<HTMLInputElement>('[data-volume-threshold]')!.oninput=e=>{
            volume!.uniforms.threshold.value=Number((e.target as HTMLInputElement).value)/100;viewer!.invalidate();
          };
          panel.querySelector<HTMLSelectElement>('[data-samples]')!.onchange=e=>{
            volume!.uniforms.samples.value=Number((e.target as HTMLSelectElement).value);viewer!.invalidate();
          };
        }catch{
          if(revision!==owner)return;
          viewer?.dispose();viewer=undefined;
          status.textContent='WebGL2 volume unavailable. The numerical density slices remain available.';
        }
      };
      session.result.querySelector<HTMLButtonElement>('[data-export]')!.onclick=()=>csv('tdse-3d-diagnostics.csv','3D Fourier split operator',p.toString(),[
        ['time_au','norm','energy_Eh','x_a0','y_a0','z_a0','px_au','py_au','pz_au','left','interaction','right','edge'],
        ...d.frames.map(f=>[f.time,f.norm,f.energy??'',...f.position,...f.momentum,f.left,f.interaction,f.right,f.edge]),
      ]);
    });
  };
  return ()=>{release();session.dispose();};
}
