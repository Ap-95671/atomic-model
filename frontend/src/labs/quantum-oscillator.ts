import { Playback } from '../components/playback';
import { plot } from '../components/plot';
import { csv } from '../services/export';
import { oscillator, oscillatorSpectrum, type OscillatorConfig } from '../science/experiments/oscillator';
import { assumptions, LabSession, numberField } from './session';

export function mountOscillator(host: HTMLElement) {
  const session = new LabSession(host,'oscillator','Quantum Harmonic Oscillator',
    'Evolve Hermite eigenstates and compare analytical energies with a finite-difference Hamiltonian.', `
      <label>Initial state<select name="state"><option value="eigen">Energy eigenstate</option><option value="pair">Adjacent-level superposition</option>
      <option value="coherent">Coherent state</option></select></label>
      ${numberField('level','Energy level n / lower level',0,0,8)}
      ${numberField('weight','Upper-level probability',.5,0,1,.05)}
      ${numberField('alpha','Coherent amplitude |α|',1.2,0,2,.05)}
      ${numberField('phase','Relative phase or arg(α) / degrees',0,-360,360,'any')}
      ${numberField('mass','Mass / electron masses',1,.1,10,'any')}
      ${numberField('omega','Angular frequency / atomic units',1,.05,4,'any')}`);
  let playback: Playback | undefined;
  const updateFields = () => {
    const state = session.params().get('state');
    for (const [name, visible] of [['level',state !== 'coherent'], ['weight',state === 'pair'],
      ['alpha',state === 'coherent'], ['phase',state !== 'eigen']] as const) {
      const field = session.form.elements.namedItem(name) as HTMLInputElement;
      field.closest('label')!.hidden = field.disabled = !visible;
    }
  };
  function calculate() {
    updateFields();
    if (!session.form.reportValidity()) return;
    playback?.dispose();
    const params = session.params(), n = (key: string) => Number(params.get(key));
    const omega = n('omega');
    void session.run(async () => {
      const state = params.get('state') as OscillatorConfig['state'];
      const model = oscillator({state, level:state==='coherent' ? 0 : n('level'),
        weight:state==='pair' ? n('weight') : 0, alpha:state==='coherent' ? n('alpha') : 0,
        phase:state==='eigen' ? 0 : n('phase'),mass:n('mass'),omega});
      return {model, coarse:oscillatorSpectrum(omega,128,10), fine:oscillatorSpectrum(omega,256,10)};
    }, ({model,coarse,fine}) => {
      const peak = 1.5 / model.length;
      session.result.innerHTML = `<div class="result-heading"><span class="method-badge">Analytical Hermite basis / numerical spectrum comparison</span>
        <h2>Oscillator state evolution</h2><p>Eₙ = ω(n + ½) in atomic units. The oscillator length is ${model.length.toFixed(5)} a₀.</p></div>
        <div data-oscillator-playback></div>
        <dl class="result-metrics"><div><dt>Energy expectation / Eₕ</dt><dd data-oscillator-energy>${model.energy.toFixed(7)}</dd></div>
        <div><dt>Position expectation / a₀</dt><dd data-oscillator-x></dd></div><div><dt>Momentum expectation / ℏ a₀⁻¹</dt><dd data-oscillator-p></dd></div>
        <div><dt>Integrated displayed density</dt><dd data-oscillator-norm></dd></div></dl>
        <div data-oscillator-wave></div>
        <label>Wave display<select data-oscillator-display><option value="density">Probability density</option><option value="phase">Phase angle</option>
        <option value="components">Real and imaginary amplitudes</option></select></label>
        <div data-oscillator-classical></div>
        <p class="lab-explanation">The comparison uses a classical trajectory initialized at its positive turning point with total energy ⟨H⟩.</p>
        <div class="lab-table-scroll"><table><caption>Analytical energies and finite-difference convergence / Eₕ</caption>
        <thead><tr><th scope="col">n</th><th scope="col">Analytical</th><th scope="col">128 cells</th><th scope="col">256 cells</th><th scope="col">256-cell absolute error</th></tr></thead>
        <tbody>${fine.map((value,i) => `<tr><th scope="row">${i}</th><td>${(omega*(i+.5)).toFixed(7)}</td><td>${coarse[i].toFixed(7)}</td><td>${value.toFixed(7)}</td><td>${Math.abs(value - omega*(i+.5)).toExponential(3)}</td></tr>`).join('')}</tbody></table></div>
        <div class="lab-actions"><button data-oscillator-export>Export current frame CSV</button></div>
        ${assumptions('The wavefunction uses normalized Hermite functions on the real line, with phases exp(−iEₙt). Coherent states keep levels 0–32 and normalize the retained coefficients. The numerical comparison uses centered second differences with hard walls at ±10 oscillator lengths. The grid energies have finite-spacing and finite-domain errors.')}`;

      const clock = Array.from({length:101},(_,i) => model.period * i / 100);
      session.result.querySelector('[data-oscillator-classical]')!.innerHTML = plot([
        {label:'Quantum ⟨x⟩',x:clock,y:clock.map(time => model.motion(time).meanX),color:'#68cce7'},
        {label:'Classical x',x:clock,y:clock.map(time => model.motion(time).classicalX),color:'#efad79',dashed:true},
      ], 'Time / atomic units','Position / a₀','Classical trajectory and quantum position expectation');
      const display = session.result.querySelector<HTMLSelectElement>('[data-oscillator-display]')!;
      let currentTime = 0;
      function draw(time: number) {
        currentTime = time;
        const frame = model.frame(time), x = model.x;
        session.result.querySelector('[data-oscillator-x]')!.textContent = frame.meanX.toFixed(6);
        session.result.querySelector('[data-oscillator-p]')!.textContent = frame.meanP.toFixed(6);
        session.result.querySelector('[data-oscillator-norm]')!.textContent = frame.gridNorm.toFixed(8);
        const output = session.result.querySelector('[data-oscillator-wave]')!;
        if (display.value === 'phase') {
          output.innerHTML = plot([{label:'arg(ψ)',x,y:frame.phase,color:'#efad79'}],'Position / a₀','Phase / rad',
            'Phase angle (gaps at low density and phase wraps)',[-Math.PI,Math.PI],Math.PI);
        } else if (display.value === 'components') {
          output.innerHTML = plot([{label:'Real ψ',x,y:frame.real,color:'#68cce7'},
            {label:'Imaginary ψ',x,y:frame.imag,color:'#efad79',dashed:true}],
            'Position / a₀','Amplitude / a₀⁻½','Complex wavefunction',[-Math.sqrt(peak),Math.sqrt(peak)]);
        } else {
          output.innerHTML = plot([{label:'|ψ|²',x,y:frame.density,color:'#68cce7'}],
            'Position / a₀','Density / a₀⁻¹','Wavefunction probability density',[0,peak]);
        }
      }
      display.onchange = () => draw(currentTime);
      playback = new Playback(session.result.querySelector('[data-oscillator-playback]')!,model.period,model.period/6,draw,
        'Time / atomic units',false,{step:model.period/100});
      session.result.querySelector<HTMLButtonElement>('[data-oscillator-export]')!.onclick = () => {
        const frame = model.frame(currentTime);
        csv('harmonic-oscillator.csv','Hermite basis / oscillator in atomic units',params.toString()+'&time_au='+currentTime,
          [['x_a0','real_psi','imag_psi','density_per_a0','phase_rad'],...model.x.map((x,i) =>
            [x,frame.real[i],frame.imag[i],frame.density[i],Number.isFinite(frame.phase[i]) ? frame.phase[i] : ''])]);
      };
    });
  }
  session.form.addEventListener('input',()=>{playback?.pause();updateFields();});
  session.form.addEventListener('change',()=>{playback?.pause();updateFields();});
  session.form.onsubmit = event => {event.preventDefault();calculate();};
  calculate();
  return () => {playback?.dispose();session.dispose();};
}
