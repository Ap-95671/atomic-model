/// <reference lib="webworker" />
import { simulateDiatomic, type DiatomicConfig } from './diatomic';

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = ({data}: MessageEvent<DiatomicConfig>) => {
  try {
    scope.postMessage({result:simulateDiatomic(data)});
  } catch (error) {
    scope.postMessage({error:(error as Error).message});
  }
};
