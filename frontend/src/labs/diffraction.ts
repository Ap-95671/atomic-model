import { Playback } from '../components/playback';
import { plot } from '../components/plot';
import { csv } from '../services/export';
import { diffraction, sampleDiffraction, type DiffractionConfig } from '../science/experiments/diffraction';
import { assumptions, LabSession, numberField } from './session';
import './quantum-experiments.css';

const modelName = 'Paraxial Fraunhofer diffraction / finite uniformly illuminated slits';

export function mountDiffraction(host: HTMLElement) {
  const session = new LabSession(host, 'diffraction', 'Single- and Double-Slit Diffraction',
    'Build an interference pattern one detection at a time and compare wave diffraction with straight rays.', `
    <label>Source<select name="particle"><option value="photon">Photons</option><option value="electron">Electrons</option></select></label>
    <label>Aperture<select name="slits"><option value="2">Two slits</option><option value="1">One slit</option></select></label>
    <label>Propagation<select name="mode"><option value="coherent">Wave with adjustable coherence</option><option value="tagged">Distinguishable path markers</option><option value="rays">Classical straight rays</option></select></label>
    ${numberField('wavelength', 'Photon wavelength / nm', 550, .1, 2000, 'any')}
    ${numberField('energy', 'Electron kinetic energy / eV', 100, .01, 10000, 'any')}
    ${numberField('width', 'Slit width / μm', 25, .01, 1000, 'any')}
    ${numberField('separation', 'Center-to-center separation / μm', 100, .01, 10000, 'any')}
    ${numberField('distance', 'Screen distance / m', 1, .01, 100, 'any')}
    ${numberField('overlap', 'Path-marker overlap / fringe visibility', 1, 0, 1, .01)}
    ${numberField('rate', 'Detections per second at 1×', 120, 1, 1000)}
    ${numberField('count', 'Detection budget', 3000, 1, 6000)}
    ${numberField('seed', 'Sampling seed', 42, 0, 4294967295)}`);

  let playback: Playback | undefined;
  const option = (name: string) => session.form.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)!;
  const displayControls = () => {
    const photon = option('particle').value === 'photon', double = option('slits').value === '2';
    for (const [name, enabled] of [['wavelength', photon], ['energy', !photon], ['separation', double],
      ['overlap', double && option('mode').value === 'coherent']] as const) {
      const input = option(name);
      input.disabled = !enabled;
      input.closest('label')!.hidden = !enabled;
    }
  };

  function calculate() {
    displayControls();
    if (!session.form.reportValidity()) return;
    playback?.dispose();
    const params = session.params();
    const n = (key: string) => Number(params.get(key));
    const config: DiffractionConfig = {
      particle: option('particle').value === 'photon' ? 'photon' : 'electron',
      slits: option('slits').value === '2' ? 2 : 1,
      mode: option('mode').value as DiffractionConfig['mode'], wavelengthNm: n('wavelength'), kineticEv: n('energy'),
      widthUm: n('width'), separationUm: n('separation'), distanceM: n('distance'), overlap: n('overlap'),
    };
    void session.run(async () => {
      const model = diffraction(config);
      return {model, detections: sampleDiffraction(config, model, n('count'), n('seed'))};
    }, ({model, detections}) => {
      const {x, intensity, incoherent, wavelength, energyEv, probability, fresnel, rayPaths, halfScreen} = model;
      const rays = config.mode === 'rays';
      const modelLabel = rays ? 'Classical geometrical optics / collimated straight rays' : modelName;
      const waveCurves = [{label:'Wave intensity', x, y:intensity, color:'#68cce7'}];
      if (config.slits === 2 && model.visibility) {
        waveCurves.push({label:'Incoherent two-slit intensity', x, y:incoherent, color:'#efad79'});
      }
      session.result.innerHTML = `<div class="result-heading"><span class="method-badge">${modelLabel}</span>
        <h2>Detector screen</h2><p>λ = ${wavelength.toPrecision(5)} nm · ${config.particle === 'electron' ? 'Kinetic energy' : 'Photon energy'} ${energyEv.toPrecision(5)} eV · Screen width ${(2 * halfScreen).toPrecision(5)} mm</p></div>
        ${fresnel > .1 && !rays ? '<p class="lab-warning">The aperture Fresnel number exceeds 0.1. Increase the screen distance or narrow the aperture for a more reliable far-field model.</p>' : ''}
        <canvas class="diffraction-screen" width="900" height="220" role="img" aria-label="Accumulated particle detections across the horizontal screen"></canvas>
        <p class="lab-explanation"><output data-hits>0</output> detections. The vertical coordinate spreads coincident hits for visibility. The calculation resolves horizontal position.</p>
        <div data-playback></div>
        ${plot(rays ? rayPaths.map((path, i) => ({label:`Slit ${i + 1} footprint`, ...path, color:'#68cce7'})) :
          [{label:'Screen-conditional density', x, y:probability, color:'#68cce7'}],
          'Screen position / mm', 'Probability density / mm⁻¹', rays ? 'Classical ray footprint density' : 'Normalized detection density')}
        ${rays ? '' : plot(waveCurves, 'Screen position / mm', 'Relative intensity', 'Finite-aperture intensity')}
        <div class="lab-actions"><button data-profile>Export profile CSV</button><button data-hits-csv>Export shown detections CSV</button></div>
        ${assumptions('A monochromatic plane wave illuminates uniformly transmitting slits in the paraxial far field. The sinc-squared aperture envelope multiplies the two-path interference term. A physical path marker correlates with the particle at the aperture. When the marker states are distinguishable and the marker is ignored, their zero overlap removes the interference term. Intermediate overlap models partial coherence. Classical rays travel normal to the aperture. Wave probabilities are normalized over the displayed screen.')}`;

      const canvas = session.result.querySelector<HTMLCanvasElement>('canvas')!;
      const shown = session.result.querySelector<HTMLOutputElement>('[data-hits]')!;
      const context = canvas.getContext('2d');
      let visible = 0;
      playback = new Playback(session.result.querySelector('[data-playback]')!, detections.length, n('rate'), count => {
        if (context) {
          if (count < visible) context.clearRect(0,0,canvas.width,canvas.height);
          context.fillStyle = '#8edcf0';
          for (let i = count < visible ? 0 : visible; i < count; i++) {
            const hit = detections[i];
            context.fillRect((hit.position / halfScreen + 1) * (canvas.width - 2) / 2, hit.vertical * (canvas.height - 2), 2, 2);
          }
        }
        visible = count;
        shown.value = String(count);
      }, 'Detections shown', true);
      session.result.querySelector<HTMLButtonElement>('[data-profile]')!.onclick = () => {
        const rows = rays ? [['position_mm','ray_density_per_mm'], ...rayPaths.flatMap(path => path.x.map((position,i) => [position,path.y[i]]))] :
          [['position_mm','probability_density_per_mm','relative_intensity','incoherent_intensity'], ...x.map((position,i) => [position,probability[i],intensity[i],incoherent[i]])];
        csv('diffraction-profile.csv',modelLabel,params.toString(),rows);
      };
      session.result.querySelector<HTMLButtonElement>('[data-hits-csv]')!.onclick = () =>
        csv('diffraction-detections.csv',modelLabel,params.toString(),
          [['detection','position_mm'], ...detections.slice(0, visible).map(({position},i) => [i + 1,position])]);
    });
  }
  session.form.addEventListener('input', () => {playback?.pause();displayControls();});
  session.form.addEventListener('change', () => {playback?.pause();displayControls();});
  session.form.onsubmit = event => {event.preventDefault();calculate();};
  calculate();
  return () => {playback?.dispose();session.dispose();};
}
