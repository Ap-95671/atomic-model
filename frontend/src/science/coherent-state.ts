export interface ComplexCoefficient {real:number;imag:number}

export function evolveCoefficients(initial: ComplexCoefficient[], energies: number[], timeAu: number): ComplexCoefficient[] {
  return initial.map(({real,imag},i)=>{
    const angle=-energies[i]*timeAu,c=Math.cos(angle),s=Math.sin(angle);
    return {real:real*c-imag*s,imag:real*s+imag*c};
  });
}

/** Real/imag basis arrays are state-major. Positions are never interpolated. */
export function waveAtIndex(real: ArrayLike<number>[], imag: ArrayLike<number>[] | undefined, coeff: ComplexCoefficient[], i: number) {
  let re=0,im=0;
  for (let j=0;j<coeff.length;j++) {
    const a=real[j][i], b=imag?.[j][i]??0;
    re+=coeff[j].real*a-coeff[j].imag*b;
    im+=coeff[j].real*b+coeff[j].imag*a;
  }
  return {density:re*re+im*im, amplitude:Math.hypot(re,im), phase:Math.atan2(im,re)};
}
