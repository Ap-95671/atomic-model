/** In-place radix-2 FFT plan reused for all rows, columns and time steps. */
export function fftPlan(n: number) {
  const reverse = new Uint16Array(n);
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 1; i < n; i++) reverse[i] = (reverse[i >> 1] >> 1) | ((i & 1) * (n >> 1));
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos(2 * Math.PI * i / n);
    sin[i] = Math.sin(2 * Math.PI * i / n);
  }
  return (r: Float64Array, m: Float64Array, inverse: boolean, start: number, stride: number) => {
    for (let i = 0; i < n; i++) {
      const j = reverse[i];
      if (i >= j) continue;
      const a = start + stride * i, b = start + stride * j;
      const real = r[a], imag = m[a]; r[a] = r[b]; m[a] = m[b]; r[b] = real; m[b] = imag;
    }
    for (let size = 2; size <= n; size *= 2) {
      const half = size / 2;
      for (let first = 0; first < n; first += size) {
        for (let j = 0; j < half; j++) {
          const k = j * n / size, a = start + stride * (first + j), b = a + stride * half;
          const w = inverse ? sin[k] : -sin[k];
          const real = r[b] * cos[k] - m[b] * w, imag = m[b] * cos[k] + r[b] * w;
          r[b] = r[a] - real; m[b] = m[a] - imag; r[a] += real; m[a] += imag;
        }
      }
    }
    if (inverse) for (let i = 0; i < n; i++) {
      r[start + i * stride] /= n;
      m[start + i * stride] /= n;
    }
  };
}
