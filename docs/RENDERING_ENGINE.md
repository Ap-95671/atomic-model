# Atomic rendering

Atomic Explorer keeps the existing Three.js WebGL2 renderer and the existing
standard cloud and finite-grid amplitude isosurfaces. The renderer loads when a
3D laboratory needs it. If a WebGL context cannot start, the Atomic Explorer
still provides reference configurations and numerical analyses.

## Particle cloud

Open **Particle styling & clipping** in the single-orbital view. Explicit
high-density presets run from 10,000 to 1,000,000 points. The automatic preset
selects 100,000 points on fine-pointer devices with at least eight reported
logical processors and 50,000 elsewhere. Pending transfers draw at most 100,000
samples before switching to the requested full count at completion. During motion it reduces the draw
fraction after sustained slow frames and recovers gradually on faster frames.
Dragging also halves the current draw count. The display fraction changes a
representative prefix of the samples, using the original buffers.

The browser worker uses Mulberry32 with a user-selected unsigned 32-bit seed.
It samples `r²|R(r)|² dr` by inverting a tabulated radial CDF and samples
`|Y(θ,φ)|² dΩ` by rejection over uniform solid angle. Points represent
possible repeated position measurements from the same quantum state. Position
and phase use four Float32 values per sample. The worker transfers at most
32,768 points per acknowledged batch. WebGL reuses one position and one phase
buffer, with updated ranges as batches arrive. A million samples allocate about
16 MB of CPU vertex data and another 16 MB for the two GPU buffers, before
renderer, preview and driver overhead. The standard cloud remains visible
until the first batch. Navigation, a superseded state and a 20-second deadline
terminate the owned worker. A calculation failure restores the standard cloud.

Camera, opacity, brightness, point size, phase/density color and visible
fraction update presentation without restarting sampling. Position sampling
follows probability density. Brightness and opacity are display controls.
Phase view colors use the wavefunction argument while density view uses a
constant tint with the Born-distributed point positions.

## Clipping, cross-sections and PNG

Choose the x, y or z plane normal or set azimuth and elevation. The renderer
retains the half-space `n·r ≥ d` for orbitals and their nodes, with `d` shown
in `a₀`. Axes and the enlarged nucleus provide context. The clipping plane
uses the same physical conversion for clouds, overlays and amplitude meshes.

An optional 129×129 density heatmap samples the same plane in the single-orbital
view. It evaluates the Coulomb wavefunction directly and converts `|ψ|²` to
`a₀⁻³` using the inverse cube of the effective length. Each slice reports its
own sampled maximum and log-color range over five decades. Color scales vary
among slices. A clipped cloud and a density slice show different measurements
of the same model. For multiple electrons, both remain effective-charge
hydrogenic approximations.

Transparent PNG background applies to the image area below the labeled header.
Existing 1×/2× bounded exports are available, with clipping and cloud seed in
the header when applicable. Styling, clipping and seed settings restore from
the orbital route.

Density volume samples a 49³ cell-centered Coulomb cube in a browser worker.
The volume renderer uses a linearly filtered R8 texture normalized to the
sampled peak, and 40, 72 or 112 ray samples. Arbitrary clipping and the relative
density threshold update shader uniforms. The physical peak and clipping offset
accompany the view. Opacity is a display mapping. The separate numerical slice
evaluates the wavefunction directly. Turning off the volume restores the cloud
or mesh and releases the texture. The same renderer can show the final density
cube from the local 3D propagation job.

Supported browsers export a four-second orbital viewport recording at up to
24 frames per second using MediaRecorder. It is cancelled when its orbital or
route is superseded. WebGPU, arbitrary coherent superpositions in Atomic
Explorer, phase-resolved volumes and cinematic camera paths remain pending.
