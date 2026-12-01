import { labNames, type Lab } from '../../app/route';
import { parsePotential } from '../tdse/expression';

export const schema='qal-notebook-v1';
export const sweepVersion='qal-expression-sweep-1';
export const notebookLimit=20;
export const fileLimit=256*1024;

export interface Sweep {
  expression:string; lower:number; upper:number; points:number; parameters:number[];
  xLabel:string; yLabel:string;
}
export interface Configuration { route:string; software:string; recordedAt:string }
export interface Notebook {
  id:string; name:string; updatedAt:string;
  objective:string; method:string; discussion:string; limitations:string; references:string; equation:string;
  configurations:Configuration[];
  sweep:Sweep|null;
}
export const defaultSweep:Sweep={
  expression:'0.5*y*x^2',lower:-3,upper:3,points:101,parameters:[.5,1,2],
  xLabel:'Position / a₀',yLabel:'Potential / Eₕ',
};
export const fields=['objective','method','discussion','limitations','references','equation'] as const;
const configurationLimit=8;
const textLimit=3000;

export function canonicalRoute(raw:string){
  if(raw.length>18000)throw new Error('Configuration exceeds the supported size.');
  const route=new URLSearchParams(raw.replace(/^#/, ''));
  const lab=route.get('lab') as Lab;
  if(!labNames.includes(lab)||lab==='home'||lab==='research'||[...route].length>40)
    throw new Error('Open a scientific laboratory to capture a configuration.');
  const params=route.get('params');
  if(params!==null){
    const values=JSON.parse(params) as unknown;
    if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length>40||
      Object.values(values).some(value=>typeof value!=='string'))throw new Error('Invalid laboratory parameters.');
    route.set('params',JSON.stringify(Object.fromEntries(Object.entries(values).sort(([a],[b])=>a<b?-1:a>b?1:0))));
  }
  route.sort();
  return route.toString();
}

export async function configurationId(config:Pick<Configuration,'route'|'software'>){
  const content=new TextEncoder().encode(config.software+'\n'+canonicalRoute(config.route));
  const hash=await crypto.subtle.digest('SHA-256',content);
  return [...new Uint8Array(hash)].map(i=>i.toString(16).padStart(2,'0')).join('');
}

export function runSweep(s:Sweep){
  if(!Number.isFinite(s.lower)||!Number.isFinite(s.upper)||Math.abs(s.lower)>1e6||Math.abs(s.upper)>1e6||s.lower>=s.upper||
    !Number.isInteger(s.points)||s.points<3||s.points>400||s.parameters.length<1||s.parameters.length>6||
    s.parameters.some(value=>!Number.isFinite(value)||Math.abs(value)>1e6))
    throw new Error('Use 3–400 points, an increasing range and 1–6 finite parameter values within ±1,000,000.');
  const evaluate=parsePotential(s.expression);
  const x=Array.from({length:s.points},(_,i)=>s.lower+(s.upper-s.lower)*i/(s.points-1));
  const series=s.parameters.map(parameter=>({parameter, values:x.map(position=>{
    const value=evaluate(position,parameter);
    if(!Number.isFinite(value)||Math.abs(value)>1e15)
      throw new Error('The expression must stay finite with magnitude at most 10¹⁵ at every sampled point.');
    return value;
  })}));
  return {x,series};
}

function record(value:unknown){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid notebook record.');
  return value as Record<string,unknown>;
}
function boundedText(value:unknown,name:string,max:number){
  if(typeof value!=='string'||value.length>max)throw new Error('Invalid '+name+' length.');
  return value;
}
function date(value:unknown){
  const timestamp=boundedText(value,'timestamp',35);
  if(!Number.isFinite(Date.parse(timestamp)))throw new Error('Invalid notebook timestamp.');
  return timestamp;
}
export function validateNotebook(value:unknown):Notebook{
  const data=record(value), id=boundedText(data.id,'identifier',64), name=boundedText(data.name,'name',80).trim();
  if(!/^[a-f0-9-]{36}$/.test(id)||!name||!Array.isArray(data.configurations)||data.configurations.length>configurationLimit)
    throw new Error('Invalid notebook identifier, name, or configuration list.');
  const configurations=data.configurations.map(entry=>{
    const c=record(entry);
    return {route:canonicalRoute(boundedText(c.route,'route',18000)),software:boundedText(c.software,'software',120),recordedAt:date(c.recordedAt)};
  });
  let sweep:Sweep|null=null;
  if(data.sweep!==null){
    const s=record(data.sweep);
    if(typeof s.lower!=='number'||typeof s.upper!=='number'||typeof s.points!=='number'||!Array.isArray(s.parameters))
      throw new Error('Invalid sweep parameters.');
    sweep={expression:boundedText(s.expression,'expression',256),lower:s.lower,upper:s.upper,points:s.points,
      parameters:s.parameters,xLabel:boundedText(s.xLabel,'axis label',64),yLabel:boundedText(s.yLabel,'axis label',64)};
    if(!sweep.xLabel.trim()||!sweep.yLabel.trim())throw new Error('Enter both axis labels and units.');
    runSweep(sweep);
  }
  const notes=Object.fromEntries(fields.map(key=>[key,boundedText(data[key],key,key==='equation'?512:textLimit)])) as Pick<Notebook,typeof fields[number]>;
  return {id,name,updatedAt:date(data.updatedAt),...notes,configurations,sweep};
}
export function newNotebook(name='Untitled experiment'):Notebook{
  return {id:crypto.randomUUID(),name,updatedAt:new Date().toISOString(),objective:'',method:'',discussion:'',
    limitations:'',references:'',equation:'',configurations:[],sweep:null};
}
