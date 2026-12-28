const N = 250000;
const mem = new Int32Array(64);
const t0 = performance.now();
for (let i = 0; i < N; i++) {
  mem[i & 63] = (mem[(i + 1) & 63] + 7) ^ (i & 255);
}
const ms = Math.max(0.01, performance.now() - t0);
console.log(JSON.stringify({ ops: Math.round(N / (ms / 1000)), ms: +ms.toFixed(2), checksum: mem[0] }));
