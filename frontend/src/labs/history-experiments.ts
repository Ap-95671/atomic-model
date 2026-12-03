import { plot } from '../components/plot';
import { ringWave, rutherfordScattering } from '../science/atomic-evolution';
import { csv } from '../services/export';

export function mountRutherford(host: HTMLElement) {
  host.innerHTML = `<h2>Rutherford scattering</h2><p class="lab-explanation">Analytical repulsive Coulomb trajectories for an α particle and a fixed point nucleus. Choose a single impact parameter and compare it with an incident beam uniform in cross-sectional area.</p>
    <div class="lab-field-grid"><label>Target nucleus<select data-z><option value="79">Gold (Z = 79)</option><option value="29">Copper (Z = 29)</option><option value="13">Aluminium (Z = 13)</option></select></label>
    <label>Incident kinetic energy / MeV<input data-energy type="range" min="0.1" max="10" step="0.1" value="5"></label>
    <label>Beam radius / fm<input data-radius type="range" min="50" max="2000" step="10" value="200"></label>
    <label>Impact parameter / fm<input data-impact type="range" min="0" max="200" step="1" value="30"></label></div><div data-scattering></div>`;
  const input = (selector: string) => host.querySelector<HTMLInputElement>(selector)!;
  const render = () => {
    const z = Number(input('[data-z]').value);
    const energy = Number(input('[data-energy]').value);
    const radius = Number(input('[data-radius]').value);
    const control = input('[data-impact]');
    control.max = String(radius);
    const impact = Number(control.value);
    const result = rutherfordScattering(z, energy, impact, radius);
    const size = result.viewRadiusFm * 1.04;
    const path = result.trajectoryFm.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(3)},${(-y).toFixed(3)}`).join(' ');
    const x = result.bins.flatMap(bin => [bin.lowerDeg, bin.lowerDeg, bin.upperDeg, bin.upperDeg]);
    const y = result.bins.flatMap(bin => [0, 100 * bin.probability, 100 * bin.probability, 0]);
    const output = host.querySelector('[data-scattering]')!;
    output.innerHTML = `<dl class="result-metrics"><div><dt>Impact parameter</dt><dd>${impact} fm</dd></div><div><dt>Deflection</dt><dd>${result.deflectionDeg.toFixed(3)}°</dd></div><div><dt>Closest approach</dt><dd>${result.closestApproachFm.toFixed(3)} fm</dd></div><div><dt>Expected θ ≥ 90°</dt><dd>${(100 * result.backscatter).toPrecision(4)}%</dd></div></dl>
      <figure class="history-experiment-figure"><svg viewBox="${-size} ${-size} ${2 * size} ${2 * size}" role="img" aria-label="Coulomb scattering trajectory with nucleus centered, incoming beam from the left and deflection ${result.deflectionDeg.toFixed(2)} degrees">
      <path d="M${-size},0 H${size} M0,${-size} V${size}" stroke="currentColor" opacity=".2" stroke-width="${size / 260}"/>
      <path d="M${-size},${-impact} H0" stroke="currentColor" opacity=".35" stroke-width="${size / 260}" stroke-dasharray="${size / 70}"/>
      <path d="${path}" fill="none" stroke="#59c8e8" stroke-width="${size / 105}"/><circle cx="0" cy="0" r="${size / 42}" fill="#efad79"/></svg><figcaption>Incoming beam travels left to right. View spans ±${size.toPrecision(4)} fm on both axes. The central marker identifies the nucleus and is enlarged. Curve samples are spaced in angle.</figcaption></figure>
      ${plot([{ label: 'Uniform incident area', color: '#59c8e8', x, y }], 'Scattering angle θ / degrees', 'Probability per 10° bin / %', 'Rutherford angular distribution')}
      <p class="lab-explanation">E = ${energy} MeV, beam radius = ${radius} fm. θ = 2 atan[Zα Zₜ e² / (8πε₀ E b)]. This single-scattering point-Coulomb approximation neglects target recoil, screening, multiple scattering and nuclear forces. Experimental foils can show those effects.</p>
      <div class="lab-actions"><button data-scattering-export>Export trajectory and angular bins CSV</button></div>`;
    output.querySelector('[data-scattering-export]')!.addEventListener('click', () => csv('rutherford-scattering.csv', 'Analytical classical Coulomb scattering', `target_Z=${z}&energy_MeV=${energy}&impact_fm=${impact}&beam_radius_fm=${radius}`, [
      ['x_fm', 'y_fm'], ...result.trajectoryFm, [], ['lower_angle_deg', 'upper_angle_deg', 'probability'], ...result.bins.map(bin => [bin.lowerDeg, bin.upperDeg, bin.probability]),
    ]));
  };
  host.oninput = render;
  render();
}

export function mountRingWave(host: HTMLElement) {
  host.innerHTML = `<h2>de Broglie standing wave</h2><p class="lab-explanation">A qualitative ring demonstration of single-valued matter-wave phase. Change the wavelength count and inspect the seam at the right.</p>
    <div class="lab-field-grid"><label>Ring radius / nm<input data-ring-radius type="range" min="0.01" max="1" step="0.01" value="0.1"></label>
    <label>Wavelengths around ring<input data-ring-cycles type="range" min="0.5" max="8" step="0.1" value="3"></label></div><div data-ring-result></div>`;
  const radius = host.querySelector<HTMLInputElement>('[data-ring-radius]')!;
  const wavelengths = host.querySelector<HTMLInputElement>('[data-ring-cycles]')!;
  const render = () => {
    const cycles = Number(wavelengths.value);
    const state = ringWave(Number(radius.value), cycles);
    const path = Array.from({ length: 321 }, (_, i) => {
      const angle = 2 * Math.PI * i / 320;
      const amplitude = 1 + 0.17 * Math.cos(cycles * angle);
      return `${i ? 'L' : 'M'}${(amplitude * Math.cos(angle)).toFixed(4)},${(-amplitude * Math.sin(angle)).toFixed(4)}`;
    }).join(' ');
    host.querySelector('[data-ring-result]')!.innerHTML = `<figure class="history-experiment-figure"><svg viewBox="-1.25 -1.25 2.5 2.5" role="img" aria-label="Matter-wave phase around a ring with ${cycles} wavelengths">
      <circle cx="0" cy="0" r="1" fill="none" stroke="currentColor" stroke-width=".008" opacity=".35"/><path d="M0,0 H1.23" stroke="currentColor" stroke-width=".007" opacity=".4"/><path d="${path}" fill="none" stroke="#59c8e8" stroke-width=".016"/></svg>
      <figcaption>${cycles} wavelengths · λ = ${state.wavelengthNm.toFixed(4)} nm. Phase mismatch at the seam: <strong>${state.seamRadians.toFixed(3)} rad</strong>.</figcaption></figure><p class="lab-explanation">The condition 2πr = nλ closes the phase for integer n. The trace encodes one real component of the wave on a ring. Its radial displacement is a drawing convention.</p>`;
  };
  host.oninput = render;
  render();
}
