import { plot } from '../components/plot';
import { csv } from '../services/export';
import { scattering, type Layer } from '../science/experiments/scattering';
import { assumptions, LabSession, numberField } from './session';

const modelName = '1D stationary scattering / piecewise-constant real potential';

function parseLayers(text: string): Layer[] {
  if (text.length > 512) throw new Error('The custom potential exceeds 512 characters.');
  return text.trim().split(/\r?\n/).map((line,i) => {
    const fields = line.trim().split(/\s*,\s*/);
    if (fields.length !== 2 || fields.some(value => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value))) {
      throw new Error(`Line ${i+1} must contain two decimal numbers: width, height.`);
    }
    return {width:Number(fields[0]),height:Number(fields[1])};
  });
}

export function mountStationaryTunneling(host: HTMLElement) {
  const session = new LabSession(host,'stationary-tunneling','Stationary Quantum Tunneling',
    'Match stationary scattering waves through one, two, or up to twelve layers. Sweep incident energy to look for resonances.',`
    <label>Potential<select name="model"><option value="single">Single barrier</option>
      <option value="double">Double barrier</option><option value="custom">Custom layers</option></select></label>
    ${numberField('mass','Mass / electron masses',1,.1,10,'any')}
    ${numberField('energy','Incident energy / Eₕ',.5,.01,20,'any')}
    ${numberField('height','Barrier height / Eₕ',1,0,20,'any')}
    ${numberField('width','Barrier width / a₀',1.5,.05,12,'any')}
    ${numberField('gap','Free well between barriers / a₀',4,.05,12,'any')}
    <label>Custom layers, one width / a₀ and height / Eₕ per line
      <textarea name="layers" rows="4" maxlength="512" required>1.5,1
4,0
1.5,1</textarea></label>
    ${numberField('low','Sweep start / Eₕ',.01,.01,20,'any')}
    ${numberField('high','Sweep end / Eₕ',2,.01,20,'any')}`);
  const showFields = () => {
    const model = session.params().get('model');
    for (const [name, enabled] of [['width',model!=='custom'],['height',model!=='custom'],
      ['gap',model==='double'],['layers',model==='custom']] as const) {
      const field = session.form.elements.namedItem(name) as HTMLInputElement;
      field.disabled = field.closest('label')!.hidden = !enabled;
    }
  };
  function calculate() {
    showFields();
    if (!session.form.reportValidity()) return;
    const params = session.params(), n = (key: string) => Number(params.get(key));
    void session.run(async () => {
      const mode = params.get('model'), energy = n('energy'), mass = n('mass');
      const barrier = {width:n('width'),height:n('height')};
      const layers = mode==='custom' ? parseLayers(params.get('layers')!) :
        mode==='double' ? [barrier,{width:n('gap'),height:0},barrier] : [barrier];
      const low = n('low'), high = n('high');
      if (high <= low) throw new Error('Sweep end must exceed its start.');
      const result = scattering(layers,mass,energy);
      const energies = Array.from({length:401},(_,i) => low + (high-low)*i/400);
      const transmissions = energies.map(e => scattering(layers,mass,e,false).transmission);
      const q = Math.sqrt(2 * mass * Math.abs(energy-barrier.height));
      const sincFactor = q < 1e-8 ? barrier.width :
        (energy < barrier.height ? Math.sinh(q*barrier.width) : Math.sin(q*barrier.width))/q;
      const analytic = mode==='single' ? 1/(1 + mass * barrier.height**2 * sincFactor**2/(2*energy)) : null;
      return {result,energies,transmissions,analytic};
    }, ({result,energies,transmissions,analytic}) => {
      const energy = n('energy');
      const {reflectionAmplitude:[rr,ri],transmissionAmplitude:[tr,ti],samples,k,span} = result;
      const flank = Math.min(12,4*Math.PI/k), edge = span/2;
      const left = Array.from({length:201},(_,i) => -edge-flank + flank*i/200);
      const right = left.map((_,i) => edge + flank*i/200);
      const incR = left.map(x => Math.cos(k*(x+edge)));
      const incI = left.map(x => Math.sin(k*(x+edge)));
      const refR = left.map((_,i) => rr*incR[i]+ri*incI[i]);
      const refI = left.map((_,i) => ri*incR[i]-rr*incI[i]);
      const transR = right.map(x => tr*Math.cos(k*(x-edge))-ti*Math.sin(k*(x-edge)));
      const x = [...left,...samples.map(s=>s.x),...right];
      const density = [...left.map((_,i) => (incR[i]+refR[i])**2+(incI[i]+refI[i])**2),
        ...samples.map(s=>s.r**2+s.i**2),...right.map(()=>result.transmission)];
      const heights = [...left.map(()=>0),...samples.map(s=>s.height),...right.map(()=>0)];
      session.result.innerHTML = `<div class="result-heading"><span class="method-badge">${modelName}</span>
        <h2>Reflection and transmission</h2><p>Unit incident amplitude, equal asymptotic wavenumbers and lossless interfaces.</p></div>
        <dl class="result-metrics"><div><dt>Reflection R</dt><dd data-reflection>${result.reflection.toPrecision(8)}</dd></div>
        <div><dt>Transmission T</dt><dd data-transmission>${result.transmission.toPrecision(8)}</dd></div>
        <div><dt>|1 − R − T|</dt><dd data-flux-error>${result.fluxError.toExponential(3)}</dd></div>
        ${analytic===null ? '' : `<div><dt>Closed-form single-barrier T</dt><dd>${analytic.toPrecision(8)}</dd></div>`}</dl>
        ${plot([{label:'Transmission',x:energies,y:transmissions,color:'#68cce7'}],'Incident energy / Eₕ','Transmission','Stationary energy sweep',[0,1])}
        <p class="lab-explanation">This sweep uses 401 equally spaced energies. Narrow resonances can fall between samples. Zoom in by narrowing the energy interval.</p>
        ${plot([{label:'Potential',x,y:heights,color:'#efad79'},{label:'Incident energy',x:[x[0],x.at(-1)!],y:[energy,energy],color:'#9bd6b6',dashed:true}],
          'Position / a₀','Energy / Eₕ','Layer potential and incident energy')}
        ${plot([{label:'|ψ|² relative to incident',x,y:density,color:'#68cce7'}],'Position / a₀','Relative density','Stationary probability density')}
        ${plot([{label:'Incident Re ψ',x:left,y:incR,color:'#9bd6b6'},{label:'Reflected Re ψ',x:left,y:refR,color:'#efad79'},
          {label:'Transmitted Re ψ',x:right,y:transR,color:'#68cce7'},
          {label:'In-layer Re ψ',x:samples.map(s=>s.x),y:samples.map(s=>s.r),color:'#c5a9fc'}],
          'Position / a₀','Relative amplitude','Real components of the scattering state')}
        <div class="lab-actions"><button data-scattering-export>Export energy sweep CSV</button></div>
        <p><a href="#lab=experiments&tool=tunneling">Open time-dependent Gaussian packet scattering</a></p>
        ${assumptions('With ℏ = 1, each constant-potential segment solves ψ″ = 2m(V−E)ψ. The algorithm marches from a right-going wave at the last interface, matching ψ and ψ′ at each boundary. Independent incoming and outgoing flux ratios give R and T. The non-normalizable stationary state represents a plane wave and omits finite packet bandwidth.')}`;
      session.result.querySelector<HTMLButtonElement>('[data-scattering-export]')!.onclick = () =>
        csv('stationary-tunneling.csv',modelName,params.toString(),[['energy_Eh','transmission'],...energies.map((e,i) => [e,transmissions[i]])]);
    });
  }
  session.form.addEventListener('change',showFields);
  session.form.onsubmit = event => {event.preventDefault();calculate();};
  calculate();
  return session.dispose;
}
