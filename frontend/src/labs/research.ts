import katex from 'katex';
import { previousScientificRoute } from '../app/route';
import { esc } from '../components/dom';
import { plot } from '../components/plot';
import { download, csv, plotPng } from '../services/export';
import { canonicalRoute, configurationId, defaultSweep, fields, fileLimit, newNotebook, notebookLimit,
  runSweep, schema, sweepVersion, validateNotebook, type Notebook } from '../science/research/notebook';

const storageKey='qal-research-notebooks-1', colors=['#68cce7','#efad79','#9bd6b6','#e6a4ce','#f7d578','#beb8f8'];
const sections={objective:'Objective',method:'Mathematics and method',discussion:'Discussion and validation',limitations:'Limitations',references:'References',equation:'Equation'};
function publicationPlot(plotSvg:SVGSVGElement,parameters:number[]){
  const figure=plotSvg.cloneNode(true) as SVGSVGElement, ns='http://www.w3.org/2000/svg';
  figure.setAttribute('viewBox','0 0 760 326');
  const key=document.createElementNS(ns,'g');
  parameters.forEach((value,i)=>{
    const x=78+216*(i%3), y=299+16*Math.floor(i/3);
    const mark=document.createElementNS(ns,'path'), text=document.createElementNS(ns,'text');
    mark.setAttribute('d',`M${x} ${y-4}h16`);mark.setAttribute('stroke',colors[i]);mark.setAttribute('stroke-width','2');
    text.setAttribute('x',String(x+22));text.setAttribute('y',String(y));text.setAttribute('fill','#dbe6ef');
    text.textContent='y = '+value;
    key.append(mark,text);
  });
  figure.append(key);
  return figure;
}
function markdown(raw:string){
  const inline=(s:string)=>esc(s).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>');
  return raw.trim().split(/\n\s*\n/).filter(Boolean).map(part=>{
    const lines=part.split('\n');
    if(lines.every(line=>/^[-*] /.test(line)))return '<ul>'+lines.map(line=>'<li>'+inline(line.slice(2))+'</li>').join('')+'</ul>';
    return lines.map(line=>/^#{1,3} /.test(line)?'<h4>'+inline(line.replace(/^#+ /,''))+'</h4>':'<p>'+inline(line)+'</p>').join('');
  }).join('');
}
function equationMarkup(raw:string){
  if(!raw.trim())return '';
  return katex.renderToString(raw,{displayMode:true,output:'mathml',trust:false,throwOnError:true,maxExpand:200,maxSize:8});
}
async function softwareVersion(){
  try{
    const server=await fetch(new URL('build-info.json',document.baseURI),{signal:AbortSignal.timeout(2500)});
    if(server.ok){
      const build=await server.json() as {source_commit?:unknown;source_dirty?:unknown};
      if(typeof build.source_commit==='string'&&build.source_commit.length>0&&build.source_commit.length<=100)
        return build.source_commit+(build.source_dirty?' (working tree changes)':'');
    }
  }catch{/* Unversioned checkout remains explicitly labeled. */}
  return 'Local build / revision unavailable';
}
export function mountResearch(host:HTMLElement){
  const previous=previousScientificRoute();
  let notebooks:Notebook[]=[];
  try{
    const data=JSON.parse(localStorage.getItem(storageKey)??'[]');
    if(Array.isArray(data))notebooks=data.slice(0,notebookLimit).flatMap(item=>{
      try{return [validateNotebook(item)];}catch{return [];}
    });
  }catch{/* Fresh workspace when storage is unavailable. */}
  if(!notebooks.length)notebooks.push(newNotebook());
  let current=notebooks[0], disposed=false, revision=0;
  const undo:Notebook[]=[] , redo:Notebook[]=[];
  host.innerHTML=`<div class="lab-heading"><div><h1 tabindex="-1">Research Workspace</h1>
    <p>Organize experiment configurations, notes, and numerical results in notebooks stored on this device.</p></div></div>
    <div class="lab-layout"><aside class="lab-controls"><details class="lab-settings" open><summary>Notebooks and files</summary>
    <label>Notebook<select data-notebooks></select></label>
    <div class="lab-actions"><button data-new>New notebook</button><button data-duplicate>Duplicate notebook</button>
    <button data-undo-note>Undo edit</button><button data-redo-note>Redo edit</button></div>
    <label>Import notebook JSON<input type="file" accept=".json,application/json" data-notebook-import></label>
    <div class="lab-actions"><button data-json>Export notebook JSON</button><button data-html>Export report HTML</button>
    <button data-print>Print or save PDF</button></div>
    <p>Laboratory captures store URL parameters. Attach experimental details and external reference versions in the notes.</p>
    </details><p role="status" data-note-status>Ready.</p></aside>
    <section class="lab-results" aria-label="Research notebook">
    <form data-edit-notebook><h2>Notebook cells</h2>
    <label>Experiment name<input name="name" maxlength="80" required></label>
    ${fields.filter(key=>key!=='equation').map(key=>`<label>${sections[key]}<textarea name="${key}" maxlength="3000" rows="3"></textarea></label>`).join('')}
    <label>Equation / LaTeX<textarea name="equation" maxlength="512" rows="2" placeholder="V(x)=\\frac12 kx^2"></textarea></label>
    <button>Save notebook cells</button></form>
    <div data-notebook-preview></div>
    <h2>Simulation configurations</h2>
    <div class="lab-actions"><button data-capture ${previous?'':'disabled'}>Capture last laboratory</button></div>
    ${previous?'':'<p>Visit a scientific laboratory before capturing a configuration.</p>'}
    <div data-configurations></div>
    <form data-sweep-form><h2>Parameter sweep</h2>
    <p>Evaluate a real expression over position <var>x</var> for one to six values of parameter <var>y</var>. Functions include sin, cos, exp, sqrt and log. Use explicit multiplication.</p>
    <label>Expression<input name="expression" maxlength="256" required></label>
    <div class="lab-field-grid"><label>Start x<input name="lower" type="number" step="any" required></label>
    <label>End x<input name="upper" type="number" step="any" required></label>
    <label>Sample points<input name="points" type="number" min="3" max="400" required></label></div>
    <label>Parameter y values, comma separated<input name="parameters" required maxlength="120"></label>
    <div class="lab-field-grid"><label>Horizontal axis and unit<input name="xLabel" maxlength="64" required></label>
    <label>Vertical axis and unit<input name="yLabel" maxlength="64" required></label></div>
    <button>Run parameter sweep</button></form>
    <section data-sweep-results aria-label="Sweep results"></section></section></div>`;
  const q=<T extends HTMLElement>(selector:string)=>host.querySelector<T>(selector)!;
  const edit=q<HTMLFormElement>('[data-edit-notebook]'), sweepForm=q<HTMLFormElement>('[data-sweep-form]');
  const status=q('[data-note-status]'), picker=q<HTMLSelectElement>('[data-notebooks]');
  const button=(name:string)=>q<HTMLButtonElement>('[data-'+name+']');
  const notice=(message:string)=>{status.textContent=message;};
  const guard=(work:()=>void)=>{try{work();}catch(error){notice((error as Error).message);}};
  function persist(message:string){
    try{localStorage.setItem(storageKey,JSON.stringify(notebooks));notice(message);}
    catch{notice(message+' Local storage is unavailable. Export JSON to keep this session.');}
  }
  function commit(next:Notebook,message:string){
    undo.push(current);if(undo.length>25)undo.shift();redo.length=0;
    patch(next,message);
  }
  function patch(next:Notebook,message:string){
    revision++;
    notebooks=notebooks.map(book=>book.id===current.id?next:book);current=next;
    persist(message);render();
  }
  function add(book:Notebook,message:string){
    if(notebooks.length>=notebookLimit)throw new Error('This workspace holds at most '+notebookLimit+' notebooks.');
    notebooks=[book,...notebooks];current=book;
    undo.length=redo.length=0;revision++;persist(message);render();
  }
  function render(){
    picker.innerHTML=notebooks.map(book=>`<option value="${book.id}">${esc(book.name)}</option>`).join('');
    picker.value=current.id;button('undo-note').disabled=!undo.length;button('redo-note').disabled=!redo.length;
    for(const key of ['name',...fields] as const)(edit.elements.namedItem(key) as HTMLInputElement).value=current[key];
    for(const [key,value] of Object.entries(current.sweep??defaultSweep))
      (sweepForm.elements.namedItem(key) as HTMLInputElement).value=String(value);
    let formula='';
    try{formula=equationMarkup(current.equation);}catch{formula='<p>Invalid LaTeX equation</p>';}
    q('[data-notebook-preview]').innerHTML=fields.filter(key=>key!=='equation'&&current[key]).map(key=>
      `<section><h3>${sections[key]}</h3>${markdown(current[key])}</section>`).join('')+formula;
    renderConfigurations();renderSweep();
  }
  function renderConfigurations(){
    const target=q('[data-configurations]');
    target.innerHTML=current.configurations.length?`<div class="lab-field-grid">${current.configurations.map((entry,i)=>{
      const p=new URLSearchParams(entry.route);
      return `<section><h3>${esc(p.get('tool')??p.get('lab')!)}</h3>
        <p>Build ${esc(entry.software)} · <time datetime="${esc(entry.recordedAt)}">${esc(entry.recordedAt)}</time></p>
        <p><code data-config-id="${i}">Computing configuration ID…</code></p>
        <p><a href="#${esc(entry.route)}">Open configuration</a> <button data-remove-config="${i}">Remove</button></p>
        <details><summary>Configuration parameters</summary><pre>${esc(JSON.stringify(Object.fromEntries(p),null,2))}</pre></details></section>`;
    }).join('')}</div>`:'<p>No configurations captured.</p>';
    current.configurations.forEach((entry,i)=>{
      const code=q(`[data-config-id="${i}"]`);
      void configurationId(entry).then(id=>{code.textContent=id;},()=>{code.textContent='Identifier unavailable in this browser.';});
      q<HTMLButtonElement>(`[data-remove-config="${i}"]`).onclick=()=>commit({...current,updatedAt:new Date().toISOString(),
        configurations:current.configurations.filter((_,j)=>i!==j)},'Configuration removed.');
    });
  }
  function renderSweep(){
    const target=q('[data-sweep-results]');
    if(!current.sweep){target.replaceChildren();return;}
    const setup=current.sweep, {x,series}=runSweep(setup);
    target.innerHTML=`<h3>Saved numerical sweep</h3>
      ${plot(series.map(({parameter,values},i)=>({label:'y = '+parameter,x,y:values,color:colors[i]})),setup.xLabel,setup.yLabel,'Expression sweep')}
      <p>${esc(setup.expression)} · ${x.length} evenly spaced points per curve · ${sweepVersion}</p>
      <div class="lab-actions"><button data-sweep-csv>Export sweep CSV</button><button data-sweep-svg>Export plot SVG</button>
      <button data-sweep-png>Export plot PNG</button></div>`;
    const svg=target.querySelector('svg')!;
    button('sweep-csv').onclick=()=>csv('qal-sweep.csv',sweepVersion,JSON.stringify(setup),
      [[setup.xLabel,...series.map(entry=>setup.yLabel+' (y = '+entry.parameter+')')].map(label=>/^[=+@-]/.test(label)?"'"+label:label),
        ...x.map((position,i)=>[position,...series.map(entry=>entry.values[i])])]);
    button('sweep-svg').onclick=()=>download('qal-sweep.svg',
      new XMLSerializer().serializeToString(publicationPlot(svg,setup.parameters)),'image/svg+xml');
    button('sweep-png').onclick=()=>void plotPng(publicationPlot(svg,setup.parameters),'qal-sweep.png')
      .catch(()=>notice('PNG export failed. Try SVG export.'));
  }
  async function output(){
    const book=current;
    return {schema,notebook:book,provenance:{sweepVersion,configurationSha256:await Promise.all(book.configurations.map(configurationId))},
      result:book.sweep?runSweep(book.sweep):null};
  }
  async function report(){
    const data=await output(), book=data.notebook;
    const graph=data.result&&book.sweep?plot(data.result.series.map(({parameter,values},i)=>({label:'y = '+parameter,x:data.result!.x,
      y:values,color:colors[i]})),book.sweep.xLabel,book.sweep.yLabel,'Expression sweep'):'';
    return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(book.name)}</title>
      <style>body{font:16px/1.5 system-ui;color:#202a33;max-width:850px;margin:3rem auto;padding:1rem}svg{width:100%;print-color-adjust:exact}pre,code{white-space:pre-wrap;overflow-wrap:anywhere}.plot-legend span{margin-right:1rem}.plot-legend i{display:inline-block;width:.7rem;height:.7rem;margin-right:.4rem}@media print{body{margin:0}figure{break-inside:avoid}}</style>
      <main><h1>${esc(book.name)}</h1><p>Quantum Atom Lab notebook · ${book.id} · ${esc(book.updatedAt)}</p>
      ${fields.filter(key=>key!=='equation'&&book[key]).map(key=>`<h2>${sections[key]}</h2>${markdown(book[key])}`).join('')}
      ${equationMarkup(book.equation)}
      <h2>Simulation configurations</h2><pre>${esc(JSON.stringify(book.configurations.map((config,i)=>
        ({...config,sha256:data.provenance.configurationSha256[i]})),null,2))}</pre>
      ${graph?`<h2>Numerical results</h2><figure>${graph}<figcaption>Expression sweep with ${book.sweep!.points} points per curve.
      Model ${sweepVersion}.</figcaption></figure><pre>${esc(JSON.stringify(book.sweep,null,2))}</pre>`:''}</main></html>`;
  }
  picker.onchange=()=>{current=notebooks.find(book=>book.id===picker.value)!;undo.length=redo.length=0;revision++;render();};
  button('new').onclick=()=>guard(()=>add(newNotebook(),'Notebook created.'));
  button('duplicate').onclick=()=>guard(()=>add({...current,id:crypto.randomUUID(),updatedAt:new Date().toISOString(),
    name:(current.name.slice(0,73)+' (copy)')},'Notebook duplicated.'));
  button('undo-note').onclick=()=>{const value=undo.pop();if(value){redo.push(current);patch(value,'Undid notebook edit.');}};
  button('redo-note').onclick=()=>{const value=redo.pop();if(value){undo.push(current);patch(value,'Redid notebook edit.');}};
  edit.onsubmit=event=>{event.preventDefault();guard(()=>{
    const form=new FormData(edit), values=Object.fromEntries(['name',...fields].map(key=>[key,String(form.get(key)).trim()]));
    equationMarkup(values.equation);
    commit(validateNotebook({...current,...values,updatedAt:new Date().toISOString()}),'Notebook cells saved.');
  });};
  sweepForm.onsubmit=event=>{event.preventDefault();guard(()=>{
    const form=new FormData(sweepForm), value=(key:string)=>String(form.get(key)).trim();
    const parameters=value('parameters').split(',').map(item=>item.trim()?Number(item):NaN);
    const sweep={expression:value('expression'),lower:Number(value('lower')),upper:Number(value('upper')),points:Number(value('points')),
      parameters,xLabel:value('xLabel'),yLabel:value('yLabel')};
    const notebook=validateNotebook({...current,sweep,updatedAt:new Date().toISOString()});
    commit(notebook,'Parameter sweep calculated and saved.');
  });};
  button('capture').onclick=()=>void (async()=>{
    if(!previous)return;
    const generation=revision, route=canonicalRoute(previous), software=await softwareVersion();
    if(disposed||revision!==generation)return;
    if(current.configurations.some(config=>config.route===route&&config.software===software)){notice('This configuration is already included.');return;}
    const now=new Date().toISOString();
    commit(validateNotebook({...current,updatedAt:now,configurations:[...current.configurations,{route,software,recordedAt:now}]}),'Configuration captured.');
  })().catch(error=>notice(error.message));
  const incoming=q<HTMLInputElement>('[data-notebook-import]');
  incoming.onchange=()=>void (async()=>{
    const file=incoming.files?.[0];incoming.value='';
    if(!file)return;
    if(!file.size||file.size>fileLimit)throw new Error('Notebook JSON must be at most 256 KiB.');
    const generation=revision, wrapper=JSON.parse(await file.text());
    if(disposed||revision!==generation)return;
    if(wrapper?.schema!==schema)throw new Error('Unsupported notebook format.');
    const imported=validateNotebook(wrapper.notebook);
    equationMarkup(imported.equation);
    add({...imported,id:notebooks.some(book=>book.id===imported.id)?crypto.randomUUID():imported.id},'Notebook imported.');
  })().catch(error=>notice(error.message));
  button('json').onclick=()=>void output().then(data=>download('qal-notebook.json',JSON.stringify(data,null,2),'application/json'))
    .catch(error=>notice(error.message));
  button('html').onclick=()=>void report().then(html=>download('qal-report.html',html,'text/html;charset=utf-8')).catch(error=>notice(error.message));
  button('print').onclick=()=>{
    const tab=window.open('','_blank');
    if(!tab){notice('Allow the report preview to open, or use Export report HTML.');return;}
    tab.opener=null;
    void report().then(html=>{tab.document.open();tab.document.write(html);tab.document.close();tab.focus();tab.print();})
      .catch(error=>{tab.close();notice(error.message);});
  };
  render();
  return()=>{disposed=true;};
}
