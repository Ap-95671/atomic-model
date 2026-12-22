"""Bounded three-dimensional, cell-centred periodic Fourier propagation."""
from dataclasses import dataclass
import math

import numpy as np
from scipy.fft import fftfreq, fftn, ifftn


@dataclass(frozen=True)
class Spatial3D:
    grid: int = 32
    length: float = 20.
    duration: float = 2.
    dt: float = .025
    center: tuple = (-2., 0., 0.)
    momentum: tuple = (1., 0., 0.)
    sigma: float = 1.65
    potential: str = 'free'
    omega: float = .25
    height: float = 1.
    width: float = 2.
    field: float = 0.
    frequency: float = 0.
    boundary: str = 'periodic'

    @classmethod
    def parse(cls, values):
        if not isinstance(values, dict) or values.keys() - cls.__dataclass_fields__.keys():
            raise ValueError('Use only supported 3D propagation parameters')
        c = cls(**values)
        if type(c.grid) is not int or c.grid not in (24, 32):
            raise ValueError('The 3D grid must be 24³ or 32³')
        if c.potential not in ('free', 'harmonic', 'barrier') or c.boundary not in ('periodic', 'absorbing'):
            raise ValueError('Unsupported 3D potential or boundary')
        for key, low, high in (
            ('length', 8, 40), ('duration', .05, 20), ('dt', .005, .1),
            ('sigma', .5, 6), ('omega', .05, 1), ('height', 0, 10), ('width', .5, 8),
            ('field', -.5, .5), ('frequency', 0, 5),
        ):
            value = getattr(c, key)
            if type(value) not in (int, float) or not low <= value <= high:
                raise ValueError(f'{key} must be between {low} and {high}')
        for v in (c.center, c.momentum):
            if not isinstance(v, (tuple, list)) or len(v) != 3 or any(
                type(x) not in (int, float) or not -20 <= x <= 20 for x in v
            ):
                raise ValueError('Supply three finite position and momentum coordinates')
        dx = c.length / c.grid
        if math.ceil(c.duration / c.dt) > 500:
            raise ValueError('The 3D job can run at most 500 steps')
        if max(map(abs, c.center)) + 2*c.sigma >= c.length/2 or c.sigma < 2*dx or (
            max(map(abs, c.momentum)) + 1.5/c.sigma
        )*dx >= .8*math.pi:
            raise ValueError('The initial packet is too close to an edge or under-resolved')
        if c.potential == 'barrier' and c.width < 2*dx:
            raise ValueError('Resolve the barrier with at least two grid cells')
        return c


def spatial_3d(parameters, progress=None):
    """Run bounded FFT propagation and return z-slices and the final xy-z density."""
    c = Spatial3D.parse(parameters)
    dx = c.length/c.grid
    steps = math.ceil(c.duration/c.dt)
    dt = c.duration/steps
    axis = (np.arange(c.grid)+.5)*dx-c.length/2
    # Leading z dimension keeps each xy plane contiguous.
    x, y, z = axis[None,None,:], axis[None,:,None], axis[:,None,None]
    k = 2*np.pi*fftfreq(c.grid, dx)
    kx = k[None, None, :]
    ky = k[None, :, None]
    kz = k[:, None, None]
    kinetic = (kx*kx + ky*ky + kz*kz)/2
    drift = np.exp(-1j*dt*kinetic)
    # Sampled wall planes exclude both endpoints. Other models retain
    # the closed diagnostic interval independently of potential height.
    inside = abs(axis) < c.width/2 if c.potential == 'barrier' else abs(axis) <= c.width/2
    left, right = (axis < 0) & ~inside, (axis > 0) & ~inside
    if c.potential == 'harmonic':
        base = .5*c.omega**2*(x*x+y*y+z*z)
    elif c.potential == 'barrier':
        base = c.height*inside[None, None, :]
    else:
        base = np.zeros_like(x)
    def layer(coordinate):
        return np.maximum(0., (abs(coordinate)/(c.length/2)-.72)/.28)**4
    damping = 4*(layer(x)+layer(y)+layer(z)) if c.boundary == 'absorbing' else 0
    dist2 = sum((axis_values-center)**2 for axis_values, center in zip((x,y,z), c.center))
    phase = sum(axis_values*p for axis_values, p in zip((x,y,z), c.momentum))
    psi = np.exp(-dist2/(4*c.sigma**2)+1j*phase)
    dv = dx**3
    psi /= np.sqrt(np.sum(abs(psi)**2)*dv)
    records = np.linspace(0,steps,min(17,steps+1)).round().astype(int)
    frames = []
    edge = np.maximum(np.maximum(abs(x),abs(y)),abs(z)) > .4*c.length
    high = np.maximum(np.maximum(abs(kx),abs(ky)),abs(kz))*dx > .7*np.pi
    static = c.field == 0 or c.frequency == 0
    def potential(time):
        return base + c.field*x*np.cos(c.frequency*time)
    half = np.exp((-1j*potential(0)-damping)*dt/2) if static else None
    prior_step, prior_norm, max_norm_error = 0, 1., 0.
    for iteration, target in enumerate(records):
        for step in range(prior_step, target):
            factor = half if static else np.exp((-1j*potential((step+.5)*dt)-damping)*dt/2)
            psi = factor*ifftn(drift*fftn(factor*psi))
        prior_step = target
        weight = abs(psi)**2*dv
        norm = float(weight.sum())
        spectrum = abs(fftn(psi,norm='ortho'))**2*dv
        time = float(target*dt)
        total = np.sum(weight*potential(time)) + np.sum(spectrum*kinetic)
        if not math.isfinite(norm) or not math.isfinite(total):
            raise ValueError('The 3D propagation produced a nonfinite result')
        norm_error = abs(norm-1) if c.boundary == 'periodic' else norm-prior_norm
        max_norm_error = max(max_norm_error,norm_error)
        prior_norm = norm
        if max_norm_error > 1e-7:
            raise ValueError('The 3D propagation failed its norm check')
        sl = psi[c.grid//2]
        frames.append(dict(time=time,norm=norm,energy=float(total/norm) if norm > 1e-12 else None,
            position=[float(np.sum(weight*v)/norm) for v in (x,y,z)] if norm > 1e-12 else [],
            momentum=[float(np.sum(spectrum*v)/norm) for v in (kx,ky,kz)] if norm > 1e-12 else [],
            edge=float(weight[edge].sum()), high=float(spectrum[high].sum()),
            left=float(weight[...,left].sum()), interaction=float(weight[...,inside].sum()),
            right=float(weight[...,right].sum()), real=np.round(sl.real.ravel(),9), imag=np.round(sl.imag.ravel(),9)))
        if progress:
            progress({'stage':f'3D frame {iteration+1} of {len(records)}','iteration':int(target)})
    energy_change = None
    if static and c.boundary == 'periodic':
        energy_change = max(abs(f['energy']-frames[0]['energy']) for f in frames)
    warnings = []
    if max(f['edge'] for f in frames) > .001:
        warnings.append('The packet entered the edge zone. Check for wraparound or absorber reflection.')
    if max(f['high'] for f in frames) > .001:
        warnings.append('High spatial frequencies exceeded 0.1%. Use a finer grid or a wider packet.')
    if energy_change is not None and energy_change > .01:
        warnings.append('Energy changed by more than 0.01 Hartree. Check resolution and time-step convergence.')
    return dict(model='Numerical 3D Strang split-operator FFT',grid=c.grid,axis=axis,dx=dx,dt=dt,steps=steps,
                frames=frames,density=np.round((abs(psi)**2).ravel(),10),max_norm_error=max_norm_error,
                max_energy_change=energy_change,warnings=warnings,
                units={'position':'a0','momentum':'hbar/a0','energy':'Eh','time':'hbar/Eh','density':'a0^-3'})
