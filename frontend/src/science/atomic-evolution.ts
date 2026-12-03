// αℏc = e²/(4πε₀) in MeV fm, using CODATA 2022.
const coulombMeVFm = 1.43996455;

export function rutherfordScattering(targetZ: number, energyMeV: number, impactFm: number, beamRadiusFm: number) {
  if (!Number.isInteger(targetZ) || targetZ < 1 || targetZ > 92 || ![energyMeV, impactFm, beamRadiusFm].every(Number.isFinite) ||
      energyMeV < 0.1 || energyMeV > 10 || beamRadiusFm < 50 || beamRadiusFm > 2000 || !Number.isInteger(impactFm) || impactFm < 0 || impactFm > beamRadiusFm) {
    throw new Error('Choose a supported target, energy and impact parameter within the incident beam.');
  }
  const coulombLength = 2 * targetZ * coulombMeVFm / (2 * energyMeV);
  const deflection = 2 * Math.atan2(coulombLength, impactFm);
  const eccentricity = Math.hypot(1, impactFm / coulombLength);
  const closestApproachFm = coulombLength * (1 + eccentricity);
  const viewRadiusFm = 2.5 * Math.max(beamRadiusFm, closestApproachFm);
  const trajectoryFm: [number, number][] = [];
  if (impactFm === 0) {
    for (let i = -80; i <= 80; i++) trajectoryFm.push([-closestApproachFm - (viewRadiusFm - closestApproachFm) * Math.abs(i) / 80, 0]);
  } else {
    const semilatus = impactFm ** 2 / coulombLength;
    const asymptote = Math.atan2(impactFm, coulombLength);
    const limit = Math.acos(Math.min(1, (1 + semilatus / viewRadiusFm) / eccentricity));
    const rotation = Math.PI - asymptote;
    for (let i = 0; i <= 160; i++) {
      const phi = limit * (1 - 2 * i / 160);
      const r = semilatus / (eccentricity * Math.cos(phi) - 1);
      trajectoryFm.push([r * Math.cos(phi + rotation), r * Math.sin(phi + rotation)]);
    }
  }
  const angularTail = (degrees: number) => degrees <= 0 ? 1 : degrees >= 180 ? 0 :
    Math.min(1, (coulombLength / (beamRadiusFm * Math.tan(degrees * Math.PI / 360))) ** 2);
  const bins = Array.from({ length: 18 }, (_, i) => {
    const lowerDeg = i * 10;
    const upperDeg = lowerDeg + 10;
    return { lowerDeg, upperDeg, probability: angularTail(lowerDeg) - angularTail(upperDeg) };
  });
  return { deflectionDeg: deflection * 180 / Math.PI, closestApproachFm, viewRadiusFm, trajectoryFm, bins, backscatter: angularTail(90) };
}

export function ringWave(radiusNm: number, cycles: number) {
  if (!Number.isFinite(radiusNm) || radiusNm < 0.01 || radiusNm > 1 || !Number.isFinite(cycles) || cycles < 0.5 || cycles > 8) {
    throw new Error('Choose a supported ring radius and wavelength count.');
  }
  return { wavelengthNm: 2 * Math.PI * radiusNm / cycles, seamRadians: 2 * Math.PI * (cycles - Math.round(cycles)) };
}
