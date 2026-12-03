import { Playback } from '../components/playback';
import { plot } from '../components/plot';
import { csv, download } from '../services/export';
import { mdSchema, mdUnits, checkPeriodicConfig, type PeriodicConfig, type simulatePeriodic } from '../science/molecular/periodic-md';
import { LabSession, assumptions, numberField } from './session';
import './quantum-experiments.css';

const model='Shifted-force Lennard–Jones / velocity Verlet';
function run(config:PeriodicConfig,signal:AbortSignal){
  return new Promise<ReturnType<typeof simulatePeriodic>>((resolve,reject)=>{
    const worker=new Worker(new URL('../science/molecular/periodic-md.worker.ts',import.meta.url),{type:'module'});
    const finish=(work:()=>void)=>{clearTimeout(deadline);signal.removeEventListener('abort',abort);worker.terminate();work();};
    const fail=(error:Error)=>finish(()=>reject(error));
    const abort=()=>fail(new DOMException('Cancelled','AbortError'));
    const deadline=setTimeout(()=>fail(new Error('Periodic MD worker exceeded eight seconds.')),8000);
    worker.onerror=()=>fail(new Error('Periodic MD worker could not start.'));
    worker.onmessage=({data})=>data.error?fail(new Error(data.error)):finish(()=>resolve(data.result));
    if(signal.aborted){abort();return;}
    signal.addEventListener('abort',abort,{once:true});
    worker.postMessage(config);
  });
}

export function mountPeriodicMd(host:HTMLElement){
  const session=new LabSession(host,'periodic-lj','Periodic Molecular Dynamics',
    'Integrate a three-dimensional model fluid with periodic boundaries, and compare isolated and thermostatted dynamics.',
    `<label>Particles<select name="cells" required><option value="3">27</option><option value="4">64</option></select></label>
    ${numberField('density','Number density / σ⁻³',.5,.15,.85,'any')}
    ${numberField('temperature','Initial or bath temperature / ε kᵦ⁻¹',.6,.05,2,'any')}
    ${numberField('dt','Time step / σ√(m/ε)',.002,.0005,.005,'any')}
    ${numberField('steps','Integration steps',1000,10,2500)}
    ${numberField('collisionRate','Andersen rate / inverse reduced time (0 = NVE)',0,0,4,'any')}
    ${numberField('seed','Initial velocity and thermostat seed',42,0,4294967295)}
    <label>Replay an exported trajectory<input type="file" data-md-replay accept=".json,application/json"></label>`);
  let playback:Playback|undefined, active=true, importRevision=0;
  function calculate(){
    if(!session.form.reportValidity())return;
    playback?.dispose();playback=undefined;
    const params=session.params(), config=Object.fromEntries([...params].map(([key,value])=>[key,Number(value)])) as unknown as PeriodicConfig;
    void session.run(signal=>run(config,signal),d=>{
      const time=d.frames.map(frame=>frame.time), thermostatted=config.collisionRate>0;
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">${model} / ${thermostatted?'Andersen collisions':'NVE'}</span>
        <h2>Periodic particle trajectory</h2><p>${d.count} particles · ${d.frames.length} frames · box ${d.box.toFixed(4)} σ · cutoff ${d.cutoff.toFixed(4)} σ</p></div>
        <svg class="quantum-diagram" data-box-projection viewBox="0 0 440 405" role="img" aria-label="Top-down projection of the periodic simulation box">
        <rect x="43" y="11" width="354" height="354" fill="none" stroke="#8fa8bb"/>
        ${Array.from({length:d.count},()=>'<circle r="5" fill="#68cce7"/>').join('')}
        <text x="220" y="390" text-anchor="middle" fill="#b8c5d0">x / σ</text>
        <text x="15" y="188" text-anchor="middle" transform="rotate(-90 15 188)" fill="#b8c5d0">y / σ</text></svg>
        <div data-box-playback></div>
        <dl class="result-metrics"><div><dt>Instantaneous temperature / ε kᵦ⁻¹</dt><dd data-box-temperature></dd></div>
        <div><dt>${thermostatted?'Bath collisions':'Maximum absolute energy drift / ε'}</dt><dd>${thermostatted?d.collisions:d.maxEnergyChange.toExponential(4)}</dd></div></dl>
        ${plot([{label:'Total',x:time,y:d.frames.map(f=>f.energy),color:'#9bd6b6'},
          {label:'Kinetic',x:time,y:d.frames.map(f=>f.kinetic),color:'#68cce7'},
          {label:'Potential',x:time,y:d.frames.map(f=>f.potential),color:'#efad79'}],
          'Time / σ√(m/ε)','System energy / ε',thermostatted?'Energy exchanged with the bath':'Isolated energy diagnostics')}
        ${plot([{label:'Kinetic temperature',x:time,y:d.frames.map(f=>f.temperature),color:'#68cce7'}],
          'Time / σ√(m/ε)','Temperature / ε kᵦ⁻¹','Instantaneous kinetic temperature')}
        <div class="lab-actions"><button data-box-json>Export periodic trajectory JSON</button><button data-box-csv>Export particle CSV</button></div>
        ${assumptions('The three-dimensional box uses a minimum-image pair force. The potential and force both vanish at the cutoff. The seeded initial velocities have zero center-of-mass velocity and are rescaled to the requested initial temperature. At nonzero Andersen rate, each collision redraws one particle velocity from the bath and changes the system energy and momentum. The projection displays the wrapped x and y coordinates. These reduced-unit particles represent a simple model fluid and have no chemical bonds.')}`;
      const markers=[...session.result.querySelectorAll('[data-box-projection] circle')], therm=session.result.querySelector<HTMLElement>('[data-box-temperature]')!;
      playback=new Playback(session.result.querySelector('[data-box-playback]')!,d.frames.length-1,(d.frames.length-1)/7,i=>{
        const f=d.frames[i], factor=354/d.box;
        markers.forEach((marker,j)=>{
          marker.setAttribute('cx',String(43+f.positions[3*j]*factor));
          marker.setAttribute('cy',String(365-f.positions[3*j+1]*factor));
          marker.setAttribute('opacity',String(.30+.70*f.positions[3*j+2]/d.box));
        });
        therm.textContent=f.temperature.toFixed(5);
      },'Periodic trajectory frame',true);
      session.result.querySelector<HTMLButtonElement>('[data-box-json]')!.onclick=()=>download('periodic-lj.json',
        JSON.stringify({schema:mdSchema,units:mdUnits,model,...d}),'application/json');
      session.result.querySelector<HTMLButtonElement>('[data-box-csv]')!.onclick=()=>csv('periodic-lj.csv',model,params.toString(),
        [['time_reduced','particle','x_sigma','y_sigma','z_sigma','vx_reduced','vy_reduced','vz_reduced','total_energy_epsilon','temperature_reduced'],
          ...d.frames.flatMap(frame=>Array.from({length:d.count},(_,i)=>[frame.time,i+1,...frame.positions.slice(3*i,3*i+3),
            ...frame.velocities.slice(3*i,3*i+3),frame.energy,frame.temperature]))]);
    });
  }
  const incoming=session.form.querySelector<HTMLInputElement>('[data-md-replay]')!;
  session.form.addEventListener('input',()=>{playback?.pause();importRevision++;});
  session.form.onsubmit=e=>{e.preventDefault();calculate();};
  incoming.onchange=()=>void (async()=>{
    const version=++importRevision, file=incoming.files?.[0];
    incoming.value='';
    if(!file)return;
    if(file.size>2*1024*1024)throw new Error('Trajectory JSON must be at most 2 MiB.');
    const parsed=JSON.parse(await file.text());
    if(!active||version!==importRevision)return;
    if(parsed?.schema!==mdSchema||!parsed.config)throw new Error('Use a Quantum Atom Lab periodic trajectory.');
    checkPeriodicConfig(parsed.config);
    for(const input of session.inputs())input.value=String(parsed.config[input.name]);
    calculate();
  })().catch(error=>{if(active)session.status.textContent=(error as Error).message;});
  calculate();
  return()=>{active=false;playback?.dispose();session.dispose();};
}
