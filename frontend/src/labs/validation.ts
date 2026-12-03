import { esc } from '../components/dom';
import { csv, download } from '../services/export';
import { runBenchmarks } from '../science/benchmarks';
import { lazyMount } from '../app/navigation';
import './quantum-experiments.css';

const mountGpuDensity=lazyMount(async()=>(await import('./gpu-density')).mountGpuDensity);
export function mountValidation(host: HTMLElement) {
  host.innerHTML = `<div class="lab-heading"><div><h1 tabindex="-1">Scientific Validation</h1>
    <p>Run fixed cases against analytical values and numerical error bounds on this device.</p></div></div>
    <section class="lab-results">
      <div class="lab-actions"><button class="primary" data-run-benchmarks>Run benchmarks</button>
        <button data-validation-csv>Export validation CSV</button><button data-validation-json>Export validation JSON</button></div>
      <p data-validation-summary role="status" aria-live="polite"></p><div data-validation-table></div>
      <details class="assumptions" open><summary>Reference sources and provenance</summary><p>
        This suite checks the stated models against analytical references. It downloads no benchmark datasets. Published reference databases provide separate comparisons for real systems.</p>
        <ul class="validation-references">
          <li><a href="https://physics.nist.gov/cuu/Constants/" target="_blank" rel="noreferrer">NIST CODATA physical constants</a></li>
          <li><a href="https://www.nist.gov/pml/atomic-spectra-database" target="_blank" rel="noreferrer">NIST Atomic Spectra Database</a></li>
          <li><a href="https://cccbdb.nist.gov/" target="_blank" rel="noreferrer">NIST Computational Chemistry Comparison and Benchmark Database</a></li>
          <li><a href="https://docs.qcarchive.molssi.org/" target="_blank" rel="noreferrer">MolSSI QCArchive</a></li>
          <li><a href="https://nucleus.iaea.org/Pages/livechart-of-nuclides-av.aspx" target="_blank" rel="noreferrer">IAEA LiveChart of Nuclides</a></li>
        </ul></details>
      <details data-gpu-panel class="assumptions"><summary>WebGPU density benchmark</summary><div data-gpu-target></div></details>
    </section>`;
  const summary = host.querySelector<HTMLElement>('[data-validation-summary]')!;
  const table = host.querySelector<HTMLElement>('[data-validation-table]')!;
  const format = (value: number | null) => value===null ? '—' : value.toExponential(6);
  let records: ReturnType<typeof runBenchmarks>;
  function run() {
    records = runBenchmarks();
    const passes = records.filter(record=>record.passed).length;
    summary.textContent = `${passes} of ${records.length} checks passed · ${records.length-passes} failed.`;
    table.innerHTML = `<div class="lab-table-scroll"><table><caption>Benchmark results and absolute tolerances</caption>
      <thead><tr><th scope="col">Case / units</th><th scope="col">Result</th><th scope="col">Reference</th>
      <th scope="col">Absolute error</th><th scope="col">Relative error</th><th scope="col">Tolerance</th><th scope="col">Status</th></tr></thead>
      <tbody>${records.map(item=>`<tr><th scope="row"><details><summary>${item.name} / ${item.units}</summary>
        <p>${item.method}. ${item.inputs}. ${item.basis}</p>${'message' in item ? `<p>${esc(item.message)}</p>` : ''}</details></th>
        <td>${format(item.actual)}</td><td>${format(item.expected)}</td><td>${format(item.error)}</td>
        <td>${format(item.relativeError)}</td><td>${format(item.tolerance)}</td><td>${item.passed?'Pass':'Failed'}</td></tr>`).join('')}</tbody></table></div>`;
  }
  host.querySelector<HTMLButtonElement>('[data-run-benchmarks]')!.onclick = run;
  host.querySelector<HTMLButtonElement>('[data-validation-csv]')!.onclick = () =>
    csv('scientific-validation.csv','Quantum Atom Lab analytical benchmarks','qal-validation-v1',
      [['case','units','method','inputs','tolerance_basis','actual','reference','absolute_error','relative_error','absolute_tolerance','passed'],
      ...records.map(item=>[item.name,item.units,item.method,item.inputs,item.basis,item.actual??'',item.expected,
        item.error??'',item.relativeError??'',item.tolerance,String(item.passed)])]);
  host.querySelector<HTMLButtonElement>('[data-validation-json]')!.onclick = () =>
    download('scientific-validation.json',JSON.stringify({schema:'qal-validation-v1',records},null,2),'application/json');
  const panel=host.querySelector<HTMLDetailsElement>('[data-gpu-panel]')!;
  let unmountGpu:(()=>void)|undefined;
  panel.ontoggle=()=>{
    if(panel.open&&!unmountGpu)unmountGpu=mountGpuDensity(host.querySelector<HTMLElement>('[data-gpu-target]')!);
    if(!panel.open){unmountGpu?.();unmountGpu=undefined;}
  };
  run();
  return()=>{panel.ontoggle=null;unmountGpu?.();};
}
