// thin out a dense mesh, keeping edges and reflections true. needs: npm i meshoptimizer
import fs from 'fs'; import { createRequire } from 'module'; const req = createRequire(process.env.MESHOPT || process.cwd() + '/'); const { MeshoptSimplifier: S } = req('meshoptimizer');
const [f, tris] = process.argv.slice(2), rd = (x, T) => { const b = fs.readFileSync(f + x); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }; await S.ready;
const P = rd('.p', Float32Array), N = rd('.n', Float32Array), I = rd('.i', Uint32Array), [r, e] = S.simplifyWithAttributes(I, P, 3, N, 3, [.35, .35, .35], null, tris * 3, 1, []);
const map = new Int32Array(P.length / 3).fill(-1), out = []; let n = 0; const I2 = r.map(i => { if (map[i] < 0) { map[i] = n++; out.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } return map[i]; });
fs.writeFileSync(f + '.p2', Buffer.from(new Float32Array(out).buffer)); fs.writeFileSync(f + '.i2', Buffer.from(new Uint32Array(I2).buffer)); console.log('error', e.toFixed(4), 'triangles', I2.length / 3);
