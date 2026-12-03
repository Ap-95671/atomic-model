import {$} from '../components/dom';
import {readRoute,writeRoute,rememberRoute,routeForLab,atomicExperienceRoute,type Lab} from './route';
export type {Lab} from './route';
type Mount=(host:HTMLElement)=>()=>void;
const navigationIcons: Record<string,string> = {
 live:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M5 12h4l2-4 2 8 2-4h4',
 home:'M3 9l9-6 9 6v11H3z M9 20v-7h6v7',
 atomic:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c4 4 4 14 0 18-4-4-4-14 0-18',
 periodic:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 compare:'M3 5h18v14H3z M12 5v14 M6 10h3 M15 14h3',
 molecular:'M11 9 6 5m8 4 4-3m-6 7v5 M4 3h3v3H4z M17 3h4v4h-4z M9 8h6v6H9z M10 18h4v3h-4z',
 dynamics:'M2 12h3l3-7 4 14 4-14 3 7h3',
 spectroscopy:'M3 19h18 M5 15v-4 M9 15V6 M13 15V9 M17 15V4 M21 15v-4',
 experiments:'M9 3h6 M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3 M7 15h10',
 computation:'M5 3h14v18H5z M8 7h8 M8 11h2m4 0h2m-8 3h2m4 0h2m-8 3h2m4 0h2',
 materials:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5 M12 12v10',
 nuclear:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M10 12h4 M12 10v4',
 learning:'M4 6h4v4H4z M16 5h4v4h-4z M16 15h4v4h-4z M8 8l8-1 M8 9l8 8',
 research:'M5 4h14v16H5z M8 4v16 M11 8h5 M11 12h5 M11 16h3',
 validation:'M5 4h14v16H5z M8 12l3 3 5-6',
 history:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v6l4 2',
 guide:'M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15',
};
const mounts=new Map<Lab,Mount>();
export function registerLab(lab:Lab,mount:Mount){mounts.set(lab,mount);}
/** Load optional tools on demand; old imports may finish after navigation. */
export function lazyMount(load:()=>Promise<Mount>): Mount {
 let ready:Mount|undefined,pending:Promise<Mount>|undefined;
 return host=>{
  // Native imports are asynchronous even when cached. Mount already-loaded
  // tools synchronously so repeat navigation doesn't wait another frame.
  if(ready)return ready(host);
  let closed=false,cleanup:(()=>void)|undefined;
  const start=()=>{
   host.innerHTML='<p class="module-loading" role="status">Preparing the laboratory…</p>';
   const request=pending??=load().then(mount=>{ready=mount;return mount;}).catch(error=>{pending=undefined;throw error;});
   void request.then(mount=>{if(!closed)cleanup=mount(host);}).catch(()=>{
    if(closed)return;
    host.innerHTML='<div class="callout" role="alert">The laboratory could not load. Check your connection and retry. <button class="secondary" data-retry-module>Retry</button></div>';
    host.querySelector<HTMLButtonElement>('[data-retry-module]')!.onclick=start;
   });
  };start();return()=>{closed=true;cleanup?.();};
 };
}
export function registerLazyLab(lab:Lab,load:()=>Promise<Mount>){
 registerLab(lab,lazyMount(load));
}
/** One mounted lab lifetime. Re-selecting it is a no-op, never a fresh job. */
export function initializeNavigation(actions:{guide:()=>void;atomic?:(active:boolean,route:URLSearchParams)=>void}){
 const nav=document.createElement('nav');nav.className='lab-nav';nav.id='lab-navigation';nav.setAttribute('aria-label','Scientific laboratories');
 const items=[['home','Overview'],['atomic','Atomic Explorer'],['live','Live Atom'],['periodic','Periodic Table'],['compare','Orbital Comparison'],['molecular','Molecular Lab'],['dynamics','Quantum Dynamics'],['spectroscopy','Spectroscopy'],['experiments','Quantum Experiments'],['computation','Computational Chemistry'],['materials','Quantum Materials'],['nuclear','Atomic & Nuclear'],['learning','AI for Science'],['research','Research Workspace'],['validation','Scientific Validation'],['history','Atomic Theory'],['guide','Scientific Guide']];
 let cleanup:(()=>void)|undefined,current:string|undefined;
 const display=(route:URLSearchParams,force=false)=>{
  const lab=route.get('lab') as Lab;
  const target=lab==='atomic'&&route.get('experience')==='live'?'live':lab;
  if(!force&&target===current)return;
  cleanup?.();cleanup=undefined;current=target;
  const home=lab==='home';document.body.dataset.page=lab;
  $('home-workspace').hidden=!home;
  $('atomic-workspace').hidden=lab!=='atomic';$('lab-workspace').hidden=lab==='atomic'||home;
  // Move the existing viewer, preserving its WebGL context and scientific data.
  if(home)$('home-scene').append($('atomic-scene'));
  else document.querySelector('.atomic-stage')!.prepend($('atomic-scene'));
  if(lab==='atomic')$('atomic-utilities').append($('saved-tools'));
  else document.querySelector('.workspace-utilities')!.append($('saved-tools'));
  $('workspace-name').textContent=items.find(([key])=>key===target)?.[1]??'';
  nav.querySelectorAll<HTMLButtonElement>('[data-lab]').forEach(b=>{if(b.dataset.lab==='guide')return;const selected=b.dataset.lab===target;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});
  actions.atomic?.(lab==='atomic'||home,route);
  if(lab!=='atomic'&&!home)cleanup=mounts.get(lab)?.($('lab-workspace'));else $('lab-workspace').replaceChildren();
  document.title=`${items.find(([key])=>key===target)?.[1]??'Workspace'} · Quantum Atom Lab`;
 };
 for(const [key,name] of items){const button=document.createElement('button');button.innerHTML=`<svg class="rail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${navigationIcons[key]}"/></svg><span class="rail-label">${name}</span>`;button.title=name;button.setAttribute('aria-label',name);button.dataset.lab=key;button.onclick=()=>{
  if(key==='guide'){actions.guide();return;}if(current===key)return;
  rememberRoute();const next=key==='atomic'||key==='live'?atomicExperienceRoute(key==='live'):routeForLab(key as Lab);writeRoute(next,true);display(next);
 };nav.append(button);}
 $('atomic-workspace').before(nav);
 const toggle=$('nav-toggle');
 const app=$('app');
 const setRail=(collapsed:boolean)=>{
  app.classList.toggle('rail-collapsed',collapsed);
  toggle.setAttribute('aria-expanded',String(!collapsed));
  toggle.setAttribute('aria-label',collapsed?'Expand laboratory navigation':'Collapse laboratory navigation');
 };
 const compact=matchMedia('(max-width: 1000px)');
 let preference: string | null = null;
 try{preference=localStorage.getItem('qal-navigation');}catch{/* Optional preference. */}
 const adaptRail=()=>setRail(preference===null?compact.matches:preference==='collapsed');
 adaptRail();compact.addEventListener('change',adaptRail);
 toggle.onclick=()=>{
  preference=app.classList.contains('rail-collapsed')?'expanded':'collapsed';
  adaptRail();
  try{localStorage.setItem('qal-navigation',preference);}catch{/* Optional preference. */}
 };
 const restore=()=>{const p=readRoute();writeRoute(p);display(p,true);};
 // Every supported route lives in the fragment. Back/Forward and direct hash
 // edits emit hashchange; pushState calls above mount explicitly, exactly once.
 window.addEventListener('hashchange',restore);
 restore();
 window.addEventListener('pagehide',event=>{if(!event.persisted){cleanup?.();cleanup=undefined;}});
}
