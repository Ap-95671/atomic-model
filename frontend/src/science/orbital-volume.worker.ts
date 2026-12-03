/// <reference lib="webworker" />
import { coulombDensityCube } from './orbital-volume';
import type { OrbitalSampleState } from '../static/orbital-sampling';
const scope=self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage=({data}:MessageEvent<{state:OrbitalSampleState;extentA0:number;lengthScale:number}>)=>{
  try {
    const values=coulombDensityCube(data.state,data.extentA0,data.lengthScale);
    scope.postMessage({values},[values.buffer]);
  }catch(error){scope.postMessage({error:(error as Error).message});}
};
