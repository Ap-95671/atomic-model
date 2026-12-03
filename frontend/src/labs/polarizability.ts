import { plot } from '../components/plot';
import { download } from '../services/export';
import { polarizabilityBenchmark, qm9Source, qm9Version } from '../science/learning/polarizability';
import { assumptions, LabSession } from './session';

export function mountPolarizability(host:HTMLElement){
  const data=polarizabilityBenchmark(), cases=data.heldOut.slice().sort((a,b)=>a.id-b.id);
  const session=new LabSession(host,'qm9-polarizability','Molecular Property Prediction',
    'Train a composition model for isotropic polarizability and compare it with held-out quantum-chemistry records.',
    `<label>Held-out reference molecule<select name="record" required>${cases.map(record=>
      `<option value="${record.id}">${record.formula} · QM9 ${record.id}</option>`).join('')}</select></label>`);
  function calculate(){
    const record=cases.find(item=>item.id===Number(session.params().get('record')))!;
    void session.run(async()=>record,r=>{
      const reference=data.heldOut.map(v=>v.reference), range=[Math.min(...reference),Math.max(...reference)];
      session.result.innerHTML=`<div class="result-heading"><span class="method-badge">Composition ridge regression / ${qm9Version}</span>
        <h2>Polarizability prediction for ${r.formula}</h2><p>QM9 ${r.id} is a held-out calculated reference.</p></div>
        <dl class="result-metrics">
        <div><dt>Predicted polarizability / a₀³</dt><dd>${r.prediction.toFixed(3)}</dd></div>
        <div><dt>B3LYP reference / a₀³</dt><dd>${r.reference.toFixed(3)}</dd></div>
        <div><dt>90% target calibration interval / a₀³</dt><dd>${r.lower.toFixed(3)}–${r.upper.toFixed(3)}</dd></div>
        <div><dt>Held-out MAE / a₀³</dt><dd>${data.mae.toFixed(3)}</dd></div>
        <div><dt>Training-mean baseline MAE / a₀³</dt><dd>${data.baselineMae.toFixed(3)}</dd></div>
        <div><dt>Observed held-out interval coverage</dt><dd>${(100*data.coverage).toFixed(1)}%</dd></div></dl>
        ${plot([{label:'Held-out compositions',x:reference,y:data.heldOut.map(v=>v.prediction),color:'#68cce7',pointsOnly:true},
          {label:'Parity',x:range,y:range,color:'#efad79',dashed:true}],
          'Calculated reference / a₀³','Predicted polarizability / a₀³','Holdout parity plot')}
        <p>${data.trainCount} training · ${data.calibrationCount} calibration · ${data.heldOut.length} held-out compositions.</p>
        <div class="lab-actions"><button data-qm9-json>Export evaluation JSON</button></div>
        <p><a href="${qm9Source}" target="_blank" rel="noreferrer">QM9 data release and CC0 terms</a> ·
        <a href="https://doi.org/10.1038/sdata.2014.22" target="_blank" rel="noreferrer">Scientific Data paper</a></p>
        ${assumptions('Inputs count C, H, N, O and F. Each included composition uses one deterministically selected QM9 record. The data exclude flagged structures and are divided by composition into training, calibration and held-out sets. Composition alone gives the same prediction to every isomer. The interval estimates error within this selected benchmark and does not establish accuracy for experimental samples, unseen chemistry or individual isomers.')}`;
      session.result.querySelector<HTMLButtonElement>('[data-qm9-json]')!.onclick=()=>download('qm9-polarizability-evaluation.json',
        JSON.stringify({source:qm9Source,license:'CC0-1.0',selected:r.id,...data},null,2),'application/json');
    });
  }
  session.form.onsubmit=e=>{e.preventDefault();calculate();};calculate();return session.dispose;
}
