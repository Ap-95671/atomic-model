const laboratories = [
 ['atomic', 'Atomic Explorer', 'Map electron probability and wavefunction phase.', 'orbital', 'Hydrogen 3dxy phase cloud'],
 ['molecular', 'Molecular Lab', 'Inspect structures, bonding and molecular orbitals.', 'molecule', 'Water ball-and-stick model'],
 ['spectroscopy', 'Spectroscopy', 'Trace energy transitions and spectral lines.', 'spectrum', 'Hydrogen Balmer spectrum'],
 ['periodic', 'Periodic Table', 'Compare element properties and configurations.'],
 ['compare', 'Orbital Comparison', 'Compare two states on a common physical scale.'],
 ['dynamics', 'Quantum Dynamics', 'Evolve states, wave packets and superpositions.'],
 ['experiments', 'Quantum Experiments', 'Explore measurement, tunneling and fields.'],
 ['computation', 'Computational Chemistry', 'Run electronic-structure calculations.'],
 ['materials', 'Quantum Materials', 'Inspect bands and crystal models.'],
 ['history', 'Atomic Theory', 'Compare the evidence behind eight atomic models.'],
];

export const homeMarkup = `
<main id="home-workspace" class="home-workspace" aria-label="Quantum Atom Lab overview" hidden>
 <section class="home-hero">
  <div class="hero-copy">
   <span class="eyebrow home-eyebrow">Interactive scientific workspace</span>
   <h1>Quantum<br> Atom Lab</h1>
   <p>Explore electron orbitals, molecular structures and quantum dynamics through interactive simulations and numerical experiments.</p>
   <div class="hero-actions">
    <a class="primary-link" id="launch-live-atom" href="#lab=atomic&experience=live">Launch Live Atom <span aria-hidden="true">↗</span></a>
    <a class="secondary" href="#lab=atomic">Launch Laboratory <span aria-hidden="true">↗</span></a>
    <button class="secondary" id="explore-labs">Explore Laboratories <span aria-hidden="true">↓</span></button>
   </div>
   <button class="text-button home-guide" data-home-guide>Scientific guide ↗</button>
  </div>
  <div class="hero-visual">
   <div class="hero-visual-header"><span><i class="status-dot"></i> Live Atom preview</span>
    <label>Element<select id="home-live-element"><option value="1">Hydrogen</option><option value="2">Helium</option><option value="6">Carbon</option><option value="10">Neon</option><option value="11">Sodium</option><option value="26">Iron</option></select></label>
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
</main>`;
