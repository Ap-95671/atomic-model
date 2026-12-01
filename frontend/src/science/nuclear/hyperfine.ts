const alpha=7.2973525643e-3, protonMass=1836.152673426, hartreeHz=6.5796839204999e15;
const ge=2.00231930436, gp=5.5856946893;
export const hydrogenReferenceHz=1420405751.768;
export function hydrogenHyperfine(n:number){
  if(!Number.isInteger(n)||n<1||n>8)throw new Error('Use n = 1–8 for hydrogen nS states.');
  const reducedMass=protonMass/(1+protonMass);
  const splitting=(2/3)*ge*gp*alpha**2*reducedMass**3/(protonMass*n**3);
  const frequency=splitting*hartreeHz;
  const states=[{f:0,m:0,energy:-.75*splitting},...[-1,0,1].map(m=>({f:1,m,energy:.25*splitting}))];
  return {frequency,wavelengthM:299792458/frequency,states,splitting};
}
