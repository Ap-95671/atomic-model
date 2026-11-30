import { rutherfordScattering } from '../science/atomic-evolution';

const width = 640;
const height = 300;
const backdrop = '#0c0c10';
const silver = '#a1a1aa';
const cyan = '#59c8e8';
const amber = '#efad79';
type Point = readonly [number, number];

function path(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string, lineWidth = 1.5) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function sphere(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, light: string, dark: string) {
  const shading = ctx.createRadialGradient(x - r * .36, y - r * .46, 0, x, y, r);
  shading.addColorStop(0, light);
  shading.addColorStop(.56, dark);
  shading.addColorStop(1, backdrop);
  ctx.fillStyle = shading;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = .8;
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = silver) {
  ctx.font = '13px ui-monospace, monospace';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function orbitPoints(radius: number, tilt: number, eccentricity = 0) {
  return Array.from({length: 181}, (_, i): Point => {
    const angle = Math.PI * i / 90;
    return [
      320 + radius * (Math.cos(angle) - eccentricity),
      145 + radius * Math.sqrt(1 - eccentricity ** 2) * Math.sin(angle) * Math.sin(tilt),
    ];
  });
}

function draw(ctx: CanvasRenderingContext2D, model: string, tilt: number, level: number) {
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);
  if (model === 'dalton') {
    for (const x of [240, 400]) sphere(ctx, x, 143, 62, '#dddde1', '#686871');
    label(ctx, 'Two atoms of the same element', 197, 255);
  } else if (model === 'thomson') {
    sphere(ctx, 320, 141, 100, '#f3cfb8', '#6b3c2c');
    for (const [x,y] of [[252,122],[293,172],[330,81],[359,132],[366,199]]) {
      sphere(ctx, x, y, 9, '#e6faff', '#358fb8');
    }
    label(ctx, 'Extended positive charge', 34, 265, amber);
    label(ctx, 'Embedded electrons', 439, 265, cyan);
  } else if (model === 'rutherford') {
    const trajectories = [25,55,85,115,145].map(b => rutherfordScattering(79,5,b,200));
    const extent = trajectories[0].viewRadiusFm;
    for (const [index, result] of trajectories.entries()) {
      path(ctx, result.trajectoryFm.map(([x,y]) => [320 + x * 185 / extent, 161 - y * 113 / extent]), index === 0 ? cyan : '#497791');
    }
    sphere(ctx, 320, 161, 9, '#fff1df', '#de7958');
    label(ctx, 'Incident α particles →', 28, 260, cyan);
    label(ctx, 'Gold nucleus', 488, 260, amber);
  } else if (model === 'bohr') {
    // Ratios follow r_n = n²a₀. The electron marker selects a ring, with
    // tilt serving as a geometric inspection control for the schematic.
    for (let n = 3; n >= 1; n--) {
      const points = orbitPoints(15 * n * n, tilt);
      path(ctx, points, n === level ? cyan : '#41414a', n === level ? 2 : 1);
      label(ctx, 'n=' + n, points[0][0] + 7, 151, n === level ? cyan : silver);
      if (n === level) {
        const [x,y] = points[21];
        sphere(ctx, x, y, 8, '#e6faff', '#358fb8');
      }
    }
    sphere(ctx, 320, 145, 9, '#fff1df', '#de7958');
    label(ctx, 'Stationary orbit radii ∝ n²', 29, 267);
  } else if (model === 'sommerfeld') {
    path(ctx, orbitPoints(92, tilt), '#54545d');
    const ellipse = orbitPoints(124, tilt, .52);
    path(ctx, ellipse, cyan, 2);
    sphere(ctx, 320, 145, 8, '#fff1df', '#de7958');
    sphere(ctx, ...ellipse[23], 7, '#e6faff', '#358fb8');
    label(ctx, 'Nucleus at a focus of the ellipse', 29, 267);
  } else {
    path(ctx, orbitPoints(106, tilt), '#54545d');
    const wave = Array.from({length: 361}, (_, i): Point => {
      const angle = Math.PI * i / 180;
      const radius = 106 + 19 * Math.cos(3 * angle);
      return [320 + radius * Math.cos(angle), 145 + radius * Math.sin(angle) * Math.sin(tilt)];
    });
    path(ctx, wave, cyan, 2.5);
    label(ctx, 'Three wavelengths around a closed ring', 29, 267);
  }
}

const captions: Record<string, [string, string]> = {
  dalton: ['Two identical shaded spheres representing Dalton’s atoms', 'Conceptual illustration · identical atoms in Dalton’s model'],
  thomson: ['Five electron markers embedded inside a positive sphere', 'Conceptual illustration · extended positive charge and embedded electrons'],
  rutherford: ['Five computed alpha-particle trajectories deflected by a gold nucleus', 'Computed trajectories · analytical fixed-nucleus Coulomb scattering'],
  bohr: ['Three projected circular Bohr orbits with a selected stationary orbit', 'Interactive historical schematic · illustrative markers'],
  sommerfeld: ['Projected circular and elliptical orbits with a nucleus at a focus', 'Historical schematic · circle and ellipse for comparison'],
  debroglie: ['A standing wave with three wavelengths closing around a ring', 'Computed ring schematic · radial displacement depicts wave amplitude'],
};

export function historyVisual(model: string) {
  if (model === 'quantum' || model === 'modern') {
    const quantum = model === 'quantum';
    const image = quantum ? 'hydrogen' : 'spectrum';
    const alt = quantum ? 'Computed hydrogen 1s probability cloud' : 'Computed hydrogen Balmer lines at visible wavelengths';
    const target = quantum ? '#lab=atomic' : '#lab=spectroscopy';
    return `<figure class="history-visual"><img src="/science-previews/${image}.webp" alt="${alt}" width="640" height="300"><figcaption>${alt} · <a href="${target}">Open live model ↗</a></figcaption></figure>`;
  }
  const [alt, caption] = captions[model];
  return `<figure class="history-visual" data-history-visual="${model}"><canvas width="${width}" height="${height}" role="img" aria-label="${alt}"></canvas>
  <figcaption>${caption}</figcaption>${model === 'bohr' ? `<div class="history-camera"><label>Viewing tilt<input name="tilt" type="range" min="8" max="90" value="39"></label><label>Selected orbit<select name="level"><option value="1">n = 1</option><option value="2" selected>n = 2</option><option value="3">n = 3</option></select></label></div>` : ''}</figure>`;
}

export function initializeHistoryVisuals(host: HTMLElement) {
  for (const figure of host.querySelectorAll<HTMLElement>('[data-history-visual]')) {
    const ctx = figure.querySelector('canvas')?.getContext('2d');
    if (!ctx) continue;
    const tilt = figure.querySelector<HTMLInputElement>('[name=tilt]');
    const level = figure.querySelector<HTMLSelectElement>('[name=level]');
    const render = () => draw(ctx, figure.dataset.historyVisual!, Number(tilt?.value ?? 47) * Math.PI / 180, Number(level?.value ?? 2));
    figure.oninput = render;
    render();
  }
}
