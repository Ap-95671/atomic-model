/** Tridiagonal Cayley step for the centered second difference and Dirichlet walls. */
export function cayley(n: number, dx: number, dt: number, mass = 1) {
  const off = -dt / (4 * mass * dx * dx); // imaginary off-diagonal of I + i dt H/2
  const diagonal = dt / (2 * mass * dx * dx);
  const cr = new Float64Array(n), ci = new Float64Array(n);
  const br = new Float64Array(n), bi = new Float64Array(n);
  return (r: Float64Array, m: Float64Array, potential: Float64Array) => {
    for (let i = 0; i < n; i++) {
      const d = diagonal + dt * potential[i] / 2;
      const sumR = (r[i - 1] ?? 0) + (r[i + 1] ?? 0);
      const sumI = (m[i - 1] ?? 0) + (m[i + 1] ?? 0);
      const pr = r[i] + d * m[i] + off * sumI + off * (bi[i - 1] ?? 0);
      const pi = m[i] - d * r[i] - off * sumR - off * (br[i - 1] ?? 0);
      const ar = 1 + off * (ci[i - 1] ?? 0), ai = d - off * (cr[i - 1] ?? 0);
      const inverse = 1 / (ar * ar + ai * ai);
      cr[i] = off * ai * inverse; ci[i] = off * ar * inverse;
      br[i] = (pr * ar + pi * ai) * inverse; bi[i] = (pi * ar - pr * ai) * inverse;
    }
    for (let i = n - 1; i >= 0; i--) {
      const nextR = r[i + 1] ?? 0, nextI = m[i + 1] ?? 0;
      r[i] = br[i] - cr[i] * nextR + ci[i] * nextI;
      m[i] = bi[i] - cr[i] * nextI - ci[i] * nextR;
    }
  };
}
