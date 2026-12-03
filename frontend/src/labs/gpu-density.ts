import { plot } from '../components/plot';
import { csv } from '../services/export';
import { type DensitySlice } from '../science/slice-density';
import { numberField } from './session';

interface Result {
  method:'WebGPU'|'CPU'; values:Float32Array|Float64Array;
  cpuMs:number; gpuMs?:number; maxAbsoluteError?:number; relative?:number; reason?:string;
}
export function mountGpuDensity(host:HTMLElement){
  host.innerHTML=`<p>Evaluate a hydrogenic 1s probability-density slice. When available, WebGPU runs a compute shader and compares every sample with the Float64 CPU reference.</p>
    <form><div class="lab-field-grid"><label>Grid per axis<select name="grid"><option>65</option><option>129</option><option selected>257</option><option>513</option></select></label>
    ${numberField('z','Nuclear charge Z',1,1,10)}${numberField('halfWidth','Slice half-width / a₀',5,.5,20,'any')}
    ${numberField('height','Slice height / a₀',0,-5,5,'any')}
    <label>Compute device<select name="backend"><option value="auto">Automatic detection</option><option value="cpu">CPU reference</option></select></label></div>
    <div class="lab-actions"><button>Calculate density slice</button><button type="button" data-gpu-cancel disabled>Cancel density calculation</button></div></form>
    <p data-gpu-status role="status"></p><div data-gpu-slice></div>
    <p>Density is Z³ exp(−2Zr)/π in a₀⁻³. The plane uses normalized relative colors. Timings compare worker CPU evaluation with GPU dispatch and readback after pipeline creation.</p>`;
  const form=host.querySelector('form')!, status=host.querySelector<HTMLElement>('[data-gpu-status]')!;
  const result=host.querySelector<HTMLElement>('[data-gpu-slice]')!, cancel=host.querySelector<HTMLButtonElement>('[data-gpu-cancel]')!;
  let worker:Worker|undefined, timer:ReturnType<typeof setTimeout>|undefined;
  function stop(){
    worker?.terminate();worker=undefined;
    clearTimeout(timer);cancel.disabled=true;
  }
  function render(spec:DensitySlice,data:Result){
    const {grid,halfWidth}=spec, step=2*halfWidth/(grid-1), middle=(grid-1)/2;
    let max=0;
    for(const value of data.values)max=Math.max(max,value);
    const peak=Math.max(max,Number.MIN_VALUE);
    const line=Array.from(data.values.slice(middle*grid,(middle+1)*grid)), x=line.map((_,i)=>i*step-halfWidth);
    result.innerHTML=`<dl class="result-metrics"><div><dt>Samples</dt><dd>${grid*grid}</dd></div>
      <div><dt>Peak sampled density / a₀⁻³</dt><dd>${max.toExponential(5)}</dd></div>
      <div><dt>CPU evaluation / ms</dt><dd>${data.cpuMs.toFixed(2)}</dd></div>
      ${data.gpuMs===undefined?'':`<div><dt>GPU dispatch and readback / ms</dt><dd>${data.gpuMs.toFixed(2)}</dd></div>
      <div><dt>Max absolute error / a₀⁻³</dt><dd>${data.maxAbsoluteError!.toExponential(4)}</dd></div>
      <div><dt>Max error relative to CPU peak</dt><dd>${data.relative!.toExponential(4)}</dd></div>`}</dl>
      <canvas role="img" aria-label="Calculated probability-density slice with x horizontal and y upward" style="width:min(100%, 26rem)"></canvas>
      ${plot([{label:'Central line',x,y:line,color:'#68cce7'}],'x / a₀','Density / a₀⁻³','Density along y = 0')}
      <div class="lab-actions"><button data-gpu-csv>Export slice line CSV</button></div>`;
    const canvas=result.querySelector('canvas')!, context=canvas.getContext('2d');
    canvas.width=canvas.height=grid;
    if(context){
      const image=context.createImageData(grid,grid);
      for(let i=0;i<data.values.length;i++){
        const v=Math.sqrt(data.values[i]/peak);
        image.data[4*i]=10+95*v;image.data[4*i+1]=22+176*v;image.data[4*i+2]=34+195*v;image.data[4*i+3]=255;
      }
      context.putImageData(image,0,0);
    }
    result.querySelector<HTMLButtonElement>('[data-gpu-csv]')!.onclick=()=>csv('hydrogenic-density-slice.csv',
      'Hydrogenic 1s / '+data.method,JSON.stringify({...spec,gpuRelativeError:data.relative}),
      [['x_a0','density_a0^-3'],...x.map((value,i)=>[value,line[i]])]);
    status.textContent=data.method==='WebGPU'?'WebGPU result passed the CPU precision check.':data.reason??'CPU result ready.';
  }
  function start(spec:DensitySlice,cpuOnly:boolean){
    stop();cancel.disabled=false;
    status.textContent='Calculating density…';
    try {
      worker=new Worker(new URL('../science/slice-density.worker.ts',import.meta.url),{type:'module'});
      worker.onerror=()=>{stop();status.textContent='The density worker could not start.';};
      worker.onmessage=({data})=>{
        stop();
        if(typeof data.error==='string'){status.textContent=data.error;return;}
        render(spec,data);
      };
      timer=setTimeout(()=>{
        if(cpuOnly){stop();status.textContent='Density calculation reached its deadline.';}
        else start(spec,true);
      },4500);
      worker.postMessage({spec,cpuOnly});
    }catch{stop();status.textContent='The density worker is unavailable.';}
  }
  form.onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(form), n=(key:string)=>Number(data.get(key));
    result.replaceChildren();
    start({grid:n('grid'),z:n('z'),halfWidth:n('halfWidth'),height:n('height')},data.get('backend')==='cpu');
  };
  cancel.onclick=()=>{stop();status.textContent='Density calculation cancelled.';};
  return stop;
}
