# Quantum Atom Lab visual verification

## Baseline and results

The baseline was rebuilt from `0fc9339` on `codex/quantum-lab-4`. The served asset names matched the local build, and the Python API reported the full local mode. Chrome captured the homepage, Atomic Explorer, fullscreen, Atomic Theory and the other laboratories before implementation. The larger cloud presets were already available for a single orbital under the closed Particle styling & clipping disclosure. The previous fullscreen target contained the canvas and overlays, leaving the sidebar that held the sampler and volume settings outside fullscreen.

The new design uses a white, black and neutral gray shell with a dark observation canvas in both themes. Atomic Explorer gives the canvas its own row between the toolbar and scientific readouts. The rail, parameters, inspector, display settings and analysis drawer can be opened independently. The homepage previews hydrogen 1s, 2p, 3dxy and 4f through the live renderer. The three featured labs use internally produced scientific visuals, and the Atomic Theory comparison includes a tiltable Bohr schematic, model illustrations, calculated trajectories and a computed hydrogen cloud. [Visual provenance](VISUAL_PROVENANCE.md)

The reference review covered compact toolbars and workspace navigation, dense probability clouds and interactive orbital framing. [Linear](https://linear.app/) · [Vercel](https://vercel.com/) · [Clean](https://www.tryclean.ai/) · [NASA Eyes](https://eyes.nasa.gov/) · [Blender](https://www.blender.org/) · [Desmos](https://www.desmos.com/calculator) · [Avogadro](https://avogadro.cc/) · [Kavan’s interactive atom](https://www.kavang.com/atom) · [Reference video](https://youtu.be/OSAOh4L41Wg) · [Reference repository](https://github.com/kavan010/Atoms)

## Rendering and controls

- The cloud progressively uploads chunked, seeded Born samples. Samples receive equal visual weights within a draw. Color, brightness, opacity, exposure and edge falloff act at render time. The viewport reduces draw counts during motion when measured frame intervals rise.
- Displays include phase-colored or density-colored cloud and isosurface views plus the bounded WebGL2 density volume. The volume provides a peak-relative threshold, opacity, exposure, clipping and 40 / 72 / 112 ray samples. It uses a linearly interpolated `49³` R8 texture, so sharp internal features are resolution-limited.
- Fit uses the existing 99.9% radial extent to set the world-space reference and frames the observable body more tightly. The real 3dxy preset faces the orbital plane to reveal its four lobes. Display scale and camera settings operate independently of the wavefunction and sample positions. Fixed scale spans 24 a₀ along the shorter image edge in the plane through the nucleus at 1× after fitting. Nucleus size is illustrative.
- Fullscreen uses the entire current workspace with docked controls. Immersive mode hides the chrome around the live viewport. Use the restore icon or **I** to restore the interface and **Escape** to exit fullscreen. Camera presets switch immediately and auto-rotation is available.

## Browser evidence

All 17 requested views were captured in Chrome. The screenshot archive contains baseline views, final views, six viewport checks, screenshots from the other laboratories and the raw performance measurements. The files are under `frontend/test-results/visual-redesign`. The browser check found no page or shader errors across the captured routes. Touch emulation confirmed rotation and pinch zoom. An orthographic volume check verified a nonempty image and strong clipping at an offset past the visible lobes.

| Browser viewport | Atomic canvas with the display panel open | Document width |
| --- | ---: | ---: |
| 1920 × 1080 | 1495 × 785 | 1920 |
| 1440 × 1000 | 1015 × 705 | 1440 |
| 1280 × 800 | 855 × 505 | 1280 |
| 1024 × 768 | 870 × 361 | 1024 |
| 768 × 1024 | 614 × 584 | 768 |
| 390 × 844 | 390 × 422 | 390 |

The toolbar was outside and above the canvas at every size. At tablet and mobile widths the display settings dock below the canvas.

## Measurements and regression results

Chrome 158.0.8127.38 used ANGLE Metal on an Apple M4 with 16 GB RAM. The profiler ran hydrogen 1s at 1440 × 1000 with the display panel open. It measured the elapsed time from selecting each preset until the progressive cloud reported ready, then sampled browser animation-frame intervals over 1.5 seconds of rotation. There were three runs per preset. These intervals describe delivered browser frames during adaptive rotation.

| Samples | Median time to ready | Median frame interval | 95th-percentile interval |
| ---: | ---: | ---: | ---: |
| 100,000 | 36.7 ms | 16.70 ms | 16.80 ms |
| 1,000,000 | 195.6 ms | 16.70 ms | 16.70 ms |

- Python regression suite passed all 144 tests.
- Frontend science suites passed 10,047 checks, including orbital normalization and sampling, volume data, coherent evolution and numerical propagation.
- Local Playwright passed all 168 tests, including navigation and resource lifetime, accessibility, live solvers, viewport controls and fullscreen recovery.
- The independent Cloudflare Pages build passed 25 browser tests. Its local Python-only spatial workflow was skipped as expected.

Run the compiled local app from the repository root.

```sh
npm --prefix frontend run build
QAL_MODE=local .venv/bin/python run.py --port 8765
```

Run the rendering profile with the local server active.

```sh
node scripts/profile_orbital_cloud.mjs http://127.0.0.1:8765 frontend/test-results/cloud-profile.json 1.5 3
```
