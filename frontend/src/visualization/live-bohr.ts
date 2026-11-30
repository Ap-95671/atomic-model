import * as THREE from 'three';
import {shellHue} from '../science/complete-atom';
import type { OrbitalViewer } from './viewer';

export function showBohr(viewer: OrbitalViewer, populations: [number,number][]) {
  const spherical = new THREE.SphereGeometry(.065,12,8);
  const largest = Math.max(1,...populations.map(([shell])=>shell));
  const ringRadius = (shell: number) => largest === 1 ? (shell === 1 ? 1.45 : 2.3) : .65+2.32*shell/largest;
  const matrix = new THREE.Matrix4();
  const rings = populations.map(([shell,count])=>{
    const radius=ringRadius(shell);
    const inclination = .25 + (shell%3-1)*.31;
    const tilt = new THREE.Matrix4().makeRotationX(inclination);
    const color=new THREE.Color().setHSL(shellHue(shell,0)/(2*Math.PI),.65,.63);
    const positions=Array.from({length:128},(_,i)=>{
      const angle=i*2*Math.PI/128;
      return new THREE.Vector3(radius*Math.cos(angle),radius*Math.sin(angle),0).applyMatrix4(tilt);
    });
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(positions),new THREE.LineBasicMaterial({color,opacity:.52,transparent:true}));
    const electrons = new THREE.InstancedMesh(spherical,new THREE.MeshBasicMaterial({color}),count);
    electrons.frustumCulled = false;
    viewer.orbitals.add(line,electrons);
    return {shell,count,radius,tilt,line,electrons};
  });
  return (seconds: number, excited: boolean)=>{
    for (const ring of rings) {
      const {shell,count,radius,tilt,electrons}=ring;
      for (let i=0;i<count;i++) {
        const angle=seconds*2.15/shell + i*2*Math.PI/count;
        const r=excited&&shell===1&&i===0?ringRadius(2):radius;
        const pos=new THREE.Vector3(r*Math.cos(angle),r*Math.sin(angle),0).applyMatrix4(tilt);
        electrons.setMatrixAt(i,matrix.makeTranslation(pos.x,pos.y,pos.z));
      }
      electrons.instanceMatrix.needsUpdate=true;
    }
    viewer.invalidate();
  };
}
