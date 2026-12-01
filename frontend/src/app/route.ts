/** Hash routes work on the local server and static hosts without rewrite rules. */
export const labNames=['home','periodic','compare','atomic','molecular','dynamics','spectroscopy','experiments','computation','materials','nuclear','learning','research','validation','history'] as const;
export type Lab=typeof labNames[number];
const visited=new Map<string,string>();
let lastScientificRoute:string|undefined;
export function readRoute(){const p=new URLSearchParams(location.hash.slice(1));if(!p.has('lab')&&!location.hash)return new URLSearchParams({lab:'home'});if(!labNames.includes(p.get('lab') as Lab))return new URLSearchParams({lab:'atomic'});return p;}
export function writeRoute(p:URLSearchParams,push=false){const hash='#'+p.toString();if(location.hash!==hash)history[push?'pushState':'replaceState'](null,'',location.pathname+location.search+hash);rememberRoute();}
export function rememberRoute(){
 const p=readRoute(), lab=p.get('lab')!, route=p.toString();
 visited.set(lab,route);
 if(lab!=='home'&&lab!=='research'&&lab!=='history')lastScientificRoute=route;
}
export function previousScientificRoute(){return lastScientificRoute;}
export function routeForLab(lab:Lab){return new URLSearchParams(visited.get(lab)??`lab=${lab}`);}
/** Both atomic experiences share species, camera and display session parameters. */
export function atomicExperienceRoute(live: boolean) {
 const current=readRoute();
 const route=current.get('lab')==='atomic'?current:routeForLab('atomic');
 if(live)route.set('experience','live');else route.delete('experience');
 return route;
}
export function toolKey(scope:string){return scope==='qc'?'sub':'tool';}
export function selectTool(scope:string,value:string,push=true){const p=readRoute();p.set(toolKey(scope),value);if(scope!=='qc')p.delete('sub');p.delete('session');p.delete('params');p.delete('view');p.delete('rightCamera');writeRoute(p,push);}
function parameterKey(key:string){const p=readRoute();return `qal-session-v1:${p.get('lab')}:${p.get('tool')??''}:${p.get('sub')??''}:${key}`;}
export function savedParameters(key:string):Record<string,string>|undefined{
 try{const p=readRoute(),raw=p.get('session')===key?p.get('params'):sessionStorage.getItem(parameterKey(key));if(!raw||raw.length>8192)return;const value=JSON.parse(raw);if(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length<=40&&Object.values(value).every(v=>typeof v==='string'&&v.length<=8192))return value;}catch{/* Invalid route/storage: use defaults. */}
}
export function rememberParameters(key:string,values:Record<string,string>){
 const text=JSON.stringify(values);if(text.length>8192)return;
 const p=readRoute();p.set('session',key);p.set('params',text);writeRoute(p);
 try{sessionStorage.setItem(parameterKey(key),text);}catch{/* Storage is optional. */}
}
/** Mount the selected tool once; avoid firing the default solver on a deep link. */
export function mountTools(host:HTMLElement,attribute:string,target:HTMLElement,mount:(key:string)=>()=>void,defaultTool:string,scope=attribute){
 const buttons=[...host.querySelectorAll<HTMLButtonElement>(`[data-${attribute}]`)];
 const keyOf=(b:HTMLButtonElement)=>b.getAttribute(`data-${attribute}`)!;
 const requested=readRoute().get(toolKey(scope)),initial=buttons.some(b=>keyOf(b)===requested)?requested!:defaultTool;
 const p=readRoute();p.set(toolKey(scope),initial);if(scope!=='qc'&&initial!=='quantum')p.delete('sub');writeRoute(p);
 let current=initial,cleanup:()=>void;
 const activate=(key:string)=>{
  for(const button of buttons){
   const active=keyOf(button)===key;
   button.setAttribute('aria-pressed',String(active));
   const nav=button.closest('nav');
   if(!active||!nav||nav.scrollWidth<=nav.clientWidth)continue;
   const {left,right}=button.getBoundingClientRect(), bounds=nav.getBoundingClientRect();
   if(right>bounds.right)nav.scrollLeft+=right-bounds.right;
   else if(left<bounds.left)nav.scrollLeft+=left-bounds.left;
  }
  cleanup=mount(key);
 };
 activate(initial);
 for(const b of buttons)b.onclick=()=>{const key=keyOf(b);if(key===current)return;cleanup();current=key;selectTool(scope,key);activate(key);};
 return()=>cleanup();
}
