import { coherentDrive } from '../science/coherent-drive';
import { esc } from '../components/dom';
import { plot } from '../components/plot';
import { csv, download } from '../services/export';
import { assumptions, LabSession, numberField, speciesField, speciesParams } from './session';
import { type Transition, stateFields, polarizationField } from './spectroscopy-state';
import './photon-drive.css';

const approximation = 'A single electric-dipole component drives two selected states in a rectangular classical pulse. The rotating-wave approximation neglects counter-rotating terms and all other states, including degenerate states that can respond under other polarizations. The model excludes spontaneous emission, collisions, ionization and relaxation. The calculated line shape shows transfer after the chosen pulse and depends on field amplitude and pulse duration.';

export function mountPhotonDrive(host: HTMLElement) {
  const controls = `${speciesField}${stateFields('i_', 'Lower state', 1, 0)}${stateFields('f_', 'Upper state', 2, 1)}${polarizationField(false)}
    <label>Initial population<select name="preparation"><option value="lower">Lower state · absorption</option><option value="upper">Upper state · stimulated emission</option></select></label>
    ${numberField('field', 'Peak electric field / V m⁻¹', 53000, 0, 1e6)}
    ${numberField('detuning', 'Laser detuning / GHz (laser − resonance)', 0, -50, 50, 0.001)}
    ${numberField('duration', 'Pulse duration / ns', 1, 0.001, 1000, 0.001)}`;
  const session = new LabSession(host, 'photon-drive', 'Photon–Atom Interaction', 'Drive a hydrogenic transition with a coherent rectangular pulse and compare the two state populations.', controls);
  const calculate = () => {
    if (!session.form.reportValidity()) return;
    const params = speciesParams(session.params());
    const drive = {
      preparation: params.get('preparation') === 'upper' ? 'upper' as const : 'lower' as const,
      fieldVPerM: Number(params.get('field')),
      durationNs: Number(params.get('duration')),
      detuningGHz: Number(params.get('detuning')),
    };
    const query = new URLSearchParams(params);
    for (const key of ['preparation', 'field', 'duration', 'detuning']) query.delete(key);
    void session.run<{ transition: Transition }>(`/api/spectroscopy?${query}`, ({ transition }) => {
      if (transition.delta_ev <= 0) throw new Error('The upper state must have higher energy than the lower state');
      const d = coherentDrive({ ...drive, transitionHz: transition.frequency_hz, dipoleSquaredA0: transition.allowed ? transition.dipole_squared_a0 : 0 });
      const from = drive.preparation === 'upper' ? 'Upper → lower · stimulated emission' : 'Lower → upper · absorption';
      const initialLabels = ['i_', 'f_'].map(prefix => `n=${query.get(prefix + 'n')}, l=${query.get(prefix + 'l')}, mₗ=${query.get(prefix + 'm')}, mₛ=${query.get(prefix + 'spin')}`);
      session.result.innerHTML = `<div class="result-heading"><span class="method-badge">${d.classification.toUpperCase()}</span>
        <h2>${(100 * d.finalTransfer).toFixed(2)}% <small>transferred at end of pulse</small></h2><p>${from} · ${transition.allowed ? 'E1 allowed for the chosen component' : 'E1 forbidden for the chosen states or component'}</p></div>
        <dl class="result-metrics"><div><dt>Laser vacuum wavelength</dt><dd>${d.laserNm.toFixed(6)} nm</dd></div><div><dt>Laser frequency</dt><dd>${d.laserHz.toPrecision(10)} Hz</dd></div><div><dt>Photon energy</dt><dd>${d.photonEv.toPrecision(9)} eV</dd></div><div><dt>Dipole magnitude</dt><dd>${Math.sqrt(d.dipoleSquaredA0).toPrecision(6)} e a₀</dd></div><div><dt>Resonant Rabi frequency Ω/2π</dt><dd>${(d.rabiHz / 1e9).toPrecision(5)} GHz</dd></div><div><dt>Resonant π-pulse time</dt><dd>${d.resonantPiPulseNs?.toPrecision(5) ?? '—'} ns</dd></div></dl>
        <figure class="drive-levels" aria-label="Selected energy levels"><div><strong>Upper</strong><span>${esc(initialLabels[1])}</span></div><figcaption>Level gap ${transition.delta_ev.toPrecision(6)} eV · ${from}</figcaption><div><strong>Lower</strong><span>${esc(initialLabels[0])}</span></div></figure>
        ${plot([{ label:'Lower state', color:'#8ed5b0', x:d.timeNs, y:d.lowerPopulation }, { label:'Upper state', color:'#59c8e8', x:d.timeNs, y:d.upperPopulation }], 'Time / ns', 'Population', 'Coherent state populations', [0,1])}
        ${plot([{ label:'End-of-pulse transfer', color:'#efad79', x:d.detuningScanGHz, y:d.transferSpectrum }], 'Laser detuning / GHz', 'Transfer probability', 'Rectangular-pulse response', [0,1])}
        <p class="lab-explanation">P<sub>transfer</sub>(t) = (Ω² / (Ω² + Δ²)) sin²(√(Ω² + Δ²) t / 2), with Ω = |d|E/ℏ and angular detuning Δ = 2π(f − f₀).</p>
        <div class="lab-actions"><button data-drive-csv>Export CSV</button><button data-drive-json>Export JSON</button></div>${assumptions(approximation)}`;
      session.result.querySelector('[data-drive-csv]')!.addEventListener('click', () => csv('photon-drive.csv', d.model, params.toString(), [
        ['time_ns', 'population_lower', 'population_upper'], ...d.timeNs.map((t, i) => [t, d.lowerPopulation[i], d.upperPopulation[i]]), [],
        ['detuning_GHz', 'transfer_probability'], ...d.detuningScanGHz.map((f, i) => [f, d.transferSpectrum[i]]),
      ]));
      session.result.querySelector('[data-drive-json]')!.addEventListener('click', () => download('photon-drive.json', JSON.stringify({ ...d, assumptions: approximation, transition, parameters: Object.fromEntries(params) }, null, 2), 'application/json'));
    });
  };
  session.form.onsubmit = event => { event.preventDefault(); calculate(); };
  calculate();
  return session.dispose;
}
