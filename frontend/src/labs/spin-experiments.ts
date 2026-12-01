import { esc } from '../components/dom';
import { csv, download } from '../services/export';
import { axis, dot, jointSpin, sampleOutcomes, sequentialSpin, twoQubits,
  type SpinState, type Vector } from '../science/experiments/spin';
import { assumptions, LabSession, numberField } from './session';
import './quantum-experiments.css';

const angles = (name: string, title: string, theta: number, phi = 0) => `<fieldset><legend>${title}</legend>
  ${numberField(name+'-theta', title+' polar angle θ / degrees',theta,0,180,'any')}
  ${numberField(name+'-phi', title+' azimuth φ / degrees',phi,-360,360,'any')}</fieldset>`;
const toAxis = (params: URLSearchParams, name: string) =>
  axis(Number(params.get(name+'-theta')), Number(params.get(name+'-phi')));
const sampling = numberField('shots','Trials per setting',2000,1,10000) +
  numberField('seed','Sampling seed',42,0,4294967295);
const outcomeName = (outcome: number) => outcome > 0 ? '+' : '−';

function renderBloch(title: string, vector: Vector) {
  const length = Math.hypot(...vector);
  const project = ([x, y, z]: Vector) => [110 + 76 * (x - y) / Math.SQRT2, 101 + 76 * (x + y - 2 * z) / Math.sqrt(6)];
  const [px, py] = project(vector);
  const axes: Vector[] = [[1,0,0],[0,1,0],[0,0,1]];
  return `<figure><svg class="quantum-diagram" viewBox="0 0 220 202" role="img" aria-label="${esc(title)} Bloch sphere, vector length ${length.toFixed(4)}">
    <circle cx="110" cy="101" r="76" fill="none" stroke="#8296a8"/>
    <ellipse cx="110" cy="101" rx="76" ry="44" fill="none" stroke="#46596b" stroke-dasharray="4 4"/>
    ${axes.map((v,i) => {
      const [x,y] = project(v), [nx,ny] = project(v.map(c => -c) as Vector);
      return `<line x1="${nx}" y1="${ny}" x2="${x}" y2="${y}" stroke="#8296a8"/><text x="${x}" y="${y - 6}" text-anchor="middle" fill="#d7e3ed">${'xyz'[i]}</text>`;
    }).join('')}
    <line x1="110" y1="101" x2="${px}" y2="${py}" stroke="#8edcf0" stroke-width="3"/>
    <circle cx="${px}" cy="${py}" r="4" fill="#8edcf0"/></svg>
    <figcaption>${esc(title)} · r = (${vector.map(v => v.toFixed(3)).join(', ')}) · purity ${((1 + length ** 2) / 2).toFixed(4)}</figcaption></figure>`;
}

function matrix(title: string, headers: string[], values: number[][]) {
  return `<div class="lab-table-scroll"><table><caption>${esc(title)}</caption>
    <thead><tr><td></td>${headers.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${values.map((row,i) => `<tr><th scope="row">${esc(headers[i])}</th>${row.map(value => `<td>${value.toFixed(4)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
}

export function mountEntanglement(host: HTMLElement) {
  const session = new LabSession(host,'entanglement','Bell States and CHSH',
    'Choose independently oriented spin analyzers and compare exact quantum predictions, simulated trials, and a local classical model.',`
    <label>Two-qubit state<select name="state"><option value="psi-minus">Singlet Ψ−</option><option value="psi-plus">Triplet Ψ+</option>
      <option value="phi-plus">Bell Φ+</option><option value="phi-minus">Bell Φ−</option><option value="product">Separable |00⟩</option></select></label>
    ${numberField('noise','Depolarizing fraction',0,0,1,.01)}
    ${angles('a','Alice A',0)}${angles('a2','Alice A′',90)}
    ${angles('b','Bob B',45)}${angles('b2','Bob B′',45,180)}
    ${sampling}`);
  function calculate() {
    if (!session.form.reportValidity()) return;
    const params = session.params(), shots = Number(params.get('shots')), seed = Number(params.get('seed'));
    void session.run(async () => {
      const state = twoQubits(params.get('state') as SpinState, Number(params.get('noise')));
      const pairs = [['a','b'],['a','b2'],['a2','b'],['a2','b2']];
      const settings = pairs.map(([a,b], i) => {
        const left = toAxis(params,a), right = toAxis(params,b);
        const result = jointSpin(state,left,right);
        const counts = sampleOutcomes(result.outcomes.map(o => o.p),shots,(seed + i) >>> 0);
        const observed = result.outcomes.reduce((sum,outcome,j) => sum + outcome.left*outcome.right*counts[j],0) / shots;
        // Uniform shared hidden direction; Bob uses the opposite sign as in a classical singlet analogue.
        const classical = 2 * Math.acos(Math.min(1,Math.max(-1,dot(left,right)))) / Math.PI - 1;
        return {result, counts, observed, classical};
      });
      return {state,settings};
    }, ({state,settings}) => {
      const labels = ['A/B','A/B′','A′/B','A′/B′'];
      const signs = [1,1,1,-1];
      const chsh = (values: number[]) => values.reduce((sum,value,i) => sum + value*signs[i],0);
      const exactS = chsh(settings.map(s => s.result.correlation));
      const observedS = chsh(settings.map(s => s.observed));
      const classicalS = chsh(settings.map(s => s.classical));
      const standardError = Math.sqrt(settings.reduce((sum,s) => sum + Math.max(0,1-s.result.correlation**2)/shots,0));
      session.result.innerHTML = `<div class="result-heading"><span class="method-badge">Analytical two-qubit density matrix</span>
        <h2>CHSH correlations</h2><p>S = E(A,B) + E(A,B′) + E(A′,B) − E(A′,B′). The Bell-local bound is |S| ≤ 2.</p></div>
        <dl class="result-metrics"><div><dt>Quantum S</dt><dd data-exact-s>${exactS.toFixed(5)}</dd></div>
          <div><dt>Sampled S</dt><dd>${observedS.toFixed(5)}</dd></div>
          <div><dt>Sampling standard deviation</dt><dd>${standardError.toFixed(5)}</dd></div>
          <div><dt>Local hidden-direction S</dt><dd>${classicalS.toFixed(5)}</dd></div></dl>
        <div class="lab-table-scroll"><table><caption>Correlations and local probabilities</caption><thead><tr><th scope="col">Settings</th>
          <th scope="col">Quantum E</th><th scope="col">Sampled E</th><th scope="col">Local model E</th><th scope="col">P(Alice +)</th><th scope="col">P(Bob +)</th></tr></thead>
          <tbody>${settings.map(({result,observed,classical},i) => `<tr><th scope="row">${labels[i]}</th><td>${result.correlation.toFixed(4)}</td>
          <td>${observed.toFixed(4)}</td><td>${classical.toFixed(4)}</td><td>${result.marginalA.toFixed(4)}</td><td>${result.marginalB.toFixed(4)}</td></tr>`).join('')}</tbody></table></div>
        <details open><summary>Joint measurement probabilities and counts</summary><div class="lab-table-scroll"><table><caption>Four joint outcomes per setting</caption>
          <thead><tr><th scope="col">Settings</th><th scope="col">Outcome</th><th scope="col">Born probability</th><th scope="col">Count</th></tr></thead>
          <tbody>${settings.flatMap(({result,counts},i) => result.outcomes.map((o,j) => `<tr><td>${labels[i]}</td><th scope="row">${outcomeName(o.left)}${outcomeName(o.right)}</th><td>${o.p.toFixed(6)}</td><td>${counts[j]}</td></tr>`)).join('')}</tbody></table></div></details>
        <div class="quantum-bloch-grid">${renderBloch('Alice reduced state',state.localA)}${renderBloch('Bob reduced state',state.localB)}</div>
        ${matrix('Density matrix ρ, computational basis (all entries real)',['00','01','10','11'],state.density)}
        ${matrix('Pauli correlation tensor Tᵢⱼ',['X','Y','Z'],state.correlation)}
        <div class="lab-actions"><button data-export-bell>Export settings and results JSON</button></div>
        ${assumptions('Ideal local projective measurements use Tr[ρ(Πₐ⊗Πᵦ)]. Depolarization mixes the prepared state with I/4. The classical comparison uses opposite signs of projections onto a uniformly distributed shared direction. Alice’s marginal is independent of Bob’s settings, and vice versa. Comparing their joint outcomes requires classical communication.')}`;
      session.result.querySelector<HTMLButtonElement>('[data-export-bell]')!.onclick = () =>
        download('bell-chsh.json', JSON.stringify({schema:'qal-bell-chsh-v1',params:Object.fromEntries(params),
          state,settings,exactS,observedS,classicalS,standardError},null,2), 'application/json');
    });
  }
  session.form.onsubmit = event => {event.preventDefault();calculate();};
  calculate();
  return session.dispose;
}

function analyzerDiagram(initial: Vector, analyzers: Vector[]) {
  const height = 200, width = 115 * (analyzers.length + 1);
  let vertices = [{y:height/2,p:1}];
  const groups = analyzers.map((_,i) => {
    const x = 45 + i * 115, spread = 44 / 2 ** i;
    const next = sequentialSpin(initial,analyzers.slice(0,i+1));
    const targets = next.map((path,j) => ({y:vertices[Math.floor(j/2)].y + (j % 2 ? spread : -spread),p:path.p}));
    const paths = targets.map((target,j) => target.p > 1e-10 ?
      `<path d="M${x} ${vertices[Math.floor(j/2)].y} L${x + 115} ${target.y}" stroke="${j%2 ? '#efad79' : '#8edcf0'}" stroke-width="${1 + 5*target.p}" fill="none"/>` : '').join('');
    vertices = targets;
    return `<line x1="${x}" x2="${x}" y1="32" y2="177" stroke="#677f95" stroke-dasharray="4 4"/>
      <text x="${x+3}" y="24" fill="#d7e3ed">Analyzer ${i+1}</text>${paths}`;
  });
  return `<svg class="quantum-diagram" viewBox="0 0 ${width} ${height}" role="img" aria-label="Schematic spin branches through sequential analyzers">
    <line x1="10" x2="45" y1="100" y2="100" stroke="#d7e3ed" stroke-width="4"/>${groups.join('')}</svg>`;
}

export function mountSternGerlach(host: HTMLElement) {
  const session = new LabSession(host,'stern-gerlach','Stern–Gerlach Spin Analysis',
    'Send spin-½ particles through a sequence of ideal analyzers with independently oriented magnetic-field gradients.',`
    ${angles('initial','Prepared spin',0)}
    <label>Number of analyzers<select name="stages"><option value="1">One</option><option value="2">Two</option><option value="3" selected>Three</option></select></label>
    ${angles('first','Analyzer 1',0)}${angles('second','Analyzer 2',90)}${angles('third','Analyzer 3',0)}
    ${sampling}`);
  const refreshFields = () => {
    const count = Number(session.params().get('stages'));
    const groups = [...session.form.querySelectorAll('fieldset')];
    groups.slice(1).forEach((group,i) => {group.hidden = group.disabled = i >= count;});
  };
  function calculate() {
    if (!session.form.reportValidity()) return;
    const params = session.params(), shots = Number(params.get('shots'));
    void session.run(async () => {
      const prepared = toAxis(params,'initial');
      const analyzers = ['first','second','third'].slice(0,Number(params.get('stages'))).map(name => toAxis(params,name));
      const paths = sequentialSpin(prepared,analyzers);
      return {prepared,analyzers,paths,counts:sampleOutcomes(paths.map(p => p.p),shots,Number(params.get('seed')))};
    }, ({prepared,analyzers,paths,counts}) => {
      session.result.innerHTML = `<div class="result-heading"><span class="method-badge">Ideal spin projectors / schematic paths</span>
        <h2>Sequential spin measurements</h2><p>Each inhomogeneous field correlates spin with motion. The magnet orientations set the measured axes.</p></div>
        ${analyzerDiagram(prepared,analyzers)}
        <p class="lab-explanation">Cyan marks +ℏ/2 and amber marks −ℏ/2 at each split. Branch thickness reflects probability. The dashed lines mark gradient regions. The drawing uses screen-space separation.</p>
        <div class="quantum-bloch-grid">${renderBloch('Prepared spin',prepared)}${renderBloch('Final analyzer axis (+ output)',analyzers.at(-1)!)}</div>
        <div class="lab-table-scroll"><table><caption>Exact branch probabilities and seeded counts</caption>
          <thead><tr><th scope="col">Outcomes</th><th scope="col">Born probability</th><th scope="col">Count</th></tr></thead>
          <tbody>${paths.map(({outcomes,p},i) => `<tr><th scope="row">${outcomes.map(outcomeName).join(' / ')}</th><td>${p.toFixed(6)}</td><td>${counts[i]}</td></tr>`).join('')}</tbody></table></div>
        <div class="lab-actions"><button data-export-spin>Export branch probabilities CSV</button></div>
        ${assumptions('An ideal resolved gradient acts as a projective measurement with p± = (1 ± r·n)/2. In a selected branch the outgoing spin has Bloch vector ±n, which determines the next analyzer’s probabilities. Orthogonal analyzers produce equal conditional probabilities. This model omits field magnitude, deflection distances and coherent beam recombination.')}`;
      session.result.querySelector<HTMLButtonElement>('[data-export-spin]')!.onclick = () =>
        csv('stern-gerlach.csv','Ideal spin-½ projective sequence',params.toString(),
          [['outcomes','probability','count'],...paths.map((path,i) => [path.outcomes.map(outcomeName).join(' / '),path.p,counts[i]])]);
    });
  }
  session.form.addEventListener('change',refreshFields);
  refreshFields();
  session.form.onsubmit = event => {event.preventDefault();calculate();};
  calculate();
  return session.dispose;
}
