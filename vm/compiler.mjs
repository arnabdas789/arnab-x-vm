export function tokenize(src) {
  const tokens = [];
  const re = /\s*(?:(\d+)|([a-zA-Z_]\w*)|(==|!=|<=|>=|[+\-*/=<>(){}\[\];,]))/g;
  let idx = 0;
  while (idx < src.length) {
    re.lastIndex = idx;
    const m = re.exec(src);
    if (!m || m.index !== idx) {
      if (/\s+/.test(src.slice(idx))) break;
      throw new SyntaxError(`Unexpected token at ${idx}: ${src.slice(idx, idx + 12)}`);
    }
    idx = re.lastIndex;
    if (m[1]) tokens.push({ type: 'NUM', value: Number(m[1]) });
    else if (m[2]) {
      const kw = new Set(['let', 'while', 'if', 'else', 'print', 'arr', 'len']);
      tokens.push({ type: kw.has(m[2]) ? 'KW' : 'ID', value: m[2] });
    } else if (m[3]) tokens.push({ type: 'SYM', value: m[3] });
  }
  tokens.push({ type: 'EOF', value: '' });
  return tokens;
}

export function compile(src) {
  const tokens = tokenize(src);
  let pos = 0;
  const code = [];
  const locals = new Map();
  let nextSlot = 0;

  const peek = () => tokens[pos];
  const consume = (val = null) => {
    const t = tokens[pos++];
    if (val && t.value !== val) throw new SyntaxError(`Expected '${val}', got '${t.value}'`);
    return t;
  };
  const slotOf = (name) => {
    if (!locals.has(name)) locals.set(name, nextSlot++);
    return locals.get(name);
  };
  const emit = (op, arg = null) => code.push({ op, arg });

  function parsePrimary() {
    const t = peek();
    if (t.type === 'NUM') {
      consume();
      emit('PUSH', t.value);
      return;
    }
    if (t.value === 'arr') {
      consume('arr');
      consume('(');
      let count = 0;
      if (peek().value !== ')') {
        parseExpr();
        count++;
        while (peek().value === ',') {
          consume(',');
          parseExpr();
          count++;
        }
      }
      consume(')');
      emit('NEW_ARR', count);
      return;
    }
    if (t.value === 'len') {
      consume('len');
      consume('(');
      parseExpr();
      consume(')');
      emit('ARR_LEN');
      return;
    }
    if (t.type === 'ID') {
      consume();
      emit('LOAD', slotOf(t.value));
      if (peek().value === '[') {
        consume('[');
        parseExpr();
        consume(']');
        emit('ARR_GET');
      }
      return;
    }
    if (t.value === '(') {
      consume('(');
      parseExpr();
      consume(')');
      return;
    }
    throw new SyntaxError(`Unexpected primary token: ${t.value}`);
  }

  function parseMulDiv() {
    parsePrimary();
    while (peek().value === '*' || peek().value === '/') {
      const op = consume().value;
      parsePrimary();
      emit(op === '*' ? 'MUL' : 'DIV');
    }
  }

  function parseAddSub() {
    parseMulDiv();
    while (peek().value === '+' || peek().value === '-') {
      const op = consume().value;
      parseMulDiv();
      emit(op === '+' ? 'ADD' : 'SUB');
    }
  }

  function parseExpr() {
    parseAddSub();
    if (['==', '!=', '<', '>', '<=', '>='].includes(peek().value)) {
      const op = consume().value;
      parseAddSub();
      emit('CMP', op);
    }
  }

  function parseStmt() {
    const t = peek();
    if (t.value === 'let') {
      consume('let');
      const id = consume().value;
      consume('=');
      parseExpr();
      consume(';');
      emit('STORE', slotOf(id));
      return;
    }
    if (t.value === 'print') {
      consume('print');
      consume('(');
      parseExpr();
      consume(')');
      consume(';');
      emit('PRINT');
      return;
    }
    if (t.value === 'while') {
      consume('while');
      consume('(');
      const loopStart = code.length;
      parseExpr();
      consume(')');
      const jzIdx = emit('JMP_FALSE', 0) - 1;
      consume('{');
      while (peek().value !== '}') parseStmt();
      consume('}');
      emit('JMP', loopStart);
      code[jzIdx].arg = code.length;
      return;
    }
    if (t.value === 'if') {
      consume('if');
      consume('(');
      parseExpr();
      consume(')');
      const jzIdx = emit('JMP_FALSE', 0) - 1;
      consume('{');
      while (peek().value !== '}') parseStmt();
      consume('}');
      if (peek().value === 'else') {
        consume('else');
        const jmpEnd = emit('JMP', 0) - 1;
        code[jzIdx].arg = code.length;
        consume('{');
        while (peek().value !== '}') parseStmt();
        consume('}');
        code[jmpEnd].arg = code.length;
      } else {
        code[jzIdx].arg = code.length;
      }
      return;
    }
    if (t.type === 'ID') {
      const id = consume().value;
      if (peek().value === '[') {
        emit('LOAD', slotOf(id));
        consume('[');
        parseExpr();
        consume(']');
        consume('=');
        parseExpr();
        consume(';');
        emit('ARR_SET');
      } else {
        consume('=');
        parseExpr();
        consume(';');
        emit('STORE', slotOf(id));
      }
      return;
    }
    throw new SyntaxError(`Unexpected statement: ${t.value}`);
  }

  while (peek().type !== 'EOF') parseStmt();
  emit('HALT');
  return { bytecode: code, localsCount: nextSlot, symbols: [...locals.entries()] };
}
