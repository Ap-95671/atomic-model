import { mountTools } from '../app/route';
import { lazyMount } from '../app/navigation';
import { plot } from '../components/plot';
import { download } from '../services/export';
import { fitExponential, fitPairPotential, parseObservationCsv, syntheticObservations, trainPoisson, variationalOscillator } from '../science/learning/models';
import { assumptions, LabSession, numberField } from './session';

const version='qal-scientific-learning-1';
const blue='#68cce7', amber='#efad79', green='#9bd6b6';
const curve=(label:string,x:number[],y:number[],color=blue,dashed=false)=>({label,x,y,color,dashed});
const number=(value:number)=>value.toExponential(4);
const metrics=(items:[string,number|string][])=>`<dl class="result-metrics">${items.map(([key,value])=>
  `<div><dt>${key}</dt><dd>${typeof value==='number'?number(value):value}</dd></div>`).join('')}</dl>`;
const seed=numberField('seed','Random seed',42,0,4294967295);
const refs={
  poisson:'https://doi.org/10.1016/j.jcp.2018.10.045', oscillator:'https://doi.org/10.1126/science.aam6564',
};
const heading=(method:string,name:string)=>`<div class="result-heading"><span class="method-badge">${method}</span><h2>${name}</h2></div>`;

function finish(session:LabSession,html:string,data:unknown,params:URLSearchParams){
  session.result.innerHTML=html+'<div class="lab-actions"><button data-learning-json>Export model and results JSON</button></div>';
  session.result.querySelector<HTMLButtonElement>('[data-learning-json]')!.onclick=()=>download(
    session.key+'.json',JSON.stringify({version,model:session.key,settings:Object.fromEntries(params),data},null,2),'application/json');
}
function mountPoisson(host:HTMLElement){
  const session=new LabSession(host,'pinn-poisson','Physics-Informed Neural Solver',
    'Train a shallow tanh network on the residual of a one-dimensional Poisson equation.',
    numberField('amplitude','Source amplitude',1,-10,10,.1)+
    numberField('left','Left boundary value',0,-5,5,.1)+numberField('right','Right boundary value',0,-5,5,.1)+
    numberField('width','Hidden features',20,4,24)+seed);
  function calculate(){
    const p=session.params(), n=(k:string)=>Number(p.get(k));
    void session.run(async()=>trainPoisson(n('amplitude'),n('left'),n('right'),n('width'),n('seed')),d=>finish(session,
      heading('Physics-informed random-feature network','Poisson solution and residual')+
      metrics([['Initial collocation mean-square loss',d.initialLoss],['Trained collocation mean-square loss',d.trainingLoss],
        ['Maximum error vs analytical solution',d.maxError],['Residual RMS on evaluation grid',d.residualRms]])+
      plot([curve('Learned field',d.x,d.fit),curve('Analytical solution',d.x,d.exact,amber,true),
        curve('Centered finite difference',d.x,d.fd,green,true)],'x / dimensionless','u / dimensionless','Dirichlet Poisson solution')+
      plot([curve('Physical residual',d.x,d.residual)],'x / dimensionless','−u″ − f / dimensionless','Residual on 257 points')+
      assumptions('The equation is −u″ = A sin(πx) for x in [0,1]. A linear boundary interpolant plus x(1−x) times a tanh layer enforces both endpoints. Seeded hidden slopes and stratified centers are fixed. The output weights minimize a ridge-regularized squared residual at 64 collocation points. The analytical curve and centered finite-difference curve are separate benchmark calculations.')+
      `<p><a href="${refs.poisson}" target="_blank" rel="noreferrer">Physics-informed neural networks reference</a></p>`,d,p));
  }
  session.form.onsubmit=e=>{e.preventDefault();calculate();};calculate();return session.dispose;
}

function mountOscillator(host:HTMLElement){
  const session=new LabSession(host,'neural-oscillator','Variational Neural Wavefunction',
    'Minimize the Rayleigh quotient of a bounded neural trial state for the quantum harmonic oscillator.',
    numberField('omega','Oscillator frequency / atomic units',1,.25,3,.05)+numberField('epochs','Optimization steps',140,10,250));
  function calculate(){
    const p=session.params(),omega=Number(p.get('omega'));
    void session.run(async()=>variationalOscillator(omega,Number(p.get('epochs'))),d=>finish(session,
      heading('Variational tanh trial state / one particle','Harmonic oscillator ground-state benchmark')+
      metrics([['Variational energy / Eₕ',d.energy],['Analytical ground energy / Eₕ',omega/2],['Finite-difference ground energy / Eₕ',d.fd],
        ['Wavefunction L² difference',d.l2]])+
      plot([curve('Trained state',d.x,d.wave),curve('Analytical state',d.x,d.exact,amber,true)],
        'x / a₀','Wavefunction / a₀⁻½','Normalized wavefunction')+
      plot([curve('Absolute energy error',d.history.map((_,i)=>i),d.history.map(e=>Math.abs(e-omega/2)))],
        'Optimization step','Absolute error / Eₕ','Variational optimization progress')+
      assumptions('The trial state is exp(−αx²/2) times [1 + w tanh²(x)], with electron mass, α > 0, and constrained w. A deterministic coordinate search minimizes kinetic plus harmonic potential energy integrated by Simpson quadrature on [−12,12] a₀. The finite-difference benchmark solves a separate Dirichlet Hamiltonian. The analytic ground state is within the trial family, so this benchmark tests the optimizer on a known one-electron problem.')+
      `<p><a href="${refs.oscillator}" target="_blank" rel="noreferrer">Variational neural quantum states reference</a></p>`,d,p));
  }
  session.form.onsubmit=e=>{e.preventDefault();calculate();};calculate();return session.dispose;
}

function mountInverse(host:HTMLElement){
  const session=new LabSession(host,'exponential-inverse','Inverse Problems',
    'Estimate the positive decay rate of a single exponential from a seeded benchmark or imported observations.',
    `<label>Data source<select name="source" required><option value="synthetic">Seeded synthetic observations</option><option value="csv">Imported CSV</option></select></label>
    <fieldset data-synthetic>${numberField('rate','Synthetic true rate / per time unit',.8,.05,5,.05)}
    ${numberField('noise','Synthetic noise standard deviation',.04,0,.25,.005)}${seed}</fieldset>
    <label data-csv-field hidden>Observation CSV, two columns t,y<input type="file" accept=".csv,text/csv" data-observations></label>
    ${numberField('lower','Minimum fitted rate / per time unit',.05,.001,10,'any')}
    ${numberField('upper','Maximum fitted rate / per time unit',5,.001,10,'any')}`);
  const file=session.form.querySelector<HTMLInputElement>('[data-observations]')!;
  function toggle(){
    const useFile=session.params().get('source')==='csv';
    file.required=useFile;file.disabled=file.closest('label')!.hidden=!useFile;
    const group=session.form.querySelector<HTMLFieldSetElement>('[data-synthetic]')!;group.disabled=group.hidden=useFile;
  }
  function calculate(){
    toggle();
    if(!session.form.reportValidity())return;
    const p=session.params(), n=(k:string)=>Number(p.get(k)), selected=file.files?.[0];
    void session.run(async()=>{
      const imported=p.get('source')==='csv';
      if(imported&&(!selected||selected.size>16384))throw new Error('Choose an observation CSV up to 16 KiB.');
      const observations=imported?parseObservationCsv(await selected!.text()):syntheticObservations(n('rate'),n('noise'),n('seed'));
      return fitExponential(observations,n('lower'),n('upper'));
    },d=>{
      const stats:[string,number|string][]=[['Fitted rate / per time unit',d.rate],['Fitted amplitude at first observation',d.amp],
        ['Residual RMS',d.rms],['Rate standard error / per time unit',d.uncertainty??'Unavailable']];
      if(p.get('source')==='synthetic')stats.push(['Known synthetic rate / per time unit',n('rate')]);
      finish(session,heading('Constrained least squares / single exponential','Fitted decay rate and residuals')+metrics(stats)+
        (d.boundary?'<p class="callout">The fit reaches a rate bound. Uncertainty assumes an interior solution.</p>':'')+
        plot([curve('Observations',d.t,d.observed,amber,true),curve('Fitted exponential',d.t,d.fit)],
          'Time / input units','Observed signal','Exponential fit')+
        plot([curve('Residual',d.t,d.residual)],'Time / input units','Observed minus fitted','Fit residuals')+
        plot([curve('Best squared residual sum',d.history.map((_,i)=>i),d.history)],'Refinement step','Sum of squared residuals','Optimization progress')+
        assumptions('The predicted signal is A exp[−λ(t−t₀)] with A ≥ 0. For each candidate rate, the best amplitude is found analytically. A bounded grid scan and golden-section search refine the rate. The local linearized standard error assumes independent, equal-variance errors and an identifiable interior fit. The synthetic example adds reproducible Gaussian noise. CSV observations are processed in this browser.'),d,p);
    });
  }
  session.form.addEventListener('change',toggle);session.form.onsubmit=e=>{e.preventDefault();calculate();};
  toggle();
  if(session.params().get('source')!=='csv')calculate();
  return session.dispose;
}

function mountPair(host:HTMLElement){
  const session=new LabSession(host,'learned-pair','Learned Interatomic Pair Potential',
    'Fit a radial-basis energy model to an analytic Lennard–Jones curve, then validate predicted energies and forces at held-out distances.',
    numberField('epsilon','Reference well depth / eV',.4,.1,5,.01)+numberField('sigma','Reference length σ / Å',2.4,.5,5,.01)+
    numberField('count','Training distances',34,10,50));
  function calculate(){
    const p=session.params(), n=(k:string)=>Number(p.get(k));
    void session.run(async()=>fitPairPotential(n('epsilon'),n('sigma'),n('count')),d=>finish(session,
      heading('Radial-basis regression / synthetic reference','Held-out pair energy and force')+
      metrics([['Training energy RMS / eV',d.trainEnergyRms],['Held-out energy RMS / eV',d.energyRms],
        ['Held-out force RMS / eV Å⁻¹',d.forceRms],['Held-out distances',String(d.x.length)]])+
      plot([curve('Regression',d.x,d.predictedEnergy),curve('Analytical Lennard–Jones',d.x,d.exactEnergy,amber,true)],
        'Separation / Å','Pair energy / eV','Energy at held-out distances')+
      plot([curve('Negative energy derivative',d.x,d.predictedForce),curve('Analytical Lennard–Jones',d.x,d.exactForce,amber,true)],
        'Separation / Å','Radial force / eV Å⁻¹','Force at held-out distances')+
      assumptions('The model uses 24 Gaussian features of reciprocal separation. Ridge fitting uses synthetic energy and force targets between 0.95σ and 2.6σ. Validation points lie halfway between training distances. The force is the analytic negative derivative of the learned energy. Errors measure interpolation of one specified pair law and provide no guarantee for real materials, many-body effects or extrapolation.'),d,p));
  }
  session.form.onsubmit=e=>{e.preventDefault();calculate();};calculate();return session.dispose;
}

const mountPolarizability=lazyMount(async()=>(await import('./polarizability')).mountPolarizability);
const tools={poisson:mountPoisson,oscillator:mountOscillator,inverse:mountInverse,pair:mountPair,polarizability:mountPolarizability};
export function mountScientificLearning(host:HTMLElement){
  host.innerHTML=`<nav class="experiment-nav" aria-label="AI for Science tools">
    <button data-learning="poisson">Physics-informed solver</button><button data-learning="oscillator">Neural wavefunction</button>
    <button data-learning="inverse">Inverse problems</button><button data-learning="pair">Learned pair potential</button>
    <button data-learning="polarizability">Molecular property prediction</button></nav><div data-learning-host></div>`;
  const target=host.querySelector<HTMLElement>('[data-learning-host]')!;
  return mountTools(host,'learning',target,key=>tools[key as keyof typeof tools](target),'poisson');
}
