import {savedParameters,rememberParameters} from '../app/route';
import {runtime,advancedMessage} from "../services/runtime";
import { esc } from '../components/dom';
import { api } from '../services/api';
import { JobClient } from '../services/jobs';

/** Mounted lab lifetime: superseded requests, status, validation and local presets. */
export class LabSession {
  private controller?: AbortController;
  private jobs=new JobClient();
  private revision=0;
  private closed=false;
  private browserCalculation=false;
  private original: Record<string,string>={};
  private media=matchMedia('(max-width:760px)');
  private responsive=()=>{const details=this.host.querySelector<HTMLDetailsElement>('.lab-settings');if(details)details.open=!this.media.matches;};
  readonly hasRestoredParameters:boolean;
  readonly status: HTMLElement;
  readonly result: HTMLElement;
  constructor(readonly host: HTMLElement, readonly key: string, title: string, description: string, controls: string) {
    host.innerHTML=`<div class="lab-heading"><div><span class="eyebrow">QUANTUM ATOM LAB / ${esc(key.toUpperCase())}</span><h1 tabindex="-1">${esc(title)}</h1><p>${esc(description)}</p></div></div><div class="lab-layout"><aside class="lab-controls"><details class="lab-settings" open><summary>Experiment parameters</summary><form>${controls}<div class="lab-actions"><button type="submit" class="primary">Calculate</button><button type="button" data-cancel hidden>Cancel calculation</button><button type="button" data-save>Save parameters</button><button type="button" data-restore>Restore saved</button><button type="button" data-defaults>Defaults</button></div></form></details><p class="lab-status" role="status" aria-live="polite">Ready.</p></aside><section class="lab-results" aria-label="Scientific results"><div data-result></div></section></div>`;
    if(runtime.mode==='public'){
      const quality=host.querySelector<HTMLSelectElement>('[name="quality"]');
      if(quality&&key==='molecular'){quality.value='preview';[...quality.options].forEach(option=>option.disabled=option.value!=='preview');}
      const count=host.querySelector<HTMLInputElement>('[name="count"]');if(count)count.max='10000';
      const grid=host.querySelector<HTMLSelectElement>('[name="grid"]');
      if(grid)[...grid.options].forEach(option=>option.disabled=(key==='tunneling'?Number(option.value)>1024:key==='materials'?Number(option.value)>81:key==='general-well'?Number(option.value)>257:false));
      const qubits=host.querySelector<HTMLInputElement>('[name="qubits"]');if(qubits)qubits.max='4';
      const shots=host.querySelector<HTMLInputElement>('[name="shots"]');if(shots)shots.max='5000';
    }
    this.responsive();this.media.addEventListener("change",this.responsive);
    this.status=host.querySelector('.lab-status')!; this.result=host.querySelector('[data-result]')!;
    for(const el of this.inputs())this.original[el.name]=el.value;
    const previous=savedParameters(key);this.hasRestoredParameters=!!previous;
    if(previous)for(const el of this.inputs()){const value=previous[el.name];if(typeof value==='string'){const old=el.value;el.value=value;if(!el.checkValidity())el.value=old;}}
    this.remember();
    host.querySelector('[data-save]')!.addEventListener('click',()=>{
      if(!this.form.reportValidity())return;
      try {localStorage.setItem(`quantum-lab:${key}:v1`,JSON.stringify(Object.fromEntries(this.inputs().map(i=>[i.name,i.value]))));this.status.textContent='Parameters saved on this device.';}
      catch {this.status.textContent='Local storage is unavailable.';}
    });
    host.querySelector('[data-restore]')!.addEventListener('click',()=>{
      try {const stored=localStorage.getItem(`quantum-lab:${key}:v1`); if(!stored){this.status.textContent='No saved parameters for this experiment.';return;} this.restore(JSON.parse(stored));}
      catch {this.status.textContent='Saved parameters could not be read.';}
    });
    host.querySelector('[data-defaults]')!.addEventListener('click',()=>this.restore(this.original));
    host.querySelector('[data-cancel]')!.addEventListener('click',()=>{void this.cancelJob();});
    this.form.addEventListener('input',()=>this.invalidate());
    this.form.addEventListener('change',()=>this.invalidate());
  }
  get form(){return this.host.querySelector('form')!;}
  inputs(){return [...this.host.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('form [name]')];}
  params(){return new URLSearchParams(this.inputs().map(i=>[i.name,i.value]));}
  private restore(values: unknown){
    if(!values || typeof values!=='object')throw new Error('Invalid configuration');
    for(const input of this.inputs()){
      const value=(values as Record<string,unknown>)[input.name];
      if(typeof value==='string' && value.length<=8192)input.value=value;
    }
    this.invalidate(); this.form.requestSubmit();
  }
  private remember(){rememberParameters(this.key,Object.fromEntries(this.inputs().map(el=>[el.name,el.value])));}
  invalidate(){
    this.remember();queueMicrotask(()=>{if(!this.closed)this.remember();});
    this.controller?.abort(); this.browserCalculation=false; void this.jobs.cancel().catch(()=>{}); ++this.revision;
    this.status.setAttribute('role','status');
    this.status.textContent='Parameters changed. Calculate to update the results.';
    this.host.querySelector<HTMLElement>('[data-cancel]')!.hidden=true;
    this.result.hidden=true;
    this.host.querySelector('.lab-results')?.setAttribute('aria-busy','false');
  }
  async run<T>(source: string | ((signal: AbortSignal, report: (message: string) => void) => Promise<T>), render: (data:T)=>void){
    void this.jobs.cancel().catch(()=>{}); this.controller?.abort(); this.controller=new AbortController();const id=++this.revision;
    const browser=typeof source!=='string';this.browserCalculation=browser;
    this.host.querySelector<HTMLElement>('[data-cancel]')!.hidden=!browser;
    this.remember();this.result.hidden=true;
    this.status.setAttribute('role','status');this.status.textContent='Calculating…';
    this.host.querySelector('.lab-results')?.setAttribute('aria-busy','true');
    try {
      const data=browser ? await source(this.controller.signal,message=>{
        if(!this.closed&&id===this.revision)this.status.textContent=message;
      }) : await api<T>(source,this.controller.signal);
      if(this.closed || id!==this.revision)return;
      render(data);
      if(runtime.static_demo&&!browser){const provenance=(data as {_provenance?:{kind:string;note?:string}})._provenance;const note=document.createElement('p');note.className='execution-note';note.textContent=provenance?.kind==='precomputed'?'PRECOMPUTED / SOURCE DATA · '+(provenance.note??'Recorded parameters and limitations apply.'):provenance?.kind==='reference'?'REFERENCE SCHEME · qualitative, no numerical molecular energies.':provenance?'BROWSER CALCULATION · '+provenance.kind:'BROWSER REFERENCE DATA';this.result.prepend(note);}
      this.result.hidden=false;this.status.textContent=runtime.static_demo?'Browser result ready.':'Calculation complete.';
    } catch(error){
      if(this.closed || id!==this.revision || (error as Error).name==='AbortError')return;
      if(browser)this.result.hidden=true;
      if(runtime.static_demo&&/Requires the advanced local/.test((error as Error).message)){this.result.innerHTML='<div class="result-heading"><h2>Local Python engine required</h2><p>This solver is unavailable in the browser demonstration. No calculation was performed.</p><p><a href="/demo-guide.html" target="_blank" rel="noreferrer">Supported experiments and local setup</a></p></div>';this.result.hidden=false;this.status.textContent='Unavailable in browser mode.';}else{this.status.setAttribute('role','alert');this.status.textContent=`Calculation failed: ${(error as Error).message}. Use Calculate to retry.`;}
    } finally {
      if(!this.closed && id===this.revision){
        this.browserCalculation=false;
        this.host.querySelector<HTMLElement>('[data-cancel]')!.hidden=true;
        this.host.querySelector('.lab-results')?.setAttribute('aria-busy','false');
      }
    }
  }
  async cancelJob(){
    if(this.browserCalculation){
      this.invalidate();this.browserCalculation=false;this.status.textContent='Browser calculation cancelled.';
      return;
    }
    const id=++this.revision;this.controller?.abort();this.status.textContent='Stopping calculation process…';
    try{const job=await this.jobs.cancel();if(!this.closed && id===this.revision)this.status.textContent=job?'Calculation cancelled; backend process stop requested.':'No calculation running.';}
    catch(error){if(!this.closed && id===this.revision)this.status.textContent=String(error);}
    if(!this.closed && id===this.revision){this.host.querySelector<HTMLElement>('[data-cancel]')!.hidden=true;this.host.querySelector('.lab-results')?.setAttribute('aria-busy','false');}
  }
  async runJob<T>(body:unknown,render:(data:T,calculationId:string,jobId:string)=>void){
    if(!runtime.advanced_computation){
      this.result.innerHTML=`<div class="result-heading"><h2>Advanced local calculation</h2><p>${esc(advancedMessage)}</p>${runtime.static_demo?'<p><a href="/demo-guide.html" target="_blank" rel="noreferrer">See supported browser experiments and recorded HF datasets</a></p>':''}</div>`;
      this.result.hidden=false;this.status.textContent='Available in advanced local mode.';return;
    }
    this.remember();this.controller?.abort();const id=++this.revision;
    this.result.hidden=true;this.status.setAttribute('role','status');this.status.textContent='Starting calculation…';
    this.host.querySelector<HTMLElement>('[data-cancel]')!.hidden=false;
    this.host.querySelector('.lab-results')?.setAttribute('aria-busy','true');
    try{
      const job=await this.jobs.run<T>(body,current=>{
        if(this.closed||id!==this.revision)return;
        const last=current.progress.at(-1);
        this.status.textContent=`${current.stage} · ${current.elapsed_seconds.toFixed(1)} s${last?.iteration?` · cycle ${last.iteration}`:''}`;
      });
      if(this.closed||id!==this.revision)return;
      render(job.result!,job.calculation_id,job.id);this.result.hidden=false;this.status.textContent='Calculation complete.';
    }catch(error){
      if(this.closed||id!==this.revision||(error as Error).name==='AbortError')return;
      if(runtime.static_demo&&/Requires the advanced local/.test((error as Error).message)){this.result.innerHTML='<div class="result-heading"><h2>Local Python engine required</h2><p>This solver is unavailable in the browser demonstration. No calculation was performed.</p><p><a href="/demo-guide.html" target="_blank" rel="noreferrer">Supported experiments and local setup</a></p></div>';this.result.hidden=false;this.status.textContent='Unavailable in browser mode.';}else{this.status.setAttribute('role','alert');this.status.textContent=`Calculation failed: ${(error as Error).message}. Use Calculate to retry.`;}
    }finally{
      if(!this.closed&&id===this.revision){this.host.querySelector<HTMLElement>('[data-cancel]')!.hidden=true;this.host.querySelector('.lab-results')?.setAttribute('aria-busy','false');}
    }
  }
  dispose=()=>{void this.jobs.cancel().catch(()=>{});this.media.removeEventListener("change",this.responsive);this.closed=true;this.controller?.abort();++this.revision;};
}
export const numberField=(name:string,label:string,value:number,min:number,max:number,step: number | 'any'=1)=>`<label>${label}<input name="${name}" type="number" value="${value}" min="${min}" max="${max}" step="${step}" required></label>`;
export const speciesField=`<label>One-electron species<select name="species"><option value="h">Hydrogen-1</option><option value="he">Helium-4 ion He⁺</option></select></label>`;
export const speciesParams=(params:URLSearchParams)=>{
  const he=params.get('species')==='he';params.delete('species');params.set('z',he?'2':'1');params.set('a',he?'4':'1');params.set('charge',he?'1':'0');return params;
};
export const assumptions=(body:string)=>`<details class="assumptions" open><summary>Scientific assumptions & interpretation</summary><p>${esc(body)}</p></details>`;
