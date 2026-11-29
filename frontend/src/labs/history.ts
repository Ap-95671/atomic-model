import {$,esc} from '../components/dom';
import {readRoute,writeRoute} from '../app/route';
import { mountRingWave, mountRutherford } from './history-experiments';
import './history-experiments.css';

const models=[
 {id:'dalton',name:'Dalton',year:'1803–1808',title:'Atoms as chemical building blocks',assumption:'Matter is composed of atoms; compounds combine atoms in characteristic whole-number ratios.',significance:'Made atomic weights and quantitative chemical composition central to a testable theory.',limit:'The indivisible-atom picture has no electrons, nucleus, isotopes, or mechanism for spectra. Atoms of an element need not have identical mass.',source:'https://pubs.rsc.org/en/content/articlehtml/2022/dt/d1dt04135e',credit:'Royal Society of Chemistry · Dalton’s development and publication chronology'},
 {id:'thomson',name:'Thomson',year:'1904',title:'Electrons inside positive charge',assumption:'Negative electrons sit within an extended region of positive charge. The familiar sketch is a simplified representation.',significance:'Introduced internal electrical structure after the electron’s discovery.',limit:'An extended positive charge cannot account for the observed large-angle alpha scattering. There is no compact nucleus.',source:'https://doi.org/10.1080/14786440409463107',credit:'J. J. Thomson · On the Structure of the Atom (1904)'},
 {id:'rutherford',name:'Rutherford',year:'1911',title:'A compact atomic nucleus',assumption:'Most positive charge and mass are concentrated in a tiny nucleus; the rest of the atomic volume is largely empty.',significance:'Large-angle alpha scattering from thin metal foils supported a concentrated central charge.',limit:'A classical electron orbit radiates and loses energy. This picture alone does not explain stable atoms or discrete spectra.',source:'https://doi.org/10.1080/14786440508637080',credit:'E. Rutherford · The scattering of α and β particles by matter (1911)'},
 {id:'bohr',name:'Bohr',year:'1913',title:'Discrete stationary states',assumption:'Electrons occupy selected stationary orbits; radiation accompanies transitions with photon energy equal to the energy difference.',significance:'Explained the leading hydrogenic energy-level pattern using quantization.',limit:'Fixed paths are not modern quantum orbitals. The model does not accurately describe general many-electron atoms, line strengths, or fine structure.',source:'https://nbi.ku.dk/english/www/institute/history/the_copenhagen_interpretation',credit:'Niels Bohr Institute · From the 1913 model to quantum mechanics'},
 {id:'sommerfeld',name:'Sommerfeld',year:'1916',title:'Elliptical quantized orbits and fine structure',assumption:'Quantized radial and angular actions allow elliptical orbits. A relativistic correction shifts the energy levels.',significance:'Accounted for important splittings in hydrogenic spectra within the old quantum theory.',limit:'The fixed paths and action rules do not explain general line strengths or spin. Wave mechanics and later relativistic quantum mechanics replaced the orbit picture.',source:'https://doi.org/10.1002/andp.19163561702',credit:'A. Sommerfeld · Zur Quantentheorie der Spektrallinien (1916)'},
 {id:'debroglie',name:'de Broglie',year:'1924',title:'Matter waves and phase closure',assumption:'Matter carries wavelength λ = h/p. In the ring analogy, allowed waves have the same phase after a complete turn.',significance:'Electron diffraction later demonstrated wave behavior and supported the wavelength relation.',limit:'A wave on a ring is a simplified quantization argument. It supplies neither a three-dimensional Coulomb wavefunction nor a theory of measurement. Schrödinger’s equation provides a spatial dynamics model.',source:'https://www.nobelprize.org/uploads/2016/04/broglie-lecture.pdf',credit:'L. de Broglie · The wave nature of the electron (1929)'},
 {id:'quantum',name:'Quantum mechanics',year:'1925–1926',title:'States, amplitudes, and probability',assumption:'A quantum state predicts measurement probabilities; stationary Schrödinger solutions describe spatial orbitals without assigned electron paths.',significance:'Connects atomic structure, interference, and bonding in a quantitative framework.',limit:'The analytic Coulomb solution applies to one electron in a nonrelativistic point-nucleus model. Many-electron systems need additional approximations; relativity and QED add corrections.',source:'https://journals.aps.org/pr/abstract/10.1103/PhysRev.28.1049',credit:'E. Schrödinger · An Undulatory Theory of the Mechanics of Atoms and Molecules (1926)'},
 {id:'modern',name:'Modern atomic theory',year:'1928–present',title:'Spin, relativity, and correlated electrons',assumption:'Atomic states incorporate spin and electron interactions. Relativistic and radiative corrections are included when the observable warrants them.',significance:'Resolved spectra, fine structure and isotope shifts constrain modern calculations. Magnetic and electric fields reveal additional structure.',limit:'Choice of Hamiltonian and numerical method depends on the observable. Present-day calculations still require basis, correlation and convergence checks.',source:'https://physics.nist.gov/asd',credit:'NIST · Atomic Spectra Database'},
];
function diagram(id:string){
 const nucleus='<circle cx="140" cy="80" r="6" fill="currentColor"/>';
 const orbit=`${nucleus}<ellipse cx="140" cy="80" rx="70" ry="45" fill="none" stroke="currentColor"/><circle cx="210" cy="80" r="4" fill="currentColor"/>`;
 let body: string;
 switch (id) {
  case 'dalton': body='<circle cx="140" cy="80" r="49" fill="currentColor" opacity=".2"/>'; break;
  case 'thomson': body='<circle cx="140" cy="80" r="55" fill="currentColor" opacity=".15"/><text x="110" y="65">−</text><text x="153" y="102">−</text><text x="156" y="56">−</text><text x="115" y="108">+</text><text x="137" y="80">+</text>'; break;
  case 'bohr': body=`${orbit}<ellipse cx="140" cy="80" rx="47" ry="30" fill="none" stroke="currentColor" stroke-dasharray="4 4"/>`; break;
  case 'sommerfeld': body=`${nucleus}<ellipse cx="180" cy="80" rx="68" ry="55" fill="none" stroke="currentColor"/><ellipse cx="140" cy="80" rx="53" ry="53" fill="none" stroke="currentColor" stroke-dasharray="4 4"/>`; break;
  case 'debroglie': {
   const path = Array.from({length:121},(_,i)=>{
    const angle=i*Math.PI/60,radius=50+7*Math.cos(3*angle);
    return `${i?'L':'M'}${140+radius*Math.cos(angle)},${80-radius*Math.sin(angle)}`;
   }).join(' ');
   body=`${nucleus}<path d="${path}" fill="none" stroke="currentColor"/>`; break;
  }
  case 'quantum': body=Array.from({length:12},(_,i)=>`<circle cx="140" cy="80" r="${8+i*4}" fill="none" stroke="currentColor" stroke-width="3" opacity="${.6-i*.045}"/>`).join('')+nucleus; break;
  case 'modern': body=`${nucleus}<ellipse cx="108" cy="80" rx="34" ry="21" fill="currentColor" opacity=".25"/><ellipse cx="172" cy="80" rx="34" ry="21" fill="currentColor" opacity=".25"/><circle cx="140" cy="80" r="54" fill="none" stroke="currentColor" opacity=".4"/>`; break;
  default: body=orbit;
 }
 return `<svg class="history-diagram" viewBox="0 0 280 160" role="img" aria-label="Schematic ${esc(id)} model, not to scale">${body}</svg>`;
}
export function mountHistory(host:HTMLElement){
 const route=readRoute();let first=models.find(m=>m.id===route.get('model'))??models.find(m=>m.id==='bohr')!,second=models.find(m=>m.id===route.get('compare'))??models.find(m=>m.id==='quantum')!;
 host.innerHTML=`<div class="lab-heading"><h1>Journey Through the Atom</h1><p>Compare the experimental evidence, assumptions and limits of eight atomic models.</p></div><nav class="history-timeline" aria-label="Milestones in atomic theory">${models.map(m=>`<button data-model="${m.id}"><span>${m.year}</span><strong>${m.name}</strong></button>`).join('')}</nav><div class="history-compare-controls"><label>Compare with<select id="history-second">${models.map(m=>`<option value="${m.id}">${m.name}</option>`).join('')}</select></label><p>Model sketches are qualitative illustrations.</p></div><div id="history-comparison" class="history-comparison"></div><section id="history-experiment" hidden></section><div class="callout">The Atomic Explorer evaluates hydrogenic wavefunctions. Its many-electron Z_eff shapes are illustrative. Molecular calculations use separate models and solvers.</div><a class="primary-link" href="#lab=atomic">Explore the quantum model ↗</a>`;
 const experiment=$('history-experiment');
 const draw=()=>{
  host.querySelectorAll<HTMLButtonElement>('[data-model]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.model===first.id)));
  $<HTMLSelectElement>('history-second').value=second.id;
  $('history-comparison').innerHTML=[first,second].map(m=>`<article class="history-card"><span class="eyebrow">${m.year} / ${['quantum','modern'].includes(m.id)?'QUANTUM FRAMEWORK':'HISTORICAL MODEL'}</span><h2>${m.name}</h2>${diagram(m.id)}<h3>${m.title}</h3><dl><dt>Assumptions</dt><dd>${m.assumption}</dd><dt>Evidence and results</dt><dd>${m.significance}</dd><dt>Limitations</dt><dd>${m.limit}</dd></dl><a href="${m.source}" target="_blank" rel="noreferrer">${m.credit} ↗</a></article>`).join('');
  if(experiment.dataset.model!==first.id){
   experiment.dataset.model=first.id;experiment.hidden=!['rutherford','debroglie'].includes(first.id);
   experiment.oninput=null;experiment.replaceChildren();
   if(first.id==='rutherford')mountRutherford(experiment);
   if(first.id==='debroglie')mountRingWave(experiment);
  }
  const p=readRoute();p.set('model',first.id);p.set('compare',second.id);writeRoute(p);
 };
 host.querySelectorAll<HTMLButtonElement>('[data-model]').forEach(b=>b.onclick=()=>{first=models.find(m=>m.id===b.dataset.model)!;draw();});
 $('history-second').onchange=()=>{second=models.find(m=>m.id===$<HTMLSelectElement>('history-second').value)!;draw();};draw();
 return()=>{experiment.oninput=null;};
}
