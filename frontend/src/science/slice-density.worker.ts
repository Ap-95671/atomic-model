/// <reference types="@webgpu/types" />
import { checkSlice, densityError, densitySliceCpu, type DensitySlice } from './slice-density';

const source=`
struct Settings { grid : u32, nuclear_charge : f32, half_width : f32, height : f32 }
@group(0) @binding(0) var<uniform> setup : Settings;
@group(0) @binding(1) var<storage, read_write> density : array<f32>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id : vec3<u32>) {
  if (id.x >= setup.grid * setup.grid) { return; }
  let spacing = 2.0 * setup.half_width / f32(setup.grid - 1u);
  let x = f32(id.x % setup.grid) * spacing - setup.half_width;
  let y = f32(id.x / setup.grid) * spacing - setup.half_width;
  let r = length(vec3<f32>(x, y, setup.height));
  let charge = setup.nuclear_charge;
  density[id.x] = (charge * charge * charge / 3.141592653589793) * exp(-2.0 * charge * r);
}`;

async function densitySliceGpu(spec:DensitySlice,device:GPUDevice) {
  const n=spec.grid*spec.grid, size=n*4;
  const setup=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const output=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
  const readback=device.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
  try{
    const data=new ArrayBuffer(16);
    new Uint32Array(data)[0]=spec.grid;
    new Float32Array(data).set([spec.z,spec.halfWidth,spec.height],1);
    device.queue.writeBuffer(setup,0,data);
    const module=device.createShaderModule({code:source});
    const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
    const binding=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
      {binding:0,resource:{buffer:setup}},{binding:1,resource:{buffer:output}},
    ]});
    const start=performance.now(), commands=device.createCommandEncoder(), pass=commands.beginComputePass();
    pass.setPipeline(pipeline);pass.setBindGroup(0,binding);pass.dispatchWorkgroups(Math.ceil(n/64));pass.end();
    commands.copyBufferToBuffer(output,0,readback,0,size);
    device.queue.submit([commands.finish()]);
    await readback.mapAsync(GPUMapMode.READ);
    const values=new Float32Array(readback.getMappedRange().slice(0));
    return {values,ms:performance.now()-start};
  }finally{readback.destroy();output.destroy();setup.destroy();}
}
self.onmessage=async({data}:MessageEvent<{spec:DensitySlice;cpuOnly:boolean}>)=>{
  try{
    const {spec,cpuOnly}=data;
    checkSlice(spec);
    const start=performance.now(), reference=densitySliceCpu(spec), cpuMs=performance.now()-start;
    let reason=cpuOnly?'CPU selected.':'WebGPU adapter unavailable.';
    if(!cpuOnly&&navigator.gpu){
      let device:GPUDevice|undefined;
      try{
        const adapter=await navigator.gpu.requestAdapter();
        if(adapter){
          device=await adapter.requestDevice();
          const {values,ms}=await densitySliceGpu(spec,device);
          const {error,relative}=densityError(reference,values);
          if(relative<=1e-5){
            self.postMessage({method:'WebGPU',values,gpuMs:ms,cpuMs,maxAbsoluteError:error,relative}, {transfer:[values.buffer]});
            return;
          }
          reason='Shader precision check failed. CPU result shown.';
        }
      }catch{reason='WebGPU calculation unavailable. CPU result shown.';}
      finally{device?.destroy();}
    }
    self.postMessage({method:'CPU',values:reference,cpuMs,reason}, {transfer:[reference.buffer]});
  }catch(error){self.postMessage({error:(error as Error).message});}
};
