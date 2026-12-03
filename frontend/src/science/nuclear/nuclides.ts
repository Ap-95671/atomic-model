import { random } from '../../static/math';
export const evaluation='NUBASE2020';
export const evaluationUrl='https://amdc.impcas.ac.cn/masstables/Ame2020/filel.html';
export const year=365.25*86400;
type Mode='α'|'β−'|'γ / IT';
interface Nuclide {
  symbol:string; z:number; a:number; excessKeV:number; spin:string;
  halfLife:number|null; abundance?:number; mode?:Mode; daughter?:string; isomer?:boolean;
}
export const nuclides:Record<string,Nuclide>={
  'H-1':{symbol:'H',z:1,a:1,excessKeV:7288.971064,spin:'1/2⁺',halfLife:null,abundance:99.9855},
  'H-2':{symbol:'H',z:1,a:2,excessKeV:13135.722895,spin:'1⁺',halfLife:null,abundance:.0145},
  'H-3':{symbol:'H',z:1,a:3,excessKeV:14949.81090,spin:'1/2⁺',halfLife:12.32*year,mode:'β−',daughter:'He-3'},
  'He-3':{symbol:'He',z:2,a:3,excessKeV:14931.21888,spin:'1/2⁺',halfLife:null,abundance:.0002},
  'He-4':{symbol:'He',z:2,a:4,excessKeV:2424.91587,spin:'0⁺',halfLife:null,abundance:99.9998},
  'C-12':{symbol:'C',z:6,a:12,excessKeV:0,spin:'0⁺',halfLife:null,abundance:98.94},
  'C-14':{symbol:'C',z:6,a:14,excessKeV:3019.893,spin:'0⁺',halfLife:5700*year,mode:'β−',daughter:'N-14'},
  'N-14':{symbol:'N',z:7,a:14,excessKeV:2863.4168,spin:'1⁺',halfLife:null,abundance:99.6205},
  'O-16':{symbol:'O',z:8,a:16,excessKeV:-4737.0021,spin:'0⁺',halfLife:null,abundance:99.757},
  'Ca-40':{symbol:'Ca',z:20,a:40,excessKeV:-34846.402,spin:'0⁺',halfLife:null,abundance:96.941},
  'Fe-56':{symbol:'Fe',z:26,a:56,excessKeV:-60607.16,spin:'0⁺',halfLife:null,abundance:91.754},
  'Ni-62':{symbol:'Ni',z:28,a:62,excessKeV:-66746.4,spin:'0⁺',halfLife:null,abundance:3.6345},
  'Sr-90':{symbol:'Sr',z:38,a:90,excessKeV:-85950.9,spin:'0⁺',halfLife:28.91*year,mode:'β−',daughter:'Y-90'},
  'Y-90':{symbol:'Y',z:39,a:90,excessKeV:-86496.9,spin:'2⁻',halfLife:64.05*3600,mode:'β−',daughter:'Zr-90'},
  'Zr-90':{symbol:'Zr',z:40,a:90,excessKeV:-88772.55,spin:'0⁺',halfLife:null,abundance:51.45},
  'Sn-120':{symbol:'Sn',z:50,a:120,excessKeV:-91097.7,spin:'0⁺',halfLife:null,abundance:32.58},
  'Ba-137m':{symbol:'Ba',z:56,a:137,excessKeV:-87059.74,spin:'11/2⁻',halfLife:2.552*60,mode:'γ / IT',daughter:'Ba-137',isomer:true},
  'Ba-137':{symbol:'Ba',z:56,a:137,excessKeV:-87721.40,spin:'3/2⁺',halfLife:null,abundance:11.23},
  'Pb-206':{symbol:'Pb',z:82,a:206,excessKeV:-23785.5,spin:'0⁺',halfLife:null,abundance:24.1},
  'Pb-208':{symbol:'Pb',z:82,a:208,excessKeV:-21748.5,spin:'0⁺',halfLife:null,abundance:52.4},
  'Po-210':{symbol:'Po',z:84,a:210,excessKeV:-15953.1,spin:'0⁺',halfLife:138.376*86400,mode:'α',daughter:'Pb-206'},
};
export const magicNumbers=[2,8,20,28,50,82,126];
const massUKeV=931494.10372;
export function nuclearProperties(n:Nuclide) {
  const neutrons=n.a-n.z;
  const mass=n.a+n.excessKeV/massUKeV;
  const bindingMeV=(n.z*nuclides['H-1'].excessKeV+neutrons*8071.3181-n.excessKeV)/1000;
  return {neutrons,mass,bindingMeV,massDefect:bindingMeV*1000/massUKeV,bindingPerNucleon:bindingMeV/n.a};
}

/** Expectation for one initial parent in a serial chain with a stable endpoint. */
export function decayFractions(t:number, first:number, second?:number) {
  const parent=Math.exp(-first*t), lost=-Math.expm1(-first*t);
  if(second===undefined)return [parent,lost];
  const difference=Math.abs(second-first), slow=Math.min(first,second);
  const intermediate=difference===0?first*t*parent:first/difference*Math.exp(-slow*t)*(-Math.expm1(-difference*t));
  return [parent,intermediate,Math.max(0,lost-intermediate)];
}
export function decayExperiment(parent:string, initial:number, halfLives:number,seed:number){
  if(!Object.hasOwn(nuclides,parent)||!Number.isInteger(initial)||initial<1||initial>20000||
    !Number.isFinite(halfLives)||halfLives<.1||halfLives>20||!Number.isInteger(seed)||seed<0||seed>0xffffffff)
    throw new Error('Use a supported nuclide, 1–20,000 nuclei, 0.1–20 half-lives and a valid seed.');
  const selected=nuclides[parent];
  if(!selected.halfLife||!selected.daughter)return {ids:[parent],frames:[],duration:0};
  const daughter=nuclides[selected.daughter], ids=[parent,selected.daughter];
  if(daughter.halfLife&&daughter.daughter)ids.push(daughter.daughter);
  const first=Math.LN2/selected.halfLife, second=daughter.halfLife?Math.LN2/daughter.halfLife:undefined;
  const duration=selected.halfLife*halfLives, steps=200;
  const bins=Array.from({length:ids.length-1},()=>new Uint32Array(steps+1));
  const randomNumber=random(seed);
  const waiting=(lambda:number)=>-Math.log1p(-randomNumber())/lambda;
  function record(time:number,bin:Uint32Array) {
    const index=Math.max(1,Math.ceil(time/duration*steps));
    if(index<=steps)bin[index]++;
  }
  for(let i=0;i<initial;i++){
    const time=waiting(first);
    record(time,bins[0]);
    if(second!==undefined)record(time+waiting(second),bins[1]);
  }
  const observed=[initial,...ids.slice(1).map(()=>0)];
  const frames=Array.from({length:steps+1},(_,step)=>{
    const time=duration*step/steps;
    bins.forEach((bin,index)=>{observed[index]-=bin[step];observed[index+1]+=bin[step];});
    const expected=decayFractions(time,first,second).map(x=>x*initial);
    const activity=expected[0]*first+(second===undefined?0:expected[1]*second);
    return {time,expected,observed:[...observed],activity};
  });
  return {ids,frames,duration};
}
