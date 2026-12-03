/** Exact coherent rotation and exact Markovian damping composed with symmetric splitting. */
export function opticalBloch(rabiGHz:number,detuningGHz:number,durationNs:number,upper:boolean,gamma1:number,gammaPhi:number) {
  if (![rabiGHz,detuningGHz,durationNs,gamma1,gammaPhi].every(Number.isFinite) ||
      rabiGHz<0 || Math.abs(detuningGHz)>50 || durationNs<=0 || durationNs>1000 ||
      gamma1<0 || gamma1>20 || gammaPhi<0 || gammaPhi>20) throw new Error('Optical Bloch inputs are outside the supported range.');
  const omega=2*Math.PI*rabiGHz, delta=2*Math.PI*detuningGHz, gamma2=gamma1/2+gammaPhi;
  const angleRate=Math.hypot(omega,delta), samples=320;
  const substeps=Math.max(1,Math.ceil(durationNs*Math.max(angleRate,gamma1,gamma2)/(.025*samples)));
  if(substeps*samples>48_000)throw new Error('Shorten the pulse or reduce the detuning or decay rates for a resolved Bloch trajectory.');
  const dt=durationNs/(samples*substeps);
  const nx=angleRate?omega/angleRate:0, nz=angleRate?-delta/angleRate:0;
  const sin=Math.sin(angleRate*dt), cos=Math.cos(angleRate*dt), complement=1-cos;
  const e1=Math.exp(-gamma1*dt/2), e2=Math.exp(-gamma2*dt/2);
  let x=0,y=0,z=upper?1:-1;
  const timeNs:number[]=[], upperPopulation:number[]=[], coherence:number[]=[], relaxationRate:number[]=[];
  for(let i=0;i<=samples;i++){
    timeNs.push(durationNs*i/samples);
    upperPopulation.push((1+z)/2);
    coherence.push(Math.hypot(x,y)/2);
    relaxationRate.push(gamma1*(1+z)/2);
    if(i===samples)break;
    for(let j=0;j<substeps;j++){
      x*=e2;y*=e2;z=(z+1)*e1-1;
      const dot=nx*x+nz*z;
      const rx=cos*x-sin*nz*y+nx*complement*dot;
      const ry=cos*y+sin*(nz*x-nx*z);
      const rz=cos*z+sin*nx*y+nz*complement*dot;
      x=rx*e2;y=ry*e2;z=(rz+1)*e1-1;
    }
  }
  const halfWidth=gamma1>0&&omega>0?Math.sqrt(gamma2**2+omega**2*gamma2/gamma1)/(2*Math.PI):null;
  const lineDetuningGHz=halfWidth===null?[]:Array.from({length:401},(_,i)=>(i-200)*halfWidth/40);
  const steadyStateUpper=lineDetuningGHz.map(f=>.5*omega**2*gamma2/(gamma1*(gamma2**2+(2*Math.PI*f)**2)+omega**2*gamma2));
  return {timeNs,upperPopulation,coherence,relaxationRate,gamma1,gammaPhi,gamma2,dtNs:dt,
    lineDetuningGHz,steadyStateUpper,fwhmGHz:halfWidth===null?null:2*halfWidth};
}
