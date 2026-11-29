import * as THREE from 'three';

/** Positive density normalized to its sampled maximum and quantized to R8 for portable filtering. */
export function densityVolume(values: ArrayLike<number>, n: number) {
  if (!Number.isInteger(n) || n < 2 || n > 65 || values.length !== n ** 3) throw new Error('Unsupported volume dimensions.');
  let peak = 0;
  for (let i=0;i<values.length;i++) {
    if(!Number.isFinite(values[i])||values[i]<0)throw new Error('Volume density must be finite and nonnegative.');
    peak=Math.max(peak,values[i]);
  }
  const encoded=Uint8Array.from(values,v=>peak?Math.round(v*255/peak):0);
  const texture = new THREE.Data3DTexture(encoded, n, n, n);
  texture.format=THREE.RedFormat;texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.unpackAlignment=1;texture.needsUpdate=true;
  const uniforms = {
    density:{value:texture}, threshold:{value:.015}, samples:{value:72},
    plane:{value:new THREE.Vector4(0,0,0,-1)},
  };
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3, side:THREE.BackSide,transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      out vec3 localPosition;
      void main(){
        localPosition=position/8.0;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      precision highp sampler3D;
      uniform sampler3D density;
      uniform float threshold;
      uniform int samples;
      uniform vec4 plane;
      in vec3 localPosition;
      out vec4 color;
      void main(){
        vec3 origin=cameraPosition/8.0;
        vec3 ray=normalize(localPosition-origin);
        vec3 safeRay=mix(vec3(0.000001),ray,greaterThan(abs(ray),vec3(0.000001)));
        vec3 a=(-0.5-origin)/safeRay;
        vec3 b=(0.5-origin)/safeRay;
        vec3 lo=min(a,b), hi=max(a,b);
        float nearT=max(0.0,max(lo.x,max(lo.y,lo.z)));
        float farT=min(hi.x,min(hi.y,hi.z));
        if(farT<=nearT)discard;
        float dt=(farT-nearT)/float(samples);
        float opacity=0.0;
        for(int i=0;i<112;i++){
          if(i>=samples || opacity>0.995)break;
          vec3 p=origin+(nearT+(float(i)+0.5)*dt)*ray;
          if(dot(plane.xyz,p)<plane.w)continue;
          float value=texture(density,p+0.5).r;
          if(value<threshold)continue;
          opacity+=(1.0-opacity)*(1.0-exp(-16.0*value*dt));
        }
        if(opacity<0.001)discard;
        color=vec4(0.35,0.79,0.94,opacity);
      }`,
  });
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(8,8,8),material);
  return {mesh, uniforms, peak, dispose:()=>{texture.dispose();mesh.geometry.dispose();material.dispose();}};
}
