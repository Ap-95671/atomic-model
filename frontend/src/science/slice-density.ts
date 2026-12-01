export interface DensitySlice { grid:number; z:number; halfWidth:number; height:number }
export function checkSlice({grid,z,halfWidth,height}:DensitySlice){
  if(![65,129,257,513].includes(grid)||!Number.isInteger(z)||z<1||z>10||
    !Number.isFinite(halfWidth)||halfWidth<.5||halfWidth>20||!Number.isFinite(height)||Math.abs(height)>5)
    throw new Error('Use the supported grids, Z of 1–10, half-width of 0.5–20 a₀ and |slice height| ≤ 5 a₀.');
}
export function densitySliceCpu(spec:DensitySlice){
  checkSlice(spec);
  const {grid,z,halfWidth,height}=spec, step=2*halfWidth/(grid-1), factor=z**3/Math.PI;
  return Float64Array.from({length:grid*grid},(_,i)=>{
    const x=(i%grid)*step-halfWidth,y=Math.floor(i/grid)*step-halfWidth;
    return factor*Math.exp(-2*z*Math.hypot(x,y,height));
  });
}
export function densityError(reference:Float64Array,candidate:Float32Array){
  if(reference.length!==candidate.length)throw new Error('Density arrays differ in length.');
  let peak=0,error=0;
  for(let i=0;i<reference.length;i++){
    if(!Number.isFinite(candidate[i]))return {error:Infinity,relative:Infinity};
    peak=Math.max(peak,reference[i]);
    error=Math.max(error,Math.abs(reference[i]-candidate[i]));
  }
  return {error,relative:peak?error/peak:0};
}
