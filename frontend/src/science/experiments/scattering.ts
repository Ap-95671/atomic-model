export interface Layer {
  width: number;
  height: number;
}
export function parseLayers(text: string): Layer[] {
  if (text.length > 512) throw new Error('The custom potential exceeds 512 characters.');
  return text.trim().split(/\r?\n/).map((line,i) => {
    const fields = line.trim().split(/\s*,\s*/);
    if (fields.length !== 2 || fields.some(value => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value))) {
      throw new Error(`Line ${i+1} must contain two decimal numbers: width, height.`);
    }
    return {width:Number(fields[0]),height:Number(fields[1])};
  });
}

export function validateLayers(layers: Layer[]) {
  if (!layers.length || layers.length > 12 || layers.some(({width, height}) =>
        !Number.isFinite(width) || width < .05 || width > 12 || !Number.isFinite(height) || Math.abs(height) > 20) ||
      layers.reduce((sum, layer) => sum + layer.width, 0) > 60) {
    throw new Error('Use 1–12 layers, total width ≤60 a₀, individual widths 0.05–12 a₀ and heights −20 to 20 Eₕ.');
  }
}

type Wave = {r: number; i: number; dr: number; di: number; logScale: number};

export function scattering(layers: Layer[], mass: number, energy: number, profile = true) {
  if (!Number.isFinite(mass) || mass < .1 || mass > 10 || !Number.isFinite(energy) || energy < .01 || energy > 20) {
    throw new Error('Use a mass of 0.1–10 electron masses and energy of 0.01–20 Eₕ.');
  }
  validateLayers(layers);
  const k = Math.sqrt(2 * mass * energy);
  const span = layers.reduce((sum, layer) => sum + layer.width, 0);
  let wave: Wave = {r: 1, i: 0, dr: 0, di: 1, logScale: 0};
  const pieces: {x: number; wave: Wave; height: number}[] = [];
  let right = span / 2;
  // Match ψ and ψ′/k at each interface. Rescale before traversing the next layer.
  const backwards = (state: Wave, width: number, height: number): Wave => {
    const q2 = 2 * mass * (energy - height);
    const q = Math.sqrt(Math.abs(q2));
    const arg = q * width;
    const c = q2 < 0 ? Math.cosh(arg) : Math.cos(arg);
    const s = arg < 1e-7 ? width * (1 - q2 * width ** 2 / 6) :
      (q2 < 0 ? Math.sinh(arg) : Math.sin(arg)) / q;
    const r = c * state.r - k * s * state.dr, i = c * state.i - k * s * state.di;
    const dr = c * state.dr + q2 / k * s * state.r, di = c * state.di + q2 / k * s * state.i;
    const scale = Math.max(Math.abs(r), Math.abs(i), Math.abs(dr), Math.abs(di));
    return {r: r / scale, i: i / scale, dr: dr / scale, di: di / scale, logScale: state.logScale + Math.log(scale)};
  };

  for (const layer of [...layers].reverse()) {
    if (profile) {
      const n = Math.max(24, Math.ceil(layer.width * Math.sqrt(2 * mass * (energy + Math.abs(layer.height))) * 8));
      for (let j = 0; j <= n; j++) {
        const width = j / n * layer.width;
        pieces.push({x: right - width, wave: backwards(wave, width, layer.height), height: layer.height});
      }
    }
    wave = backwards(wave, layer.width, layer.height);
    right -= layer.width;
  }
  const incR = (wave.r + wave.di) / 2, incI = (wave.i - wave.dr) / 2;
  const refR = (wave.r - wave.di) / 2, refI = (wave.i + wave.dr) / 2;
  const incidentSquared = incR ** 2 + incI ** 2;
  const transmission = Math.exp(-2 * wave.logScale) / incidentSquared;
  const reflection = (refR ** 2 + refI ** 2) / incidentSquared;
  const reflectionAmplitude = [(refR * incR + refI * incI) / incidentSquared, (refI * incR - refR * incI) / incidentSquared];
  const transmissionAmplitude = [incR, -incI].map(v => v * Math.exp(-wave.logScale) / incidentSquared);
  const samples = pieces.reverse().map(({x, wave: value, height}) => {
    const scale = Math.exp(value.logScale - wave.logScale) / incidentSquared;
    return {x, height, r: scale * (value.r * incR + value.i * incI), i: scale * (value.i * incR - value.r * incI)};
  });
  return {transmission, reflection, fluxError: Math.abs(1 - transmission - reflection),
    reflectionAmplitude, transmissionAmplitude, samples, k, span};
}
