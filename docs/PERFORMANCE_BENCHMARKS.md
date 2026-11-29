# Quantum Atom Lab performance benchmarks

## Deferred WebGL startup

The baseline `d8d1a64` and 3.1 static browser artifacts were served from separate
loopback roots with Python's uncompressed HTTP server. Five fresh headless
Chrome 157.0.8103.79 contexts per build, at 1440 × 1000, on an Apple M4 MacBook
Air with 16 GB RAM and macOS 27.2.1. Each context opened Periodic Explorer,
entered Atomic Explorer, and switched between the two ten more times. Browser
launch is outside the timings. Timings include Playwright waits and UI events.

| Median measurement | Baseline | 3.1 | Integrated 3.3 increment |
| --- | ---: | ---: | ---: |
| Periodic Explorer heading ready | 128 ms | 102 ms | 100 ms |
| JavaScript loaded by Periodic Explorer, uncompressed | 682,289 B | 136,367 B | 144,958 B |
| Post-GC JS heap on Periodic Explorer | 3.40 MiB | 1.96 MiB | 1.98 MiB |
| Atomic canvases allocated on Periodic Explorer | 1 | 0 | 0 |
| First entry into Atomic Explorer from Periodic Explorer | 128 ms | 135 ms | 138 ms |
| Warm return into Atomic Explorer, 50 observations | 49.3 ms | 49.4 ms | 50.0 ms |
| Post-GC heap delta over ten revisits | +0.61 MiB | +0.66 MiB | +0.69 MiB |

The first entry into 3D pays the deferred download and initialization cost.
Starting on a data-only route saves the cost of the viewer. Post-GC values
cover V8 heap, with GPU and total browser memory outside this measurement.
The ten-revisit profile does not establish a long-run memory bound or FPS.

Vite 7.3.7 reports a 629.23 kB static entry chunk (170.86 kB gzip) at baseline
and an 83.31 kB entry chunk (29.09 kB gzip) at 3.1. The corresponding local
figures are 630.02 kB (171.18 kB gzip) and 84.10 kB (29.42 kB gzip). The largest
new chunk is the deferred 339.90 kB Three.js WebGL renderer (85.78 kB gzip).
The complete static artifact grows from 3,890,571 to 3,894,687 bytes because
of chunk boundaries and import metadata.

With rendering and optics added, the static entry is 91.82 kB (31.78 kB gzip),
the local entry is 92.62 kB (32.13 kB gzip), and the largest JavaScript chunk
remains the deferred 339.90 kB WebGL renderer. The history panel styling
follow-up does not change the measured Periodic or Atomic route code.

Reproduce with `node scripts/profile_lazy_renderer.mjs BASE_URL OUTPUT_JSON`
after serving either static build on loopback.

## High-density orbital clouds

Chrome 157 on the same Mac reported `ANGLE Metal Renderer: Apple M4`. A static
loopback build rendered hydrogen 1s at 1440 × 1000 with the full selected cloud
and auto-rotate. Three runs at each size measured wall time from the preset
change to worker completion, including browser automation and rendering, then
observed 1.5 seconds of `requestAnimationFrame` intervals.

| Points | Worker-ready wall time, three runs | Frame callback rate, three runs | 95th percentile frame interval |
| --- | --- | --- | ---: |
| 100,000 | 45 / 93 / 40 ms | 60.0 / 60.0 / 60.0 s⁻¹ | 16.8 ms |
| 1,000,000 | 205 / 335 / 306 ms | 42.2 / 45.5 / 40.0 s⁻¹ | 33.4 ms |

These are browser callbacks for one state and device. Lower-powered-device
frame pacing, total GPU memory and sustained thermal behavior are unmeasured.
The Chrome integration test instruments the actual WebGL calls to verify two
large allocations for one 100,000-point cloud and zero further large
allocations during styling, phase switching, rotation and clipping.

Run `node scripts/profile_orbital_cloud.mjs BASE_URL OUTPUT_JSON` to reproduce.
