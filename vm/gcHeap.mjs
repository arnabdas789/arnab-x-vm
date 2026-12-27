export class ManagedHeap {
  constructor(threshold = 16) {
    this.objects = new Map();
    this.nextPtr = 1;
    this.threshold = threshold;
    this.stats = { allocated: 0, freed: 0, collections: 0 };
  }

  allocArray(elements = [], roots = []) {
    if (this.objects.size >= this.threshold) {
      this.collect(roots);
    }
    const ptr = this.nextPtr++;
    this.objects.set(ptr, { type: 'ARRAY', elements: [...elements], marked: false });
    this.stats.allocated++;
    return { __ptr: ptr };
  }

  get(ref) {
    return ref && typeof ref === 'object' && ref.__ptr ? this.objects.get(ref.__ptr) || null : null;
  }

  collect(roots = []) {
    this.stats.collections++;
    for (const obj of this.objects.values()) obj.marked = false;
    const stack = [...roots];
    while (stack.length > 0) {
      const val = stack.pop();
      if (!val || typeof val !== 'object' || !val.__ptr) continue;
      const obj = this.objects.get(val.__ptr);
      if (!obj || obj.marked) continue;
      obj.marked = true;
      for (const el of obj.elements) stack.push(el);
    }
    for (const [ptr, obj] of this.objects.entries()) {
      if (!obj.marked) {
        this.objects.delete(ptr);
        this.stats.freed++;
      }
    }
    this.threshold = Math.max(16, this.objects.size * 2);
  }
}
