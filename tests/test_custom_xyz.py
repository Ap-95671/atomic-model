"""Trusted coordinate bridge, geometry parity and malformed input handling."""
import importlib.util
from threading import BoundedSemaphore
import unittest

import numpy as np

from backend.jobs.manager import JobManager
from quantum_engine.chemistry.geometry import GeometryOptions, optimize
from quantum_engine.chemistry.models import ChemistryRequest
from quantum_engine.chemistry.scf import BOHR_ANGSTROM, geometry
from quantum_engine.chemistry.xyz import parse_xyz


class CustomXyzTests(unittest.TestCase):
    def setUp(self):
        self.distance = 1.8
        half = self.distance * BOHR_ANGSTROM / 2
        self.xyz = f"2\nA centered diatomic\nH {-half:.13f} 0 0\nH {half:.13f} 0 0\n"
        self.custom = ChemistryRequest.parse({"system": "custom", "xyz": self.xyz})

    def test_round_trip(self):
        parsed = ChemistryRequest.parse(self.custom.to_dict())
        atoms, centers, charge, _ = geometry(parsed)
        self.assertEqual(atoms, [1, 1])
        self.assertEqual(charge, 0)
        np.testing.assert_allclose(centers[:, 0], [-self.distance / 2, self.distance / 2], atol=1e-12)

    def test_reject_invalid_inputs(self):
        for text in (self.xyz.replace("H ", "Xe "), self.xyz * 2, self.xyz.replace("2\n", "4\n", 1),
                     "2\n\nH 0 0 0\nH 0 0 .01", "2\n\nH 0 0 0\nH 0 0 inf",
                     "2\n\nH 0 0 0\nH 0 0 1e400", "2\n\nH 0 0 0\nH 0 0 13",
                     self.xyz + " " * 4096):
            with self.subTest(text=text[:25]), self.assertRaises(ValueError):
                parse_xyz(text)
        for fields in ({"charge": 1}, {"charge": True}, {"spin": 2}, {"method": "uhf"}, {"system": "h2"}):
            with self.subTest(fields=fields), self.assertRaises(ValueError):
                ChemistryRequest.parse({**self.custom.to_dict(), **fields})

    def test_job_boundary_rejects_unsupported_xyz_before_queueing(self):
        manager = JobManager(BoundedSemaphore(1))
        try:
            malformed = {**self.custom.to_dict(), "xyz": "2\n\nH 0 0 0\nH 0 0 nan"}
            with self.assertRaises(ValueError):
                manager.submit({"operation": "optimize", "request": malformed})
            with self.assertRaisesRegex(ValueError, "Custom XYZ supports"):
                manager.submit({"operation": "bond_scan", "request": self.custom.to_dict()})
            self.assertFalse(manager.records)
        finally:
            manager.close()

    @unittest.skipUnless(importlib.util.find_spec("pyscf"), "Optional PySCF is unavailable")
    def test_optimization_matches_catalog(self):
        archived, _ = optimize(ChemistryRequest(system="h2", distance=self.distance), GeometryOptions())
        imported, _ = optimize(self.custom, GeometryOptions())
        self.assertAlmostEqual(archived["total_energy_hartree"], imported["total_energy_hartree"], places=11)
        for field in ("gradient_max", "energy_lowering_hartree"):
            self.assertAlmostEqual(archived["optimization"][field], imported["optimization"][field], places=9)
        self.assertEqual(imported["optimization"]["input_provenance"], "User XYZ in Å")
