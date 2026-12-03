import { Playback } from '../components/playback';
import { plot } from '../components/plot';
import { csv, download } from '../services/export';
import { importDiatomicSettings, trajectorySchema, trajectoryUnits, type DiatomicConfig, type simulateDiatomic } from '../science/molecular/diatomic';
import { assumptions, LabSession, numberField } from './session';
import './quantum-experiments.css';

const model = 'Collinear harmonic diatomic · velocity Verlet · NVE';
type Trajectory = ReturnType<typeof simulateDiatomic>;

function calculateTrajectory(config: DiatomicConfig, signal: AbortSignal) {
  return new Promise<Trajectory>((resolve,reject) => {
    const worker = new Worker(new URL('../science/molecular/diatomic.worker.ts',import.meta.url),{type:'module'});
    const finish = () => {
      clearTimeout(deadline);
      signal.removeEventListener('abort',abort);
      worker.terminate();
    };
    const cancel = (error: Error) => {finish();reject(error);};
    const abort = () => cancel(new DOMException('Cancelled','AbortError'));
    const deadline = setTimeout(()=>cancel(new Error('Trajectory worker exceeded its deadline.')),5000);
    worker.onerror = () => cancel(new Error('Trajectory worker could not start.'));
    worker.onmessage = ({data}) => {
      finish();
      if (data.error) reject(new Error(data.error));
      else resolve(data.result);
    };
    if (signal.aborted) {abort();return;}
    signal.addEventListener('abort',abort,{once:true});
    worker.postMessage(config);
  });
}

export function mountMolecularDynamics(host: HTMLElement) {
  const session = new LabSession(host,'molecular-dynamics','Diatomic Molecular Dynamics',
    'Integrate a fixed harmonic bond and verify the trajectory against the exact classical solution.',`
    ${numberField('mass1','Atom 1 mass / u',1.007825,.5,250,'any')}
    ${numberField('mass2','Atom 2 mass / u',1.007825,.5,250,'any')}
    ${numberField('length','Equilibrium bond length / Å',.74,.5,5,'any')}
    ${numberField('spring','Spring constant / eV Å⁻²',35,.1,80,'any')}
    ${numberField('displacement','Initial bond extension / Å',.05,-1,1,'any')}
    ${numberField('temperature','Initial velocity sampling temperature / K',300,0,2000,'any')}
    ${numberField('dt','Time step / fs',.1,.01,5,'any')}
    ${numberField('steps','Time steps',1000,1,20000)}
    ${numberField('seed','Velocity seed',42,0,4294967295)}
    <label>Replay settings from trajectory JSON<input type="file" accept=".json,application/json" data-trajectory-input></label>`);
  let playback: Playback | undefined;
  let alive = true, importGeneration = 0;
  function calculate() {
    if (!session.form.reportValidity()) return;
    playback?.dispose();
    const params = session.params();
    const config = Object.fromEntries([...params].map(([name,value])=>[name,Number(value)])) as unknown as DiatomicConfig;
    void session.run(signal=>calculateTrajectory(config,signal), d => {
      const time = d.frames.map(f=>f.time);
      const scale = Math.max(...d.frames.flatMap(f=>f.positions.map(Math.abs)))*1.2;
      session.result.innerHTML = `<div class="result-heading"><span class="method-badge">${model}</span>
        <h2>Harmonic bond trajectory</h2><p>Analytical period ${d.period.toFixed(5)} fs · ${d.frames.length} retained frames · stride ${d.stride} · Δt = ${d.config.dt} fs</p></div>
        <svg class="quantum-diagram" viewBox="0 0 420 105" role="img" aria-label="Diatomic trajectory projected onto the bond axis">
          <line x1="24" x2="396" y1="53" y2="53" stroke="#526678"/><line x1="210" x2="210" y1="31" y2="75" stroke="#9aaebf"/>
          <line data-md-bond y1="53" y2="53" stroke="#dbe6ef" stroke-width="3"/>
          <circle data-md-atom-a cy="53" r="12" fill="#68cce7"/><circle data-md-atom-b cy="53" r="12" fill="#efad79"/>
          <text x="210" y="93" text-anchor="middle" fill="#dbe6ef">Center of mass</text></svg>
        <div data-md-playback></div>
        <dl class="result-metrics"><div><dt>Bond length / Å</dt><dd data-md-length></dd></div>
          <div><dt>Instantaneous kinetic temperature / K</dt><dd data-md-temperature></dd></div>
          <div><dt>Maximum |E − E₀| / eV</dt><dd data-md-drift>${d.maxEnergyError.toExponential(4)}</dd></div>
          <div><dt>Maximum |r − r exact| / Å</dt><dd>${d.maxPositionError.toExponential(4)}</dd></div></dl>
        ${plot([{label:'Velocity Verlet',x:time,y:d.frames.map(f=>f.bond),color:'#68cce7'},
          {label:'Exact solution',x:time,y:d.frames.map(f=>f.exactBond),color:'#efad79',dashed:true}],
          'Time / fs','Bond length / Å','Numerical and analytical trajectories')}
        ${plot([{label:'Kinetic',x:time,y:d.frames.map(f=>f.kinetic),color:'#68cce7'},
          {label:'Potential',x:time,y:d.frames.map(f=>f.potential),color:'#efad79'},
          {label:'Total',x:time,y:d.frames.map(f=>f.energy),color:'#9bd6b6'}],'Time / fs','Energy / eV','Energy conservation')}
        <div class="lab-actions"><button data-md-csv>Export trajectory CSV</button><button data-md-json>Export trajectory JSON</button></div>
        ${assumptions('There is one internal degree of freedom, with center of mass fixed. A seeded Gaussian draws the initial relative velocity from the selected sampling temperature. The subsequent isolated trajectory uses V = ½k(r−r₀)² and conserves energy up to integration error. Instantaneous 2K/kB is a one-degree-of-freedom kinetic diagnostic. This fixed bond omits rotation, a thermostat, dissociation and reactions.')}`;
      const x = (position: number) => String(210+173*position/scale);
      playback = new Playback(session.result.querySelector('[data-md-playback]')!,d.frames.length-1,(d.frames.length-1)/7,index=>{
        const frame = d.frames[index], [a,b] = frame.positions.map(x);
        session.result.querySelector('[data-md-atom-a]')!.setAttribute('cx',a);
        session.result.querySelector('[data-md-atom-b]')!.setAttribute('cx',b);
        const bond = session.result.querySelector('[data-md-bond]')!;
        bond.setAttribute('x1',a);bond.setAttribute('x2',b);
        session.result.querySelector('[data-md-length]')!.textContent=frame.bond.toFixed(6);
        session.result.querySelector('[data-md-temperature]')!.textContent=frame.temperature.toFixed(2);
      },'Trajectory frame',true);
      session.result.querySelector<HTMLButtonElement>('[data-md-csv]')!.onclick = () =>
        csv('diatomic-trajectory.csv',model,params.toString()+'&stride='+d.stride,
          [['time_fs','x1_angstrom','x2_angstrom','v1_angstrom_per_fs','v2_angstrom_per_fs','bond_angstrom','exact_bond_angstrom','kinetic_eV','potential_eV','total_eV','kinetic_temperature_K'],
          ...d.frames.map(f=>[f.time,...f.positions,...f.velocities,f.bond,f.exactBond,f.kinetic,f.potential,f.energy,f.temperature])]);
      session.result.querySelector<HTMLButtonElement>('[data-md-json]')!.onclick = () =>
        download('diatomic-trajectory.json',JSON.stringify({schema:trajectorySchema,model,
          units:trajectoryUnits,massAndThermalConstants:'CODATA 2022',randomGenerator:'Mulberry32 + Box–Muller',...d},null,2),'application/json');
    });
  }
  session.form.addEventListener('input',event=>{
    if (!(event.target as HTMLInputElement).matches('[data-trajectory-input]')) {
      playback?.pause();
      importGeneration++;
    }
  });
  session.form.addEventListener('change',()=>playback?.pause());
  session.form.onsubmit=event=>{event.preventDefault();calculate();};
  const fileInput = session.form.querySelector<HTMLInputElement>('[data-trajectory-input]')!;
  fileInput.onchange = async () => {
    const generation = ++importGeneration, file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      if (file.size > 262144) throw new Error('Trajectory file exceeds 256 KiB.');
      const config = importDiatomicSettings(await file.text());
      if (!alive || generation!==importGeneration) return;
      for (const [key,value] of Object.entries(config)) {
        (session.form.elements.namedItem(key) as HTMLInputElement).value = String(value);
      }
      calculate();
    } catch (error) {
      if (!alive || generation!==importGeneration) return;
      session.status.setAttribute('role','alert');
      session.status.textContent = `Import failed: ${(error as Error).message}`;
    }
  };
  calculate();
  return () => {alive=false;playback?.dispose();session.dispose();};
}
