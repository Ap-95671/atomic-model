type Expression = (x: number, y: number) => number;
const functions = new Map<string, (value: number) => number>([
  ['abs',Math.abs], ['sqrt',Math.sqrt], ['exp',Math.exp], ['log',Math.log],
  ['sin',Math.sin], ['cos',Math.cos], ['tanh',Math.tanh],
]);

/** Compile a small real-valued grammar to arithmetic closures. */
export function parsePotential(source: string): Expression {
  if (typeof source !== 'string' || !source.trim() || source.length > 256) {
    throw new Error('Enter a potential expression of 1–256 characters.');
  }
  const pattern = /\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-z]+|[()+*/^\-]/gy;
  const tokens: string[] = [];
  let offset = 0;
  while (offset < source.length) {
    const match = pattern.exec(source);
    if (!match) throw new Error(`Unrecognized symbol at character ${offset + 1}.`);
    offset = pattern.lastIndex;
    if (match[0].trim()) tokens.push(match[0]);
    if (tokens.length > 128) throw new Error('Potential expressions support at most 128 tokens.');
  }
  let i = 0;
  const expect = (value: string) => {
    if (tokens[i] !== value) throw new Error(`Expected “${value}” in the potential expression.`);
    i++;
  };
  const precedence = new Map([['+',1],['-',1],['*',2],['/',2],['^',4]]);

  function factor(): Expression {
    const token = tokens[i++];
    if (token === '(') {
      const value = expression(0);
      expect(')');
      return value;
    }
    if (token === '+' || token === '-') {
      const inner = expression(3);
      return token === '-' ? (x,y) => -inner(x,y) : inner;
    }
    if (token === 'x') return x => x;
    if (token === 'y') return (_,y) => y;
    if (token === 'pi') return () => Math.PI;
    const fn = functions.get(token);
    if (fn) {
      expect('(');
      const inner = expression(0);
      expect(')');
      return (x,y) => fn(inner(x,y));
    }
    const value = Number(token);
    if (Number.isFinite(value)) return () => value;
    throw new Error(token ? `Unknown value “${token}”.` : 'The potential expression ended early.');
  }
  function expression(minimum: number): Expression {
    let left = factor();
    while (i < tokens.length) {
      const operator = tokens[i], priority = precedence.get(operator);
      if (priority === undefined || priority < minimum) break;
      i++;
      const a = left, b = expression(priority + (operator === '^' ? 0 : 1));
      switch (operator) {
        case '+': left = (x,y) => a(x,y) + b(x,y); break;
        case '-': left = (x,y) => a(x,y) - b(x,y); break;
        case '*': left = (x,y) => a(x,y) * b(x,y); break;
        case '/': left = (x,y) => a(x,y) / b(x,y); break;
        case '^': left = (x,y) => a(x,y) ** b(x,y); break;
      }
    }
    return left;
  }
  const evaluate = expression(0);
  if (i !== tokens.length) throw new Error('Use explicit operators between potential terms.');
  return evaluate;
}
