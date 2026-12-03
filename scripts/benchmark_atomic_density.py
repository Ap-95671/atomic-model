"""Compare Live Atom's radial electron densities with independent references."""

import argparse
from importlib.metadata import version

import json
from pathlib import Path
import platform
import subprocess

import numpy as np
from pyscf import gto, lib, scf
from pyscf.dft.LebedevGrid import MakeAngularGrid
from scipy.constants import physical_constants
from scipy.integrate import cumulative_simpson, simpson


ROOT = Path(__file__).resolve().parents[1]
CASES = (
    ("H", 1, 1, 1, (1,)),
    ("He", 2, 4, 0, (2,)),
    ("C", 6, 12, 2, (2, 4)),
    ("Ne", 10, 20, 0, (2, 8)),
)
BASES = ("cc-pVQZ", "cc-pV5Z")
RADIUS_A0 = 24.0
RADIAL_POINTS = 2049
# Independent PySCF 2.14 cc-pV5Z reference energies and principal-shell mean radii.
REFERENCE_CHECKS = {
    "He": (-2.861625, (0.927203,)),
    "C": (-37.688643, (0.268443, 1.651844)),
    "Ne": (-128.546770, (0.157631, 0.946880)),
}


def browser_profiles(radii, angular):
    payload = {
        "cases": [
            {"symbol": symbol, "z": z, "isotope": isotope}
            for symbol, z, isotope, _, _ in CASES
        ],
        "radii": radii.tolist(),
        "angular": angular.tolist(),
    }
    result = subprocess.run(
        ["node", str(ROOT / "scripts/benchmark_atomic_density.mjs")],
        input=json.dumps(payload), capture_output=True, text=True,
        check=False, timeout=30,
    )
    if result.returncode:
        raise RuntimeError(f"Live Atom evaluator failed:\n{result.stderr}")
    return json.loads(result.stdout)


def hartree_fock(symbol, spin, basis, radii, angular):
    molecule = gto.M(atom=f"{symbol} 0 0 0", spin=spin, basis=basis, unit="Bohr", verbose=0)
    solver = scf.ROHF(molecule) if spin else scf.RHF(molecule)
    solver.conv_tol = 1e-11
    solver.chkfile = None
    solver.kernel()
    if not solver.converged:
        raise RuntimeError(f"{symbol}/{basis} SCF did not converge")

    occupied = np.flatnonzero(solver.mo_occ)
    # For these light atoms the lowest occupied orbital is 1s. All
    # remaining occupied orbitals belong to n=2.
    core = occupied[np.argmin(solver.mo_energy[occupied])]
    valence = occupied[occupied != core]
    if max(molecule.bas_angular(i) for i in range(molecule.nbas)) > 5:
        raise ValueError("The 50-point angular rule only covers orbital products through degree 11")
    coordinates = radii[:, None, None] * angular[None, :, :3]
    orbital_values = molecule.eval_gto(
        "GTOval_sph", coordinates.reshape(-1, 3)
    ) @ solver.mo_coeff[:, occupied]
    orbital_values = orbital_values.reshape(len(radii), len(angular), len(occupied))
    orbital_profiles = 4 * np.pi * radii[:, None] ** 2 * np.einsum(
        "rdi,d->ri", orbital_values ** 2, angular[:, 3],
    )

    profiles = {}
    for n, indices in enumerate(([core], valence), start=1):
        if len(indices):
            profiles[n] = orbital_profiles[:, np.searchsorted(occupied, indices)] @ solver.mo_occ[indices]
    return profiles, float(solver.e_tot)


def moments(density, radii):
    population, first, second = simpson(
        density * np.array([np.ones_like(radii), radii, radii**2]), x=radii,
    )
    return np.array([population, first / population, second / population])


def discrepancy(left, right, radii, electrons):
    difference = left - right
    return {
        "radial_total_variation": float(simpson(np.abs(difference), x=radii) / (2 * electrons)),
        "max_enclosed_electron_difference": float(
            np.max(np.abs(cumulative_simpson(difference, x=radii, initial=0)))
        ),
    }


def summarize(profiles, radii, populations):
    if sorted(profiles) != list(range(1, len(populations) + 1)):
        raise ValueError(f"Unexpected principal shells {sorted(profiles)}")
    summaries = {}
    for (n, density), population in zip(sorted(profiles.items()), populations, strict=True):
        if not np.all(np.isfinite(density)) or np.any(density < 0):
            raise ValueError(f"Non-finite or negative radial density for shell {n}")
        measured = moments(density, radii)
        np.testing.assert_allclose(measured[0], population, atol=2e-7, rtol=0)
        np.testing.assert_allclose(
            measured, moments(density[::2], radii[::2]), atol=2e-6, rtol=0,
        )
        summaries[n] = dict(zip(
            ("integrated_electrons", "mean_radius_a0", "mean_square_radius_a0_squared"),
            measured.tolist(), strict=True,
        ))
    return summaries


def benchmark():
    lib.num_threads(1)
    radii = RADIUS_A0 * np.linspace(0, 1, RADIAL_POINTS)**2
    angular = MakeAngularGrid(50)
    browser = browser_profiles(radii, angular)
    hydrogen_scale = 1 + physical_constants["electron-proton mass ratio"][0]
    hydrogen = 4 * radii**2 * np.exp(-2 * radii / hydrogen_scale) / hydrogen_scale**3
    cases = {}
    for symbol, z, isotope, spin, populations in CASES:
        model = {int(n): np.asarray(values) for n, values in browser[symbol].items()}
        if symbol == "H":
            reference = {1: hydrogen}
            basis_delta = energy = None
            np.testing.assert_allclose(
                moments(hydrogen, radii),
                [1, 1.5 * hydrogen_scale, 3 * hydrogen_scale**2],
                atol=2e-9, rtol=0,
            )
            np.testing.assert_allclose(model[1], hydrogen, atol=2e-9, rtol=0)
        else:
            lower_basis, _ = hartree_fock(symbol, spin, BASES[0], radii, angular)
            reference, energy = hartree_fock(symbol, spin, BASES[1], radii, angular)
            summarize(lower_basis, radii, populations)
            basis_delta = {
                **discrepancy(sum(reference.values()), sum(lower_basis.values()), radii, z),
                "shell_mean_radius_change_a0": {
                    n: abs(float(moments(reference[n], radii)[1] - moments(lower_basis[n], radii)[1]))
                    for n in reference
                },
            }
        reference_shells = summarize(reference, radii, populations)
        if symbol in REFERENCE_CHECKS:
            expected_energy, expected_means = REFERENCE_CHECKS[symbol]
            np.testing.assert_allclose(energy, expected_energy, atol=5e-6, rtol=0)
            np.testing.assert_allclose(
                [shell["mean_radius_a0"] for shell in reference_shells.values()],
                expected_means, atol=5e-5, rtol=0,
            )
        cases[symbol] = {
            "mass_number_for_browser": isotope,
            "electrons": z,
            "spin_2S": spin,
            "reference_method": "analytic hydrogen 1s" if symbol == "H" else ("ROHF" if spin else "RHF"),
            "reference_energy_hartree": energy,
            "browser_shells": summarize(model, radii, populations),
            "reference_shells": reference_shells,
            "browser_vs_reference": discrepancy(sum(model.values()), sum(reference.values()), radii, z),
            "reference_basis_change": basis_delta,
        }
    return {
        "grid": {"radius_a0": RADIUS_A0, "radial_points": RADIAL_POINTS, "lebedev_points": len(angular)},
        "reference_bases": list(BASES),
        "python": platform.python_version(),
        "pyscf": version("pyscf"),
        "numpy": version("numpy"),
        "scipy": version("scipy"),
        "cases": cases,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Write the JSON report to this path")
    args = parser.parse_args()
    report = json.dumps(benchmark(), indent=2, allow_nan=False) + "\n"
    if args.output:
        args.output.write_text(report, encoding="utf8")
    else:
        print(report, end="")
