# Quantum Atom Lab performance benchmarks

## Live Atom configuration rendering

On Apple M4 with Chrome, median worker-to-preview generation times for
100,000 displayed samples were **82.5 ms for iron** and **182.6 ms for
uranium**. Either element took approximately **0.79 s at one million samples**.
Median rotation frame intervals were **16.7 ms at 100,000** and **33.4 ms at
one million**. The main packed position and subshell buffers use up to 16 MB.
Results come from the controlled browser workload in
[scripts/profile_live_atom.mjs](../scripts/profile_live_atom.mjs), with
wall-time and frame callbacks distinct from GPU timing. See the full
[benchmark table and platform caveats](LIVE_ATOM.md#verification-and-performance).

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

## Integrated 3.4 continuation

Five fresh Chrome 157 contexts on the same Apple M4, at 1440 × 1000 and with
the same uncompressed loopback server, give these medians versus integrated 3.3.

| Measurement | Integrated 3.3 | Integrated 3.4 |
| --- | ---: | ---: |
| Periodic Explorer heading ready | 100.1 ms | 100.5 ms |
| JavaScript fetched by direct Periodic Explorer entry | 144,958 B | 149,426 B |
| Post-GC V8 heap on Periodic Explorer | 1.98 MiB | 1.98 MiB |
| Atomic canvases on Periodic Explorer | 0 | 0 |
| First entry into Atomic Explorer from Periodic Explorer | 138.0 ms | 137.3 ms |
| Warm Atomic revisit | 50.0 ms | 49.9 ms |
| Post-GC V8 heap change across ten revisits | +0.69 MiB | +0.69 MiB |

The static entry is 97.10 kB, with a 339.90 kB deferred Three.js WebGL renderer.
The application loads the volume shader when used.

Separate twelve-second rotation profiles on the Chrome ANGLE Metal renderer
observed **60.0 browser frame callbacks/s at 100,000 points** and **40.1 at one
million**. Their 95th percentile callback intervals were 16.7 and 33.4 ms.
Preset selection to worker-ready wall times were 58.9 and 202.4 ms respectively.
The GPU timer-query extension was present. These measurements count browser
callbacks and elapsed wall time. GPU execution time was outside this profile.
Use `node scripts/profile_orbital_cloud.mjs BASE_URL OUTPUT_JSON 12 1`.

The standalone browser worker, with 200 steps, completed a 256-point 1D run in
a median **61.5 ms** and a 128² 2D run in **822.6 ms**. These three-run medians
include click-to-result UI latency. The direct Python engine, with 80 steps,
ran in **15.9 ms at 24³** and **40.6 ms at 32³** across five warm samples.
JSON results occupied 359,500 and 704,843 bytes. The Python figures exclude
subprocess startup, queuing, network and serialization. Browser timings can be
repeated with `node scripts/profile_spatial_tdse.mjs BASE_URL OUTPUT_JSON`.
