import { mountTools } from '../app/route';
import { plot } from '../components/plot';
import { csv } from '../services/export';
import { decayExperiment, evaluation, evaluationUrl, magicNumbers, nuclearProperties, nuclides, year } from '../science/nuclear/nuclides';
import { hydrogenHyperfine, hydrogenReferenceHz } from '../science/nuclear/hyperfine';
import { mountIonization } from './ionization';
import { assumptions, LabSession, numberField } from './session';
import './quantum-experiments.css';

const ids=Object.keys(nuclides);
const nuclideOptions=ids.map(id=>`<option value="${id}" ${id==='C-14'?'selected':''}>${id}</option>`).join('');
function timeLabel(seconds:number|null){
  if(!seconds)return 'Stable in this evaluation';
  if(seconds>=year)return `${(seconds/year).toPrecision(5)} years`;
  if(seconds>=86400)return `${(seconds/86400).toPrecision(5)} days`;
  if(seconds>=3600)return `${(seconds/3600).toPrecision(5)} hours`;
  return `${(seconds/60).toPrecision(5)} minutes`;
}
function mountDecay(host:HTMLElement){
  const session=new LabSession(host,'nuclides','Nuclides and Decay',
    'Compare selected evaluated isotopes and model both expected and sampled decay populations.',
    `<label>Nuclide<select name="parent" required>${nuclideOptions}</select></label>
    <label>Comparison nuclide<select name="compare" required>${nuclideOptions.replace(' selected','').replace('value="C-12"','value="C-12" selected')}</select></label>
    ${numberField('count','Initial nuclei',5000,1,20000)}
    ${numberField('length','Duration / parent half-lives',5,.1,20,'any')}
    ${numberField('seed','Sampling seed',42,0,4294967295)}`);
  function calculate(){
    const params=session.params(), parent=params.get('parent')!, compare=params.get('compare')!;
    const count=Number(params.get('count')), halfLives=Number(params.get('length')),seed=Number(params.get('seed'));
    void session.run(async()=>decayExperiment(parent,count,halfLives,seed),data=>{
      const table=[parent,compare].map(id=>{
        const row=nuclides[id], prep=nuclearProperties(row);
        return `<tr><th scope="row">${id}</th><td>${row.z}</td><td>${prep.neutrons}</td><td>${row.a}</td><td>${prep.mass.toFixed(8)}</td>
          <td>${row.abundance??'—'}</td><td>${row.spin}</td><td>${timeLabel(row.halfLife)}</td><td>${row.mode??'—'}</td>
          <td>${prep.bindingMeV.toFixed(4)}</td><td>${prep.massDefect.toFixed(6)}</td></tr>`;
      }).join('');
      const colors=['#68cce7','#efad79','#9bd6b6'];
      const time=data.frames.map(row=>row.time/(nuclides[parent].halfLife??1));
      const curves=data.ids.flatMap((id,i)=>[
        {label:id+' expected',x:time,y:data.frames.map(f=>f.expected[i]),color:colors[i]},
        {label:id+' sampled',x:time,y:data.frames.map(f=>f.observed[i]),color:colors[i],dashed:true},
      ]);
      const binding=Object.entries(nuclides).filter(([_,nuclide])=>!nuclide.isomer).sort((a,b)=>a[1].a-b[1].a);
      const chartTitle='Selected ground-state binding energies';
      const perNucleon=plot([{label:evaluation,x:binding.map(([_,n])=>n.a),
        y:binding.map(([_,n])=>nuclearProperties(n).bindingPerNucleon),color:'#9bd6b6'}],
        'Nucleon count A','Binding energy / MeV per nucleon',chartTitle);
      const chart=ids.filter(id=>!nuclides[id].isomer).map(id=>{
        const row=nuclides[id], x=49+(row.a-row.z)*3.91,y=312-row.z*3.18;
        const active=[parent,compare].includes(id);
        return `<circle cx="${x}" cy="${y}" r="${active?6:4}" fill="${active?'#fff':row.halfLife?'#efad79':'#8edcf0'}"><title>${id}</title></circle>`;
      }).join('');
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">${evaluation} / selected offline records</span>
        <h2>Isotope comparison</h2><p>Half-lives, spin/parity, composition and binding derived from the evaluated masses.</p></div>
        <div class="lab-table-scroll"><table><caption>Selected nuclide properties</caption><thead><tr>
          <th scope="col">Nuclide</th><th scope="col">Z</th><th scope="col">N</th><th scope="col">A</th>
          <th scope="col">Atomic mass / u</th><th scope="col">Abundance / %</th><th scope="col">Spin-parity</th><th scope="col">Half-life</th>
          <th scope="col">Mode</th><th scope="col">Binding / MeV</th><th scope="col">Mass defect / u</th></tr></thead>
          <tbody>${table}</tbody></table></div>
        <p><a href="${evaluationUrl}" target="_blank" rel="noreferrer">AMDC evaluation and citation</a></p>
        ${curves.length?`<h3>Serial chain</h3><p>${data.ids.map((id,i)=>i===0?id:` ${nuclides[data.ids[i-1]].mode} → ${id}`).join('')}</p>
          ${plot(curves,'Time / parent half-lives','Population','Exact expectation and seeded decay trials')}
          <p>Initial total activity ${data.frames[0].activity.toExponential(5)} Bq · final ${data.frames.at(-1)!.activity.toExponential(5)} Bq.</p>
          <div class="lab-actions"><button data-decay-csv>Export decay CSV</button></div>`:'<p>The selected initial nuclide is tabulated as stable.</p>'}
        <h3>Chart of selected nuclides</h3>
        <svg class="quantum-diagram" viewBox="0 0 590 355" role="img" aria-label="Nuclide chart by proton and neutron counts, stable cyan and decaying amber">
          <path d="M45 33V312H562" fill="none" stroke="#b8c5d0"/>${chart}
          <text x="305" y="343" fill="#b8c5d0" text-anchor="middle">Neutron count N</text>
          <text x="19" y="175" fill="#b8c5d0" text-anchor="middle" transform="rotate(-90 19 175)">Proton count Z</text></svg>
        <p>Closed-shell counts in the introductory nuclear shell model are ${magicNumbers.join(', ')}. The chart plots selected ground states.</p>
        ${perNucleon}
        ${assumptions('The selected serial chains feed one daughter per transition. Exponential waiting times drive independent stochastic trials. For Ba-137m, the evaluated isomeric transition includes gamma emission and internal conversion. Binding uses the neutral-atom mass convention with electron binding differences omitted. The exhibit does not calculate shell-model energies or unlisted branching fractions.')}`;
      session.result.querySelector<HTMLButtonElement>('[data-decay-csv]')?.addEventListener('click',()=>csv('nuclear-decay.csv',
        `${evaluation} / exponential serial decay`,params.toString(),
        [['time_s','activity_Bq',...data.ids.flatMap(id=>[id+' expected',id+' observed'])],
          ...data.frames.map(f=>[f.time,f.activity,...f.expected.flatMap((n,i)=>[n,f.observed[i]])])]));
    });
  }
  session.form.onsubmit=event=>{event.preventDefault();calculate();};calculate();return session.dispose;
}
function mountHyperfine(host:HTMLElement) {
  const session=new LabSession(host,'hyperfine','Hydrogen Hyperfine Structure',
    'Compare spin multiplets of hydrogen nS states using the leading magnetic contact term.',
    numberField('n','Principal quantum number n',1,1,8));
  function calculate(){
    const n=Number(session.params().get('n'));
    void session.run(async()=>hydrogenHyperfine(n),result=>{
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">Fermi contact approximation / Hydrogen-1</span>
        <h2>Singlet and triplet splitting</h2><p>For an S state, the electron couples to the proton spin through the contact interaction A I·J.</p></div>
        <dl class="result-metrics"><div><dt>Splitting frequency</dt><dd>${(result.frequency/1e6).toFixed(6)} MHz</dd></div>
        <div><dt>Vacuum transition wavelength</dt><dd>${(result.wavelengthM*100).toFixed(4)} cm</dd></div>
        ${n===1?`<div><dt>Measured ground-state reference</dt><dd>${(hydrogenReferenceHz/1e6).toFixed(9)} MHz</dd></div>
          <div><dt>Approximation error</dt><dd>${(result.frequency-hydrogenReferenceHz).toFixed(0)} Hz</dd></div>`:''}</dl>
        <div class="lab-table-scroll"><table><caption>Zero-field energy shifts about the spin centroid</caption>
        <thead><tr><th scope="col">F</th><th scope="col">mF</th><th scope="col">Shift / Eₕ</th></tr></thead>
        <tbody>${result.states.map(s=>`<tr><td>${s.f}</td><td>${s.m}</td><td>${s.energy.toExponential(7)}</td></tr>`).join('')}</tbody></table></div>
        <p><a href="https://tf.nist.gov/general/pdf/13.pdf" target="_blank" rel="noreferrer">Hydrogen maser measurement (NBS/NIST)</a></p>
        ${assumptions('The Fermi term uses point magnetic moments, reduced mass, and the nonrelativistic nS density at the nucleus. The splitting scales as n⁻³. The calculation omits radiative and finite-proton-structure corrections. F = 1 and F = 0 denote the coupled spin quantum numbers.')}`;
    });
  }
  session.form.onsubmit=event=>{event.preventDefault();calculate();};calculate();return session.dispose;
}

export function mountNuclear(host:HTMLElement){
  host.innerHTML='<nav class="experiment-nav" aria-label="Atomic and nuclear tools"><button data-nuclear="decay">Nuclides and decay</button><button data-nuclear="hyperfine">Hydrogen hyperfine</button><button data-nuclear="ionization">Successive ionization</button></nav><div data-nuclear-host></div>';
  const target=host.querySelector<HTMLElement>('[data-nuclear-host]')!;
  return mountTools(host,'nuclear',target,key=>key==='hyperfine'?mountHyperfine(target):key==='ionization'?mountIonization(target):mountDecay(target),'decay');
}
