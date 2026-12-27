import { ManagedHeap } from './gcHeap.mjs';

export class VirtualMachine {
  constructor({ maxCycles = 50000, gcThreshold = 16 } = {}) {
    this.maxCycles = maxCycles;
    this.heap = new ManagedHeap(gcThreshold);
  }

  run(program) {
    const { bytecode, localsCount } = program;
    const stack = [];
    const locals = new Array(localsCount).fill(0);
    const stdout = [];
    let ip = 0;
    let cycles = 0;

    const roots = () => [...stack, ...locals];

    while (ip < bytecode.length) {
      if (++cycles > this.maxCycles) {
        throw new Error(`Execution halted: exceeded maxCycles (${this.maxCycles})`);
      }
      const ins = bytecode[ip++];
      switch (ins.op) {
        case 'PUSH':
          stack.push(ins.arg);
          break;
        case 'LOAD':
          stack.push(locals[ins.arg]);
          break;
        case 'STORE':
          locals[ins.arg] = stack.pop();
          break;
        case 'ADD': {
          const b = stack.pop(), a = stack.pop();
          stack.push(a + b);
          break;
        }
        case 'SUB': {
          const b = stack.pop(), a = stack.pop();
          stack.push(a - b);
          break;
        }
        case 'MUL': {
          const b = stack.pop(), a = stack.pop();
          stack.push(a * b);
          break;
        }
        case 'DIV': {
          const b = stack.pop(), a = stack.pop();
          stack.push(Math.trunc(a / b));
          break;
        }
        case 'CMP': {
          const b = stack.pop(), a = stack.pop();
          const map = { '==': a === b, '!=': a !== b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b };
          stack.push(map[ins.arg] ? 1 : 0);
          break;
        }
        case 'NEW_ARR': {
          const items = stack.splice(stack.length - ins.arg, ins.arg);
          stack.push(this.heap.allocArray(items, roots()));
          break;
        }
        case 'ARR_LEN': {
          const obj = this.heap.get(stack.pop());
          stack.push(obj ? obj.elements.length : 0);
          break;
        }
        case 'ARR_GET': {
          const idx = stack.pop();
          const obj = this.heap.get(stack.pop());
          stack.push(obj ? obj.elements[idx] : 0);
          break;
        }
        case 'ARR_SET': {
          const val = stack.pop();
          const idx = stack.pop();
          const obj = this.heap.get(stack.pop());
          if (obj) obj.elements[idx] = val;
          break;
        }
        case 'JMP':
          ip = ins.arg;
          break;
        case 'JMP_FALSE':
          if (!stack.pop()) ip = ins.arg;
          break;
        case 'PRINT':
          stdout.push(stack.pop());
          break;
        case 'HALT':
          this.heap.collect(roots());
          return { stdout, cycles, heapStats: this.heap.stats, liveObjects: this.heap.objects.size };
        default:
          throw new Error(`Unknown opcode: ${ins.op}`);
      }
    }
    return { stdout, cycles, heapStats: this.heap.stats, liveObjects: this.heap.objects.size };
  }
}
