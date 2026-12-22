import math
import unittest
from threading import BoundedSemaphore
from time import monotonic, sleep
from unittest.mock import patch

import numpy as np

from quantum_engine.dynamics.spatial import spatial_3d


class Spatial3DTests(unittest.TestCase):
    def test_wall_boundary_planes_agree_with_potential_energy(self):
        # dx = 0.5. The planes at ±0.75 are outside this sampled wall.
        config = dict(length=16, sigma=1.5, center=[0, 0, 0], duration=.05,
                      dt=.05, width=1.5, height=2.)
        free = spatial_3d(config)['frames'][0]
        result = spatial_3d({**config, 'potential': 'barrier'})
        first = result['frames'][0]
        # The initial wavefunction is identical, so kinetic energy cancels.
        expected = (first['energy'] - free['energy']) / config['height']
        self.assertAlmostEqual(first['interaction'], expected, places=12)
        self.assertAlmostEqual(first['left'], (1 - expected) / 2, places=12)
        self.assertAlmostEqual(first['right'], (1 - expected) / 2, places=12)
        for frame in result['frames']:
            total = frame['left'] + frame['interaction'] + frame['right']
            self.assertAlmostEqual(total, frame['norm'], places=12)

    def test_core_job_cancels_without_pyscf(self):
        from backend.jobs.manager import JobManager
        manager = JobManager(BoundedSemaphore(1))
        try:
            with patch('backend.jobs.manager.importlib.util.find_spec', return_value=None):
                job = manager.submit({'operation':'tdse3d','request':{'duration':20,'dt':.04}})
            manager.cancel(job['id'])
            deadline = monotonic()+5
            while monotonic() < deadline and manager.get(job['id'])['status'] == 'cancelling':
                sleep(.01)
            self.assertEqual(manager.get(job['id'])['status'],'cancelled')
            self.assertTrue(manager.slots.acquire(blocking=False))
        finally:
            manager.close()

    def test_free_packet_matches_separable_complex_solution(self):
        sigma, duration = 1.6, 1.
        center = (-1.1, .4, -.3)
        momentum = (.9, -.5, .3)
        result = spatial_3d(dict(length=24, sigma=sigma, duration=duration, center=center, momentum=momentum))
        last, axis = result['frames'][-1], result['axis']
        np.testing.assert_allclose(last['position'], np.array(center)+duration*np.array(momentum), atol=2e-9)
        np.testing.assert_allclose(last['momentum'], momentum, atol=2e-9)
        spread = 1+1j*duration/(2*sigma**2)
        def wave(x, c, p):
            return (2*np.pi*sigma**2)**(-.25)/np.sqrt(spread)*np.exp(
                -(x-c-p*duration)**2/(4*sigma*sigma*spread)+1j*p*(x-p*duration/2))
        one = [wave(axis,c,p) for c,p in zip(center,momentum)]
        state = one[2][:,None,None]*one[1][None,:,None]*one[0][None,None,:]
        phase_slice = (last['real']+1j*last['imag']).reshape(32,32)
        np.testing.assert_allclose(phase_slice,state[16],atol=4e-7)
        np.testing.assert_allclose(result['density'].reshape(state.shape),abs(state)**2,atol=3e-9)
        self.assertLess(result['max_norm_error'],1e-10)
        self.assertLess(result['max_energy_change'],1e-10)

    def test_harmonic_ground_converges_in_phase(self):
        sigma, duration, omega = 1.25, 1., .32
        config = dict(length=18, sigma=sigma, center=[0]*3, momentum=[0]*3,
                      potential='harmonic',omega=omega,duration=duration)
        def error(dt):
            r = spatial_3d({**config,'dt':dt})
            a = r['axis']
            xyz = a[:,None]**2+a[None,:]**2+a[16]**2
            exact = (omega/np.pi)**.75*np.exp(-omega*xyz/2-1j*1.5*omega*duration)
            f = r['frames'][-1]
            return np.linalg.norm(exact.ravel()-f['real']-1j*f['imag'])*r['dx']**1.5
        self.assertGreater(error(.1),10*error(.025))
        self.assertLess(error(.025),1e-5)

    def test_absorbing_layer_and_budget(self):
        result = spatial_3d(dict(length=18,center=[0,0,0],momentum=[2,0,0],sigma=1.25,boundary='absorbing',duration=5))
        self.assertLess(result['frames'][-1]['norm'],.9)
        self.assertGreater(result['frames'][-1]['norm'],0)
        self.assertIsNone(result['max_energy_change'])
        self.assertLess(result['max_norm_error'],1e-10)
        for request in ({'grid':64},{'duration':20,'dt':.005},{'momentum':[math.nan,0,0]},{'extra':4}):
            with self.subTest(request=request),self.assertRaises(ValueError):
                spatial_3d(request)
