// Exact SI definitions of h, e and c. Bohr radius from CODATA 2022.
const planckJs = 6.62607015e-34;
const elementaryChargeC = 1.602176634e-19;
const bohrMeters = 5.29177210544e-11;
const lightMPerS = 299792458;

/** Convert a laser control to frequency before the bounded RWA validation. */
export function photonFrequency(value: number, unit: string, resonanceHz: number) {
  if (!Number.isFinite(value)) throw new Error('Enter a finite laser value.');
  if (unit==='wavelength') return lightMPerS*1e9/value;
  if (unit==='energy') return value*elementaryChargeC/planckJs;
  if (unit==='frequency') return value*1e12;
  return resonanceHz+value*1e9;
}

export interface DriveInput {
  transitionHz: number;
  dipoleSquaredA0: number;
  fieldVPerM: number;
  detuningGHz: number;
  durationNs: number;
  preparation: 'lower' | 'upper';
}

function transfer(rabiHz: number, detuningHz: number, timeS: number) {
  const oscillationHz = Math.hypot(rabiHz, detuningHz);
  return oscillationHz === 0 ? 0 : (rabiHz / oscillationHz) ** 2 * Math.sin(Math.PI * oscillationHz * timeS) ** 2;
}

function linearGrid(start: number, end: number, count: number) {
  return Array.from({ length: count }, (_, i) => start + (end - start) * i / (count - 1));
}

/** Isolated pair of states under a rectangular, phase-coherent classical pulse. */
export function coherentDrive(input: DriveInput) {
  const { transitionHz, dipoleSquaredA0, fieldVPerM, detuningGHz, durationNs, preparation } = input;
  if (![transitionHz, dipoleSquaredA0, fieldVPerM, detuningGHz, durationNs].every(Number.isFinite) || transitionHz <= 0 || dipoleSquaredA0 < 0 ||
      fieldVPerM < 0 || fieldVPerM > 1e6 || Math.abs(detuningGHz) > 50 || durationNs < 0.001 || durationNs > 1000 || !['lower', 'upper'].includes(preparation)) {
    throw new Error('The transition or pulse parameters are outside the supported range');
  }
  const dipoleCm = elementaryChargeC * bohrMeters * Math.sqrt(dipoleSquaredA0);
  const rabiHz = dipoleCm * fieldVPerM / planckJs;
  const detuningHz = detuningGHz * 1e9;
  const durationS = durationNs * 1e-9;
  const generalizedHz = Math.hypot(rabiHz, detuningHz);
  if (generalizedHz > 0.01 * transitionHz || durationS * transitionHz < 10) {
    throw new Error('Use a weaker, closer-to-resonant drive or a longer pulse for the rotating-wave model');
  }
  const cycles = generalizedHz * durationS;
  if (cycles > 80) throw new Error('The plot budget allows 80 generalized Rabi cycles. Use a shorter pulse or a weaker or closer-to-resonant drive');
  const laserHz = transitionHz + detuningHz;
  const timeNs = linearGrid(0, durationNs, Math.max(321, Math.ceil(cycles * 16) + 1));
  const finalTransfer = transfer(rabiHz, detuningHz, durationS);
  const upperPopulation = timeNs.map(time => {
    const moved = transfer(rabiHz, detuningHz, time * 1e-9);
    return preparation === 'lower' ? moved : 1 - moved;
  });
  const desiredWidthHz = Math.max(Math.abs(detuningHz) * 1.1, Math.min(50 / durationS, Math.max(3 / durationS, 3 * rabiHz)));
  const scanWidthHz = Math.min(0.01 * transitionHz, desiredWidthHz);
  const detuningScanGHz = linearGrid(-scanWidthHz / 1e9, scanWidthHz / 1e9, Math.max(401, Math.ceil(12 * scanWidthHz * durationS) * 2 + 1));
  return {
    classification: 'Effective-model approximation',
    model: 'Analytical two-state rotating-wave Hamiltonian',
    ...input, dipoleCm, rabiHz, generalizedHz, finalTransfer, laserHz,
    laserNm: lightMPerS * 1e9 / laserHz,
    photonEv: planckJs * laserHz / elementaryChargeC,
    resonantPiPulseNs: rabiHz > 0 ? 0.5e9 / rabiHz : null,
    timeNs, upperPopulation, lowerPopulation: upperPopulation.map(p => 1 - p),
    detuningScanGHz, transferSpectrum: detuningScanGHz.map(f => transfer(rabiHz, f * 1e9, durationS)),
  };
}
