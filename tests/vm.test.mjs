import test from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../vm/compiler.mjs';
import { VirtualMachine } from '../vm/machine.mjs';

test('Compiler + VM executes loops, arrays, conditionals, and Mark-and-Sweep GC reclaims dead heap objects', () => {
  const src = `
    let i = 0;
    let total = 0;
    let garbage = 0;
    while (i < 25) {
      garbage = arr(i, i + 1, i + 2);
      if (i > 20) {
        total = total + garbage[2];
      }
      i = i + 1;
    }
    print(total);
  `;
  const prog = compile(src);
  const vm = new VirtualMachine({ gcThreshold: 4 });
  const res = vm.run(prog);
  assert.deepEqual(res.stdout, [23 + 24 + 25 + 26]);
  assert.ok(res.heapStats.collections >= 3);
  assert.equal(res.heapStats.freed, 24);
  assert.equal(res.liveObjects, 1);

  const prog2 = compile(src + '\ngarbage = 0;');
  const vm2 = new VirtualMachine({ gcThreshold: 4 });
  assert.equal(vm2.run(prog2).liveObjects, 0);
});
