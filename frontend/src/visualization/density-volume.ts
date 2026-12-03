import * as THREE from 'three';

/** Positive density normalized to its sampled maximum and quantized to R8 for portable filtering. */
export function densityVolume(values: ArrayLike<number>, n: number, encoding = 1) {
  if (!Number.isInteger(n) || n < 2 || n > 65 || values.length !== n ** 3) throw new Error('Unsupported volume dimensions.');
  let peak = 0;
  for (let i=0;i<values.length;i++) {
    if(!Number.isFinite(values[i])||values[i]<0)throw new Error('Volume density must be finite and nonnegative.');
    peak=Math.max(peak,values[i]);
  }
  const encoded=Uint8Array.from(values,v=>peak?Math.round((v/peak)**encoding*255):0);
  const texture = new THREE.Data3DTexture(encoded, n, n, n);
  texture.format=THREE.RedFormat;texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.unpackAlignment=1;texture.needsUpdate=true;
  const uniforms = {
    density:{value:texture}, threshold:{value:.015}, samples:{value:72},
    opacity:{value:.6}, exposure:{value:0}, intensity:{value:1}, gamma:{value:1}, decode:{value:1/encoding},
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
      uniform float opacity;
      uniform float exposure;
      uniform float intensity;
      uniform float gamma;
      uniform float decode;
      uniform vec4 plane;
      in vec3 localPosition;
      out vec4 color;
      void main(){
        vec3 forward=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        vec3 origin=isOrthographic ? localPosition - forward*3.0 : cameraPosition/8.0;
        vec3 ray=isOrthographic ? forward : normalize(localPosition-origin);
        vec3 safeRay=mix(vec3(0.000001),ray,greaterThan(abs(ray),vec3(0.000001)));
        vec3 a=(-0.5-origin)/safeRay;
        vec3 b=(0.5-origin)/safeRay;
        vec3 lo=min(a,b), hi=max(a,b);
        float nearT=max(0.0,max(lo.x,max(lo.y,lo.z)));
        float farT=min(hi.x,min(hi.y,hi.z));
        if(farT<=nearT)discard;
        float dt=(farT-nearT)/float(samples);
        float accumulated=0.0;
        for(int i=0;i<112;i++){
          if(i>=samples || accumulated>0.995)break;
          vec3 p=origin+(nearT+(float(i)+0.5)*dt)*ray;
          if(dot(plane.xyz,p)<plane.w)continue;
          float value=pow(texture(density,p+0.5).r,decode);
          if(value<threshold)continue;
          value=pow(value,gamma);
          accumulated+=(1.0-accumulated)*(1.0-exp(-44.0*opacity*exp2(exposure)*value*dt));
        }
        if(accumulated<0.001)discard;
        color=vec4(mix(vec3(.76),vec3(.35,.79,.94),intensity),accumulated);
      }`,
  });
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(8,8,8),material);
  return {mesh, uniforms, peak, dispose:()=>{texture.dispose();mesh.geometry.dispose();material.dispose();}};
}
