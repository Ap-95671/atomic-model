const repository = 'https://github.com/Ap-95671/atomic-model';
const development = `${repository}/blob/codex/quantum-lab-4`;
const links = {
 methods: `${development}/docs/SCIENTIFIC_METHODS.md`,
 data: `${development}/data/SOURCES.md`,
 docs: `${development}/README.md`,
 releases: `${development}/CHANGELOG.md`,
 roadmap: 'https://github.com/users/Ap-95671/projects/4',
 issues: `${repository}/issues/new/choose`,
 license: `${development}/docs/LICENSE_REVIEW.md`,
};

const laboratories = [
 ['atomic', 'Atomic Explorer', 'Map electron probability and wavefunction phase.', 'orbital', 'Hydrogen 3dxy phase cloud'],
 ['molecular', 'Molecular Lab', 'Inspect structures, bonding and molecular orbitals.', 'molecule', 'Water ball-and-stick model'],
 ['spectroscopy', 'Spectroscopy', 'Trace energy transitions and spectral lines.', 'spectrum', 'Hydrogen Balmer spectrum'],
 ['periodic', 'Periodic Table', 'Compare element properties and configurations.'],
 ['compare', 'Orbital Comparison', 'Compare two states on a common physical scale.'],
 ['dynamics', 'Quantum Dynamics', 'Evolve superpositions and 1D/2D wave packets. 3D propagation requires local Python.'],
 ['experiments', 'Quantum Experiments', 'Explore diffraction, tunneling, Bell correlations, oscillators and spin.'],
 ['computation', 'Computational Chemistry', 'Run HF, DFT and related methods with local Python and optional PySCF.'],
 ['experiments&tool=quantum&sub=circuits', 'Quantum Computing', 'Build small ideal circuits. Molecular VQE and noisy qubit models require local Python.'],
 ['materials', 'Quantum Materials', 'Calculate tight-binding bands, crystal geometry and chain phonons.'],
 ['nuclear', 'Atomic & Nuclear', 'Compare evaluated nuclides, ionization thresholds and hydrogen hyperfine splitting.'],
 ['learning', 'AI for Science', 'Train and benchmark small scientific models in the browser.'],
 ['research', 'Research Workspace', 'Save configurations, calculate parameter sweeps and export reports.'],
 ['validation', 'Scientific Validation', 'Run analytical benchmarks and inspect numerical error.'],
 ['history', 'Atomic Theory', 'Compare the evidence behind eight atomic models.'],
];

export const homeMarkup = `
<main id="home-workspace" class="home-workspace" aria-label="Quantum Atom Lab overview" hidden>
 <section class="home-hero">
  <div class="hero-copy">
   <h1>Explore the quantum world.</h1>
   <p>An interactive computational laboratory for atomic structure, quantum dynamics and molecular systems.</p>
   <div class="hero-actions">
    <a class="primary-link" id="launch-live-atom" href="#lab=atomic&experience=live">Launch Live Atom <span aria-hidden="true">↗</span></a>
    <a class="secondary" href="#lab=atomic">Open Static Orbitals <span aria-hidden="true">↗</span></a>
    <button class="secondary" id="explore-labs">Explore Laboratories <span aria-hidden="true">↓</span></button>
   </div>
   <nav class="home-links" aria-label="Documentation and source">
    <a href="${links.methods}">Scientific Documentation</a>
    <a href="${repository}">View on GitHub</a>
   </nav>
   <button class="text-button home-guide" data-home-guide>Scientific guide ↗</button>
  </div>
  <div class="hero-visual">
   <div class="hero-visual-header"><span><i class="status-dot"></i> Live Atom preview</span>
    <label>Element<select id="home-live-element"><option value="1">Hydrogen</option><option value="2">Helium</option><option value="6" selected>Carbon</option><option value="10">Neon</option><option value="11">Sodium</option><option value="26">Iron</option></select></label>
    <label>Preview mode<select id="home-live-mode"><option value="configuration">Complete atom</option><option value="sampling">Live samples</option><option value="bohr">Historical Bohr</option><option value="orbital">Individual orbital</option></select></label>
   </div>
   <div class="home-preview-actions">
    <button id="home-live-play" type="button">Play</button>
    <label><input id="home-live-rotate" type="checkbox"> Auto-rotate camera</label>
    <label for="demo-orbital">Hydrogen orbital demo</label><select id="demo-orbital">
     <option value="1,0,0">1s · ground state</option><option value="2,1,0">2p_z</option>
     <option value="3,2,-2">3d_xy</option><option value="4,3,3">4f_x(x²−3y²)</option>
    </select>
   </div>
   <div id="home-scene"></div>
   <div class="hero-visual-footer"><span id="home-preview-model">Occupancy-weighted Coulomb density</span><span>Drag to rotate</span></div>
  </div>
 </section>
 <section class="home-tools" id="laboratory-directory" aria-labelledby="tools-title">
  <div class="home-section-title"><h2 id="tools-title" tabindex="-1">Laboratories</h2><p>Choose an experiment or compare a model.</p></div>
  <div class="tool-cards">${laboratories.map(([route,name,description,asset,alt])=>`
   <a href="#lab=${route}" class="tool-card${asset?' tool-featured':''}">
    ${asset?`<img src="/science-previews/${asset}.webp" alt="${alt}" loading="lazy" width="640" height="256">`:''}
    <div><h3>${name}<span aria-hidden="true">↗</span></h3><p>${description}</p></div>
   </a>`).join('')}</div>
 </section>
 <section class="home-project" aria-labelledby="project-title">
  <h2 id="project-title">Project development</h2>
  <p>Development preview. The browser edition runs on your device. <a href="${links.docs}#run-locally">Run locally with Python</a> for 3D propagation and advanced chemistry.</p>
  <nav class="home-links" aria-label="Project development links">
   <a href="${links.releases}">Release notes</a>
   <a href="${links.roadmap}">Roadmap</a>
   <a href="${links.issues}">Report an issue</a>
  </nav>
 </section>
 <footer class="home-footer">
  <nav class="home-links" aria-label="Project resources">
   <a href="${repository}">GitHub</a>
   <a href="${links.issues}">Report an issue</a>
   <a href="${links.methods}">Scientific methods</a>
   <a href="${links.data}">Data sources</a>
   <a href="${links.docs}">Documentation</a>
   <a href="${links.roadmap}">Roadmap</a>
   <a href="${links.releases}">Release notes</a>
   <a href="${links.license}">Licensing</a>
  </nav>
 </footer>
</main>`;
