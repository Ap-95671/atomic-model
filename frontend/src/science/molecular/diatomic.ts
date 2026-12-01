import { random } from '../../static/math';

import { BOLTZMANN_EV_K as kB, MASS_U_EV_FS2_ANGSTROM2 as massEnergy } from '../units';

export interface DiatomicConfig {
  mass1: number;
  mass2: number;
  length: number;
  spring: number;
  displacement: number;
  temperature: number;
  dt: number;
  steps: number;
  seed: number;
}

export const harmonicBondForce = (extension: number, spring: number) => -spring * extension;
export const harmonicBondEnergy = (extension: number, spring: number) => .5 * spring * extension ** 2;

export const trajectorySchema = 'qal-diatomic-nve-v1';
export const trajectoryUnits = {time:'fs',position:'Å',velocity:'Å/fs',energy:'eV',temperature:'K'} as const;

export function validateDiatomicConfig(config: DiatomicConfig) {
  const {mass1,mass2,length,spring,displacement,temperature,dt,steps,seed} = config;
  const ranges = [[mass1,.5,250],[mass2,.5,250],[length,.5,5],[spring,.1,80],
    [displacement,-1,1],[temperature,0,2000],[dt,.01,5],[steps,1,20000],[seed,0,0xffffffff]];
  if (ranges.some(([value,low,high]) => !Number.isFinite(value) || value<low || value>high) ||
      !Number.isInteger(steps) || !Number.isInteger(seed)) throw new Error('Molecular dynamics parameters are out of range.');
}

export function importDiatomicSettings(text: string) {
  if (text.length > 262144) throw new Error('Trajectory file exceeds 256 KiB.');
  const document = JSON.parse(text);
  if (document?.schema !== trajectorySchema ||
      Object.entries(trajectoryUnits).some(([key,value]) => document.units?.[key] !== value) ||
      !document.config || typeof document.config !== 'object' || Array.isArray(document.config)) {
    throw new Error('Choose a Quantum Atom Lab diatomic trajectory JSON with compatible units and solver version.');
  }
  const {mass1,mass2,length,spring,displacement,temperature,dt,steps,seed} = document.config as DiatomicConfig;
  const config = {mass1,mass2,length,spring,displacement,temperature,dt,steps,seed};
  validateDiatomicConfig(config);
  return config;
}

export function simulateDiatomic(config: DiatomicConfig) {
  validateDiatomicConfig(config);
  const {mass1,mass2,length,spring,displacement,temperature,dt,steps,seed} = config;
  const mu = massEnergy * mass1 * mass2 / (mass1 + mass2);
  const omega = Math.sqrt(spring / mu), period = 2*Math.PI/omega;
  if (omega*dt > .3) throw new Error('The trajectory needs at least 21 steps per harmonic period. Reduce the time step.');
  const rand = random(seed);
  const normal = Math.sqrt(-2*Math.log(1-rand()))*Math.cos(2*Math.PI*rand());
  const initialVelocity = normal*Math.sqrt(kB*temperature/mu);
  if (Math.hypot(displacement,initialVelocity/omega) >= .75*length) {
    throw new Error('The estimated harmonic amplitude exceeds 75% of the equilibrium bond length. Reduce the displacement or temperature.');
  }

  const stride = Math.max(1,Math.ceil(steps/240));
  const frames = [];
  let extension = displacement, velocity = initialVelocity, acceleration = harmonicBondForce(extension,spring)/mu;
  const initialEnergy = harmonicBondEnergy(extension,spring) + .5*mu*velocity**2;
  let maxEnergyError = 0, maxPositionError = 0;
  const fractions = [-mass2/(mass1+mass2),mass1/(mass1+mass2)];
  for (let step = 0; step <= steps; step++) {
    const time = step*dt;
    const potential = harmonicBondEnergy(extension,spring), kinetic = .5*mu*velocity**2;
    const exact = displacement*Math.cos(omega*time) + initialVelocity/omega*Math.sin(omega*time);
    maxPositionError = Math.max(maxPositionError,Math.abs(extension-exact));
    maxEnergyError = Math.max(maxEnergyError,Math.abs(potential+kinetic-initialEnergy));
    if (step%stride===0 || step===steps) {
      const bond = length+extension;
      frames.push({time,bond,exactBond:length+exact,kinetic,potential,energy:kinetic+potential,
        temperature:2*kinetic/kB,positions:fractions.map(fraction=>fraction*bond),
        velocities:fractions.map(fraction=>fraction*velocity)});
    }
    if (step===steps) break;
    extension += dt*velocity + .5*dt**2*acceleration;
    const nextAcceleration = harmonicBondForce(extension,spring)/mu;
    velocity += .5*dt*(acceleration+nextAcceleration);
    acceleration = nextAcceleration;
  }
  return {config,frames,stride,period,omega,initialEnergy,maxEnergyError,maxPositionError};
}
