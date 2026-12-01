import { Playback } from '../components/playback';
import { plot } from '../components/plot';
import { csv } from '../services/export';
import { chainModes, thermalOccupation, toTerahertz, type Chain } from '../science/materials/phonons';
import { assumptions, LabSession, numberField } from './session';
import './quantum-experiments.css';

const model = 'Analytical phonons / harmonic nearest-neighbor chain';

export function mountPhonons(host: HTMLElement) {
  const session = new LabSession(host,'phonons','Phonons in Harmonic Chains',
    'Inspect acoustic and optical modes of an infinite chain with nearest-neighbor springs.',`
    <label>Cell model<select name="kind"><option value="di">Two masses per cell</option><option value="mono">One mass per cell</option></select></label>
    ${numberField('massA','Mass A / u',12,.5,250,'any')}
    ${numberField('massB','Mass B / u',28,.5,250,'any')}
    ${numberField('spring','Spring constant / eV Å⁻²',8,.1,80,'any')}
    ${numberField('length','Primitive repeat length a / Å',4,.5,12,'any')}
    ${numberField('wavevector','Selected wavevector qa/π',.5,-1,1,'any')}
    ${numberField('temperature','Occupation temperature / K',300,0,3000,'any')}`);
  let playback: Playback | undefined;
  const setFields = () => {
    const mono = session.params().get('kind')==='mono';
    const otherMass = session.form.elements.namedItem('massB') as HTMLInputElement;
    otherMass.disabled = mono;
    otherMass.closest('label')!.hidden = mono;
  };
  function calculate() {
    setFields();
    if (!session.form.reportValidity()) return;
    playback?.dispose();
    const params = session.params(), n = (key: string) => Number(params.get(key));
    const config: Chain = {kind:params.get('kind') as Chain['kind'],massA:n('massA'),massB:params.get('kind')==='mono' ? n('massA') : n('massB'),spring:n('spring'),length:n('length')};
    void session.run(async () => {
      const mode = chainModes(config,n('wavevector'));
      const dispersion = Array.from({length:201},(_,i)=>chainModes(config,i/100-1));
      return {mode,dispersion};
    }, ({mode,dispersion}) => {
      const wavevectors = dispersion.map(point => point.k);
      const curves = [{label:'Acoustic',x:wavevectors,y:dispersion.map(point=>toTerahertz(point.acoustic.omega)),color:'#68cce7'}];
      if (mode.optical) curves.push({label:'Optical',x:wavevectors,y:dispersion.map(point=>toTerahertz(point.optical!.omega)),color:'#efad79'});
      const atomsPerCell = mode.optical ? 2 : 1;
      const sites = Array.from({length:7*atomsPerCell},(_,i)=>i);
      session.result.innerHTML = `<div class="result-heading"><span class="method-badge">${model}</span>
        <h2>Phonon dispersion and normal modes</h2><p>Selected q = ${mode.k.toPrecision(5)} Å⁻¹. The zone spans −π/a to π/a.</p></div>
        ${plot(curves,'Wavevector q / Å⁻¹','Frequency / THz','First Brillouin zone phonon dispersion')}
        <label>Mode branch<select data-phonon-branch><option value="acoustic">Acoustic</option>${mode.optical?'<option value="optical">Optical</option>':''}</select></label>
        <svg class="quantum-diagram" viewBox="0 0 620 100" role="img" aria-label="Seven cells of the selected analytical longitudinal normal mode">
          ${sites.slice(1).map(i=>`<line data-spring="${i-1}" y1="45" y2="45" stroke="#8499ac" stroke-width="3"/>`).join('')}
          ${sites.map(i=>`<circle data-site="${i}" cy="45" r="8" fill="${i%atomsPerCell ? '#efad79' : '#68cce7'}"/>`).join('')}
          <text x="310" y="84" text-anchor="middle" fill="#dbe6ef">Longitudinal displacement with schematic marker sizes</text></svg>
        <div data-phonon-playback></div>
        <dl class="result-metrics"><div><dt>Mode frequency / THz</dt><dd data-phonon-frequency></dd></div>
          <div><dt>Bose–Einstein mean occupation</dt><dd data-phonon-occupation></dd></div></dl>
        <div class="lab-actions"><button data-phonon-export>Export dispersion CSV</button></div>
        ${assumptions('The infinite chain has longitudinal motion and identical nearest-neighbor springs. The diatomic cell uses two sites separated by a/2. The mass-weighted 2×2 dynamical matrix gives the mode frequencies and eigenvectors. Positions display Re[u exp(iqx−iωt)] with arbitrary common magnification. Temperature sets the ideal quantum-mode occupation and leaves the harmonic dispersion unchanged. The zero-frequency rigid translation has no oscillator occupation.')}`;
      const branch = session.result.querySelector<HTMLSelectElement>('[data-phonon-branch]')!;
      let phase = 0;
      function draw(nextPhase: number) {
        phase = nextPhase;
        const state = branch.value==='optical' ? mode.optical! : mode.acoustic;
        const magnitude = Math.max(...state.displacement.map(Math.abs));
        const periodPhase = state.omega>0 ? 2*Math.PI*phase : 0;
        const spacing = 548/(sites.length-1);
        const positions = sites.map(i => 36+i*spacing + spacing*.22*state.displacement[i%atomsPerCell]/magnitude*
          Math.cos(mode.k*i*config.length/atomsPerCell-periodPhase));
        session.result.querySelectorAll('[data-site]').forEach((node,i)=>node.setAttribute('cx',String(positions[i])));
        session.result.querySelectorAll('[data-spring]').forEach((node,i)=>{
          node.setAttribute('x1',String(positions[i]));node.setAttribute('x2',String(positions[i+1]));
        });
        session.result.querySelector('[data-phonon-frequency]')!.textContent=toTerahertz(state.omega).toFixed(6);
        session.result.querySelector('[data-phonon-occupation]')!.textContent=thermalOccupation(state.omega,n('temperature'))?.toPrecision(5)??'Undefined for rigid translation';
      }
      playback = new Playback(session.result.querySelector('[data-phonon-playback]')!,1,.5,draw,'Fraction of mode period',false,{loop:true,step:.025});
      branch.onchange = () => draw(phase);
      session.result.querySelector<HTMLButtonElement>('[data-phonon-export]')!.onclick = () =>
        csv('chain-phonons.csv',model,params.toString(),[['q_per_angstrom','acoustic_THz','optical_THz'],
          ...dispersion.map(({k,acoustic,optical}) => [k,toTerahertz(acoustic.omega),optical ? toTerahertz(optical.omega) : ''])]);
    });
  }
  session.form.addEventListener('input',()=>{playback?.pause();setFields();});
  session.form.addEventListener('change',()=>{playback?.pause();setFields();});
  session.form.onsubmit = event=>{event.preventDefault();calculate();};
  calculate();
  return () => {playback?.dispose();session.dispose();};
}
