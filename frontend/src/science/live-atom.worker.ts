/// <reference lib="webworker" />
import { completeDensityCube, configurationSampler, type ElectronContribution } from './complete-atom';
import { proposalCloud, type LiveState } from './live-atom-dynamics';

type Request =
  {kind:'start'; states:ElectronContribution[]; seed:number} |
  {kind:'samples'; count:number} |
  {kind:'volume'; states:ElectronContribution[]; extent:number; size:number} |
  {kind:'proposal'; states:LiveState[]; scale:number; count:number; seed:number};

const worker = self as unknown as DedicatedWorkerGlobalScope;
let valence: boolean[]=[];
let sample: ReturnType<typeof configurationSampler> | undefined;

worker.onmessage=({data}:MessageEvent<Request>)=>{
  try {
    if (data.kind==='start') {
      sample=configurationSampler(data.states,data.seed);
      valence=data.states.map(state=>state.valence);
    } else if (data.kind==='samples') {
      if (!sample || !Number.isInteger(data.count) || data.count < 1 || data.count > 32768) throw new Error('Invalid sample batch.');
      const positions = new Float32Array(data.count*3), colors = new Float32Array(data.count);
      for(let i=0;i<data.count;i++) {
        const [x,y,z,hue,component]=sample();
        positions.set([x,y,z],i*3);
        colors[i]=hue+(valence[component]?2*Math.PI:0);
      }
      worker.postMessage({positions,colors},[positions.buffer,colors.buffer]);
    } else if (data.kind==='volume') {
      const values=completeDensityCube(data.states,data.extent,data.size);
      worker.postMessage({values},[values.buffer]);
    } else {
      const result=proposalCloud(data.states,data.scale,data.count,data.seed);
      worker.postMessage(result,[result.positions.buffer,result.proposal.buffer,...result.real.map(v=>v.buffer),...result.imag.map(v=>v.buffer)]);
    }
  } catch(error) {
    worker.postMessage({error:(error as Error).message});
  }
};
