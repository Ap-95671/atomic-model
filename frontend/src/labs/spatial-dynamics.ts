import { Playback } from '../components/playback';
import { fieldImage } from '../components/field-image';
import { plot } from '../components/plot';
import { esc } from '../components/dom';
import { csv, plotPng } from '../services/export';
import { LabSession, numberField, assumptions } from './session';
import { checkConfig, type Config, type Frame, type Setup, type Result } from '../science/tdse/model';

function collect(config: Config, signal: AbortSignal, onFrame: (setup: Setup, frame: Frame, index: number) => void, retainAll = true) {
  return new Promise<{result: Result; frames: Frame[]}>((resolve, reject) => {
    const worker = new Worker(new URL('../science/tdse/propagation.worker.ts', import.meta.url), {type:'module'});
    const frames: Frame[] = [];
    let setup: Setup;
    let index = 0;
    const cleanup = () => {
      clearTimeout(deadline);
      signal.removeEventListener('abort', abort);
      worker.terminate();
    };
    const abort = () => { cleanup(); reject(new DOMException('Cancelled', 'AbortError')); };
    const fail = (message: string) => { cleanup(); reject(new Error(message)); };
    const deadline = setTimeout(() => fail('The numerical worker exceeded 12 seconds'), 12_000);
    worker.onerror = () => fail('Unable to start the numerical worker');
    worker.onmessage = ({data}) => {
      if (data.type === 'setup') setup = data.setup;
      if (data.type === 'frame') {
        if (retainAll) frames.push(data.frame); else frames[0] = data.frame;
        onFrame(setup, data.frame, index++);
      }
      if (data.type === 'error') fail(data.message);
      if (data.type === 'done') { cleanup(); resolve({result:data.result, frames}); }
    };
    if(signal.aborted){abort();return;}
    signal.addEventListener('abort', abort, {once:true});
    worker.postMessage(config);
  });
}

function compareFinal(base: Frame, fine: Frame, cellVolume: number) {
  let overlapR = 0, overlapI = 0, densityError = 0;
  for (let i = 0; i < base.real.length; i++) {
    const a = base.real[i], b = base.imag[i], c = fine.real[i], d = fine.imag[i];
    overlapR += a*c + b*d;
    overlapI += a*d - b*c;
    densityError += Math.abs(a*a + b*b - c*c - d*d);
  }
  const phase = Math.atan2(overlapI,overlapR), cosine = Math.cos(phase), sine = Math.sin(phase);
  let difference = 0;
  for (let i = 0; i < base.real.length; i++) {
    const a = base.real[i], b = base.imag[i];
    difference += (a*cosine - b*sine - fine.real[i])**2 + (a*sine + b*cosine - fine.imag[i])**2;
  }
  return {waveError:Math.sqrt(difference*cellVolume),densityError:densityError*cellVolume};
}

const controls = `<label>Dimensions<select name="dimension"><option value="1">1D</option><option value="2">2D</option></select></label>
  <label>Propagation method<select name="method"><option value="fft">Split-operator FFT</option><option value="cn">Crank–Nicolson</option></select></label>
  <label>Boundary<select name="boundary"><option value="periodic">Periodic</option><option value="absorbing">Absorbing edge layer</option><option value="hard-wall">Hard-wall Dirichlet</option></select></label>
  <label>Initial wavefunction<select name="initial"><option value="gaussian">Gaussian wave packet</option><option value="box">Infinite well ground state</option></select></label>
  <label>Potential<select name="potential"><option value="free">Free particle</option><option value="harmonic">Harmonic oscillator</option><option value="barrier">Rectangular barrier</option><option value="double-well">Two Gaussian wells</option><option value="double-slit">Finite double-slit barrier</option><option value="finite-well">Finite square well</option>
    <option value="soft-coulomb">Soft Coulomb well</option><option value="custom">Custom expression</option></select></label>
  <div data-custom-potential hidden><label>Static potential V(x, y) / Eₕ<textarea name="expression" rows="3" maxlength="256" required>0.125*(x^2+y^2)</textarea></label>
    <p class="lab-explanation">x and y are in a₀ and y = 0 in 1D. Use explicit +, −, *, /, ^, parentheses, pi, abs, sqrt, exp, log, sin, cos and tanh. Enter a hyphen for subtraction. Sampled values must be finite and within ±1000 Eₕ.</p></div>
  <label>Samples per axis<select name="spatial_grid"><option>64</option><option>128</option><option selected>256</option><option>512</option><option>1024</option></select></label>
  ${numberField('length','Domain length / a₀',40,8,160,.1)}
  ${numberField('duration','Duration / atomic time',5,.05,80,.001)}
  ${numberField('dt','Maximum time step / atomic time',.025,.001,.2,.001)}
  <label>Time-step convergence<select name="refine"><option value="no">Single run</option><option value="yes">Also run with half the requested time step</option></select></label>
  <fieldset><legend>Gaussian preparation</legend><div class="lab-field-grid">
  ${numberField('center','Initial x / a₀',-8,-80,80,.01)}${numberField('centerY','Initial y / a₀',0,-80,80,.01)}
  ${numberField('momentum','Initial pₓ / ℏ a₀⁻¹',1.5,-12,12,.01)}${numberField('momentumY','Initial pᵧ / ℏ a₀⁻¹',0,-12,12,.01)}
  ${numberField('sigma','Position σ / a₀',2,.2,12,.01)}</div></fieldset>
  <fieldset><legend>Potential parameters</legend><div class="lab-field-grid">
  ${numberField('omega','Oscillator ω / atomic units',.5,.05,2,.01)}
  ${numberField('height','Barrier height or well depth / Eₕ',2,0,30,.01)}
  ${numberField('width','Barrier, slit, or well width / a₀ (Gaussian σ or Coulomb softening)',1.5,.1,12,.01)}
  ${numberField('gap','Slit or well separation / a₀',6,.2,40,.01)}
  ${numberField('field','Linear driving coefficient / Eₕ a₀⁻¹',0,-2,2,.001)}
  ${numberField('frequency','Driving angular frequency / atomic units',0,0,10,.01)}</div></fieldset>`;

export function mountSpatialDynamics(host: HTMLElement) {
  const session = new LabSession(host,'spatial-tdse','Numerical wave propagation','Run 1D or 2D spatial propagation in a browser worker. Atomic units use ℏ = m = 1.',controls);
  const control = (name:string) => session.form.elements.namedItem(name) as HTMLSelectElement;
  const adjust = (name: string) => {
    const two = control('dimension').value === '2';
    if (name === 'method') {
      if(control('method').value==='cn')control('boundary').value='hard-wall';
      else if(control('boundary').value==='hard-wall')control('boundary').value='periodic';
    }
    if (name === 'boundary') control('method').value=control('boundary').value==='hard-wall'?'cn':'fft';
    if (two) {
      control('method').value='fft';
      if(control('boundary').value==='hard-wall')control('boundary').value='periodic';
      if(Number(control('spatial_grid').value)>128)control('spatial_grid').value='128';
      if(control('initial').value==='box')control('initial').value='gaussian';
    }else{
      if(control('spatial_grid').value==='64')control('spatial_grid').value='128';
      if(control('potential').value==='double-slit')control('potential').value='free';
    }
    control('method').options[1].disabled=two;
    control('boundary').options[2].disabled=two;
    control('initial').options[1].disabled=control('boundary').value!=='hard-wall';
    if(control('initial').options[1].disabled&&control('initial').value==='box')control('initial').value='gaussian';
    control('potential').options[4].disabled=!two;
    for (const opt of control('spatial_grid').options) opt.disabled=two ? Number(opt.value)>128 : opt.value==='64';
    const custom = control('potential').value === 'custom';
    const editor = session.form.querySelector<HTMLElement>('[data-custom-potential]')!;
    editor.hidden = !custom;
    editor.querySelector('textarea')!.disabled = !custom;
    for (const key of ['centerY','momentumY']) control(key).closest('label')!.hidden=!two;
  };
  adjust('');
  let playback: Playback|undefined;
  session.form.addEventListener('input', () => playback?.pause());
  session.form.addEventListener('change', ({target})=>{playback?.pause();adjust((target as HTMLInputElement).name);});
  session.form.onsubmit = event => {
    event.preventDefault();
    playback?.dispose();
    const p=session.params();
    const entries = [...p].filter(([key]) => key !== 'refine');
    const config = Object.fromEntries(entries.map(([key,value])=>[
      key==='spatial_grid'?'grid':key,
      ['method','boundary','potential','initial','expression'].includes(key)?value:Number(value),
    ])) as unknown as Config;
    void session.run(async (signal, report) => {
      checkConfig(config);
      const fineConfig = p.get('refine')==='yes' ? {...config,dt:config.dt/2} : undefined;
      if (fineConfig) checkConfig(fineConfig);
      const run = await collect(config, signal, (setup, frame, index) => {
        report(`Recorded frame ${index + 1} · time ${frame.time.toFixed(3)} / ${setup.config.duration} a.u.`);
        if (index !== 0) return;
        session.result.hidden=false;
        session.result.innerHTML='<p>Initial density preview. Propagation is running.</p><div data-preview></div>';
        const preview=session.result.querySelector<HTMLElement>('[data-preview]')!;
        if(config.dimension===1){
          preview.innerHTML=plot([{label:'Initial density',color:'#59c8e8',x:setup.x,y:Array.from(frame.real,(v,i)=>v*v+frame.imag[i]**2)}],'Position / a₀','Density / a₀⁻¹','Initial numerical state');
        }else{
          const canvas=document.createElement('canvas');canvas.setAttribute('aria-label','Initial two-dimensional density');canvas.style.width='min(100%, 25rem)';
          preview.append(canvas);
          const density=Array.from(frame.real,(v,i)=>v*v+frame.imag[i]**2);
          fieldImage(canvas,config.grid,i=>density[i],'density',Math.max(...density,1e-12));
        }
      });
      if (!fineConfig) return {...run, convergence:undefined};
      const fine = await collect(fineConfig,signal,(setup,frame,index) => {
        report(`Half-step run, frame ${index+1} · time ${frame.time.toFixed(3)} / ${setup.config.duration} a.u.`);
      },false);
      const convergence = compareFinal(run.frames.at(-1)!,fine.frames[0],run.result.setup.dx**config.dimension);
      return {...run,convergence:{...convergence,dt:fine.result.setup.dt}};
    }, ({result,frames,convergence}) => {
      const {setup} = result, {x, dx, dt, steps} = setup;
      const two=config.dimension===2;
      const densityPeak=frames[0].real.reduce((max,v,i)=>Math.max(max,v*v+frames[0].imag[i]**2),1e-12);
      const potentialName=control('potential').selectedOptions[0].textContent;
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">NUMERICAL SOLUTION · BROWSER WORKER</span>
        <h2>${two?'2D':'1D'} ${config.method==='fft'?'split-operator FFT':'Crank–Nicolson'}</h2><p>${esc(potentialName??'')} · ${steps} steps · Δx = ${dx.toPrecision(4)} a₀ · Δt = ${dt.toPrecision(4)} a.u.</p></div>
        <div data-playback></div><label>Wavefunction view<select data-field-view><option value="density">Probability density</option><option value="amplitude">Magnitude</option><option value="phase">Phase</option><option value="current">Probability current jₓ</option><option value="potential">Potential</option></select></label>
        <dl class="result-metrics" data-frame-metrics></dl><div data-wave-plot>${two?'<canvas role="img" aria-label="Numerical wavefunction in the xy plane" style="width:min(100%, 34rem);image-rendering:pixelated"></canvas><p data-field-units class="lab-explanation"></p>':''}</div>
        <p>Recorded norm error ${result.maxNormError.toExponential(3)}. ${result.maxEnergyChange===null?'Energy drift applies to static closed runs.':`Recorded energy drift ${result.maxEnergyChange.toExponential(3)} Eₕ.`}</p>
        ${result.warnings.map(w=>`<p class="callout">${esc(w)}</p>`).join('')}
        ${convergence ? `<div class="lab-table-scroll"><table><caption>Time-step convergence at the final frame (fixed spatial grid)</caption>
          <thead><tr><th scope="col">Refined Δt / a.u.</th><th scope="col">Phase-aligned wavefunction L² difference</th><th scope="col">Density L¹ difference</th></tr></thead>
          <tbody><tr><td>${convergence.dt.toPrecision(5)}</td><td data-time-error>${convergence.waveError.toExponential(4)}</td><td>${convergence.densityError.toExponential(4)}</td></tr></tbody></table></div>` : ''}
        ${result.eigen ? `<details class="assumptions"><summary>Stationary Dirichlet spectrum and normalized ground state</summary>
          <p>Lowest six grid energies / Eₕ: ${result.eigen.energies.map(value=>value.toFixed(7)).join(', ')}. Ground-state Hamiltonian residual ${result.eigen.residual.toExponential(3)} Eₕ.</p>
          ${plot([{label:'Ground eigenfunction',x,y:Array.from(result.eigen.state),color:'#68cce7'}],'Position / a₀','Amplitude / a₀⁻½','Numerical ground state of the static Hamiltonian')}</details>` : ''}
        <div class="lab-actions"><button type="button" data-propagation-csv>Export diagnostics CSV</button><button type="button" data-propagation-png>Export plot PNG</button></div>
        ${assumptions('Position and momentum are conditioned on surviving norm. Left, interaction and right are raw regional probabilities. They approximate reflection and transmission only after separation, before edge loss or wraparound. Current is the x-component using centered spatial differences. Phase is omitted where amplitude is negligible. Recorded norm and energy diagnostics sample the saved frames. Refinement is needed to establish convergence.')}`;
      const metrics=session.result.querySelector('[data-frame-metrics]')!;
      const view=session.result.querySelector<HTMLSelectElement>('[data-field-view]')!;
      const hostPlot=session.result.querySelector<HTMLElement>('[data-wave-plot]')!;
      const canvas=hostPlot.querySelector('canvas');
      let index=0;
      const draw=(frameIndex:number)=>{
        index=frameIndex;
        const f=frames[index], mode=view.value;
        const format=(v:number)=>v.toPrecision(6);
        const values=[['Time',`${format(f.time)} a.u.`],['Norm',format(f.norm)],['Energy',f.energy===null?'—':`${format(f.energy)} Eₕ`],
          ['Mean position',`${f.position.map(format).join(', ')} a₀`],['Mean momentum',`${f.momentum.map(format).join(', ')} ℏ a₀⁻¹`],
          ['Left / interaction / right', [f.left,f.interaction,f.right].map(format).join(' / ')],['Edge-zone probability',format(f.edge)]];
        metrics.innerHTML=values.map(([key,value])=>`<div><dt>${key}</dt><dd>${value}</dd></div>`).join('');
        const density=(i:number)=>f.real[i]**2+f.imag[i]**2;
        const value=(i:number)=>mode==='potential'?result.potential[i]+config.field*x[i%config.grid]*Math.cos(config.frequency*f.time):
          mode==='phase'?Math.atan2(f.imag[i],f.real[i]):mode==='amplitude'?Math.sqrt(density(i)):mode==='current'?f.current[i]:density(i);
        const label=mode==='potential'?'Potential / Eₕ':mode==='phase'?'arg ψ / rad':mode==='amplitude'?`|ψ| / ${two?'a₀⁻¹':'a₀⁻½'}`:mode==='current'?`jₓ / ${two?'a₀⁻¹':'1'} per atomic time`:`|ψ|² / ${two?'a₀⁻²':'a₀⁻¹'}`;
        if(canvas){
          let peak=mode==='amplitude'||mode==='phase'?Math.sqrt(densityPeak):densityPeak;
          if(mode==='potential'||mode==='current'){peak=1e-12;for(let i=0;i<f.real.length;i++)peak=Math.max(peak,Math.abs(value(i)));}
          fieldImage(canvas,config.grid,value,mode,peak,i=>Math.sqrt(density(i)));
          hostPlot.querySelector('[data-field-units]')!.textContent=`${label} · x horizontal, y upward · both axes ±${config.length/2} a₀ · color scale ${mode==='phase'?'cyclic with brightness scaled by |ψ|':`saturates at magnitude ${peak.toPrecision(3)}`}`;
        }else{
          const phase = mode === 'phase';
          const y = x.map((_,i) => phase && density(i)<=densityPeak*1e-8 ? NaN : value(i));
          hostPlot.innerHTML=plot([{label,color:'#59c8e8',x,y}],'Position / a₀',label,'Numerical wavefunction',phase?[-Math.PI,Math.PI]:undefined,phase?Math.PI:undefined);
        }
      };
      playback=new Playback(session.result.querySelector('[data-playback]')!,frames.length-1,(frames.length-1)/6,draw,'Recorded frame',true);
      view.onchange=()=>draw(index);
      session.result.querySelector<HTMLButtonElement>('[data-propagation-csv]')!.onclick=()=>csv('tdse-diagnostics.csv',config.method,JSON.stringify({settings:Object.fromEntries(p),dx,dt,steps,convergence,eigenvalues:result.eigen?.energies}),[
        ['time_au','norm','energy_Eh','x_a0','y_a0','px_au','py_au','left','interaction','right','edge','high_momentum'],
        ...frames.map(f=>[f.time,f.norm,f.energy??'',f.position[0]??'',f.position[1]??'',f.momentum[0]??'',f.momentum[1]??'',f.left,f.interaction,f.right,f.edge,f.highMomentum??'']),
      ]);
      session.result.querySelector<HTMLButtonElement>('[data-propagation-png]')!.onclick=()=>{
        if(canvas){
          const link=document.createElement('a');link.href=canvas.toDataURL();link.download='tdse-field.png';link.click();
        }else{
          const svg=hostPlot.querySelector('svg');
          if(svg)void plotPng(svg,'tdse-field.png').catch(()=>{session.status.textContent='PNG export failed.';});
        }
      };
    });
  };
  return ()=>{playback?.dispose();session.dispose();};
}
