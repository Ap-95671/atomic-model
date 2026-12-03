import { simulatePeriodic, type PeriodicConfig } from './periodic-md';

self.onmessage=({data}:MessageEvent<PeriodicConfig>)=>{
  try{self.postMessage({result:simulatePeriodic(data)});}
  catch(error){self.postMessage({error:(error as Error).message});}
};
