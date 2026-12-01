import { esc } from '../components/dom';
import { plot } from '../components/plot';
import { csv } from '../services/export';
import { ionization, ionizationSource, ionizationVersion } from '../science/nuclear/ionization';
import { assumptions, LabSession } from './session';

const elements:Record<string,string>={'1':'Hydrogen','2':'Helium','3':'Lithium','6':'Carbon','8':'Oxygen','24':'Chromium','29':'Copper'};
export function mountIonization(host:HTMLElement) {
  const session=new LabSession(host,'successive-ionization','Successive Ionization',
    'Step through neutral atoms and cations using evaluated ground-state ionization energies.',
    `<label>Element<select name="element" required>${Object.entries(elements).map(([z,name])=>`<option value="${z}">${name}</option>`).join('')}</select></label>`);
  function calculate(){
    const element=session.params().get('element')!, rows=ionization[element];
    void session.run(async()=>{
      if(!rows?.length)throw new Error('Select a tabulated element.');
      return rows;
    }, steps=>{
      let cumulative=0;
      const heights=[0,...steps.map(step=>cumulative+=step.energyEv)], charges=heights.map((_,i)=>i);
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">${ionizationVersion} / reference data</span>
        <h2>${elements[element]} charge states</h2><p>Each step uses the next evaluated ionization energy for the ground state.</p></div>
        <div data-ion-state></div>
        <div class="lab-actions"><button data-ionize>Remove one electron</button><button data-recombine>Add one electron</button>
          <button data-ion-csv>Export ionization CSV</button></div>
        ${plot([{label:'Cumulative removal',x:charges,y:heights,color:'#68cce7'}],'Ion charge','Cumulative energy / eV','Energy relative to the neutral ground state')}
        <div class="lab-table-scroll"><table><caption>Ground configurations and successive ionization energies</caption><thead><tr>
        <th scope="col">Initial charge</th><th scope="col">Ground configuration</th><th scope="col">Next threshold / eV</th>
        <th scope="col">Uncertainty / eV</th><th scope="col">Evaluation</th></tr></thead>
        <tbody>${steps.map(s=>`<tr><th scope="row">${s.charge}</th><td>${esc(s.config.replaceAll('.',' '))}</td>
          <td>${s.energyEv}</td><td>${s.uncertaintyEv??'—'}</td><td>${s.notation==='()'?'Theoretical or nonexperimental':s.notation==='[]'?'Semi-empirical':'Evaluated data'}</td></tr>`).join('')}</tbody></table></div>
        <p><a href="${ionizationSource}" target="_blank" rel="noreferrer">NIST ionization-energy query and source notes</a></p>
        ${assumptions('Configurations use the source notation, which can omit inner shells. Electron count is Z minus charge. Adding an electron here reverses a tabulated positive-ion transition and releases its threshold energy if both states are ground states. Negative ions and electron affinities are outside the tabulated sequence. The table lists occupied ground configurations; excited orbitals can be explored separately.')}`;
      const state=session.result.querySelector<HTMLElement>('[data-ion-state]')!;
      const ionize=session.result.querySelector<HTMLButtonElement>('[data-ionize]')!;
      const recombine=session.result.querySelector<HTMLButtonElement>('[data-recombine]')!;
      let charge=0;
      const draw=()=>{
        const row=steps[charge];
        state.innerHTML=`<dl class="result-metrics"><div><dt>Charge</dt><dd data-ion-charge>${charge===0?'0':'+'+charge}</dd></div>
          <div><dt>Electrons</dt><dd>${Number(element)-charge}</dd></div>
          <div><dt>Occupied ground configuration</dt><dd>${row?esc(row.config.replaceAll('.',' ')):'Bare nucleus'}</dd></div>
          <div><dt>Next removal threshold</dt><dd>${row?row.energyEv+' eV':'—'}</dd></div>
          <div><dt>Ground-state recombination energy</dt><dd>${charge?steps[charge-1].energyEv+' eV released':'—'}</dd></div></dl>`;
        ionize.disabled=charge===steps.length;
        recombine.disabled=charge===0;
      };
      ionize.onclick=()=>{charge++;draw();};
      recombine.onclick=()=>{charge--;draw();};
      draw();
      session.result.querySelector<HTMLButtonElement>('[data-ion-csv]')!.onclick=()=>csv('successive-ionization.csv',ionizationVersion,
        'atomic_number='+element,[['charge','ground_configuration','ionization_eV','uncertainty_eV','NIST_notation'],
        ...steps.map(s=>[s.charge,s.config,s.energyEv,s.uncertaintyEv??'',s.notation])]);
    });
  }
  session.form.onsubmit=event=>{event.preventDefault();calculate();};calculate();return session.dispose;
}
