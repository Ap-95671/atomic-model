/// <reference lib="webworker" />
import { checkConfig, type Config } from './model';
import { propagate } from './propagate';

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = ({data}: MessageEvent<Config>) => {
  try {
    const setup = checkConfig(data);
    scope.postMessage({type: 'setup', setup});
    const frames = propagate(setup);
    let step = frames.next();
    while (!step.done) {
      const frame = step.value;
      scope.postMessage({type: 'frame', frame}, [frame.real.buffer, frame.imag.buffer, frame.current.buffer]);
      step = frames.next();
    }
    const result = step.value;
    const buffers = [result.potential.buffer];
    if (result.eigen) for (const {state} of result.eigen.states) buffers.push(state.buffer);
    if (result.eigen2d) for (const {state} of result.eigen2d.states) buffers.push(state.buffer);
    scope.postMessage({type: 'done', result}, buffers);
  } catch (error) {
    scope.postMessage({type: 'error', message: (error as Error).message});
  }
};
