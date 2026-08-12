// Small self-contained Perlin noise implementation (2D + 3D) with a seeded
// permutation table. No external dependencies. Returns values in ~[-1, 1].

export class Noise {
  constructor(seed = 1337) {
    this.p = new Uint8Array(512);
    this.seed(seed);
  }

  // Re-seed the permutation table using a simple LCG-based Fisher-Yates shuffle.
  seed(seed) {
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i++) perm[i] = i;

    let s = (seed >>> 0) || 1;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = perm[i];
      perm[i] = perm[j];
      perm[j] = t;
    }
    for (let i = 0; i < 512; i++) this.p[i] = perm[i & 255];
  }

  _fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  _lerp(a, b, t) {
    return a + t * (b - a);
  }

  _grad2(hash, x, y) {
    switch (hash & 3) {
      case 0: return x + y;
      case 1: return -x + y;
      case 2: return x - y;
      default: return -x - y;
    }
  }

  _grad3(hash, x, y, z) {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  // 2D Perlin noise, output ~[-1, 1].
  noise2D(x, y) {
    const p = this.p;
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);

    const u = this._fade(x);
    const v = this._fade(y);

    const aa = p[p[X] + Y];
    const ab = p[p[X] + Y + 1];
    const ba = p[p[X + 1] + Y];
    const bb = p[p[X + 1] + Y + 1];

    const x1 = this._lerp(this._grad2(aa, x, y), this._grad2(ba, x - 1, y), u);
    const x2 = this._lerp(this._grad2(ab, x, y - 1), this._grad2(bb, x - 1, y - 1), u);
    return this._lerp(x1, x2, v);
  }

  // 3D Perlin noise, output ~[-1, 1].
  noise3D(x, y, z) {
    const p = this.p;
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    z -= Math.floor(z);

    const u = this._fade(x);
    const v = this._fade(y);
    const w = this._fade(z);

    const A = p[X] + Y;
    const AA = p[A] + Z;
    const AB = p[A + 1] + Z;
    const B = p[X + 1] + Y;
    const BA = p[B] + Z;
    const BB = p[B + 1] + Z;

    return this._lerp(
      this._lerp(
        this._lerp(this._grad3(p[AA], x, y, z), this._grad3(p[BA], x - 1, y, z), u),
        this._lerp(this._grad3(p[AB], x, y - 1, z), this._grad3(p[BB], x - 1, y - 1, z), u),
        v
      ),
      this._lerp(
        this._lerp(this._grad3(p[AA + 1], x, y, z - 1), this._grad3(p[BA + 1], x - 1, y, z - 1), u),
        this._lerp(this._grad3(p[AB + 1], x, y - 1, z - 1), this._grad3(p[BB + 1], x - 1, y - 1, z - 1), u),
        v
      ),
      w
    );
  }

  // Fractal (fBm) 2D noise summed over several octaves. Output ~[-1, 1].
  fractal2D(x, y, octaves = 4, persistence = 0.5, lacunarity = 2.0) {
    let amplitude = 1;
    let frequency = 1;
    let sum = 0;
    let max = 0;
    for (let i = 0; i < octaves; i++) {
      sum += this.noise2D(x * frequency, y * frequency) * amplitude;
      max += amplitude;
      amplitude *= persistence;
      frequency *= lacunarity;
    }
    return sum / max;
  }
}
