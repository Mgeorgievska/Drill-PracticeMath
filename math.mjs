export const levels = [
  { name: 'Основно', example: 'x² − 16 = 0', description: 'Непотполни квадратни равенки' },
  { name: 'Средно', example: 'x² − 5x + 6 = 0', description: 'Потполни равенки со едноставни коефициенти' },
  { name: 'Напредно', example: '2x² − 7x + 3 = 0', description: 'Посложени коефициенти и рационални корени' },
];

export const types = {
  square: 'Изолирање на x²',
  zero: 'Извлекување на x пред заграда',
  full: 'Формула за квадратна равенка',
  repeated: 'Равенки со двоен корен',
};

function gcd(a, b) {
  while (b !== 0n) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
}

function rational(n, d) {
  if (d === 0n) return null;
  const divisor = d < 0n ? -gcd(n, d) : gcd(n, d);
  const numerator = n / divisor;
  const denominator = d / divisor;
  return denominator === 1n ? String(numerator) : `${numerator}/${denominator}`;
}

export function parseRoot(input) {
  const value = input.trim().replaceAll('−', '-');
  if (value.length > 64) return null;
  const fraction = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(value);
  if (fraction) return rational(BigInt(fraction[1]), BigInt(fraction[2]));
  const decimal = /^([+-]?)(\d*)(?:[.,](\d+))?$/.exec(value);
  if (!decimal || !(decimal[2] || decimal[3])) return null;
  const digits = decimal[3] ?? '';
  return rational(BigInt(decimal[1] + decimal[2] + digits), 10n ** BigInt(digits.length));
}

export function correctRoots(task, first, second) {
  const [a, b] = task.roots;
  return (first === a && second === b) || (first === b && second === a);
}

export function equation({ a, b, c }) {
  let expression = a === 1 ? 'x²' : `${a}x²`;
  if (b) expression += ` ${b < 0 ? '−' : '+'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}x`;
  if (c) expression += ` ${c < 0 ? '−' : '+'} ${Math.abs(c)}`;
  return expression + ' = 0';
}

export function hint(task) {
  if (task.type === 'square') return 'Изолирај го x² и размисли кои два броја го имаат истиот квадрат.';
  if (task.type === 'zero') return 'Извлечи x пред заграда. Кога производот на два множители е нула?';
  return 'Одреди ги a, b и c, па пресметај D = b² − 4ac. Употреби ја формулата x = (−b ± √D) / (2a).';
}

export function explain(task) {
  const { a, b, c, roots, type } = task;
  const solutions = `x₁ = ${roots[0]}, x₂ = ${roots[1]}`;
  if (type === 'square') return [`Изолирај x²: x² = ${-c}.`, solutions];
  if (type === 'zero') {
    const term = b < 0 ? `− ${-b}` : `+ ${b}`;
    return [`Извлечи x: x(x ${term}) = 0.`, `Изедначи ги множителите со нула: x = 0 или x ${term} = 0.`, solutions];
  }
  const discriminant = b * b - 4 * a * c;
  return [
    `Коефициенти: a = ${a}, b = ${b}, c = ${c}.`,
    `D = (${b})² − 4 · ${a} · (${c}) = ${discriminant}.`,
    `x = (−b ± √D) / (2a) = (${-b} ± ${Math.sqrt(discriminant)}) / ${2 * a}.`,
    type === 'repeated' ? `Двоен корен: ${solutions}.` : solutions,
  ];
}

function makeBank() {
  const bank = levels.map(() => []);
  const keys = new Set();
  function add(level, a, b, c, type) {
    const divisor = Number(gcd(gcd(BigInt(a), BigInt(b)), BigInt(c)));
    const id = [a / divisor, b / divisor, c / divisor].join(':');
    if (keys.has(id)) return;
    keys.add(id);
    const squareRoot = BigInt(Math.sqrt(b * b - 4 * a * c));
    const numerator = BigInt(-b);
    const denominator = BigInt(2 * a);
    bank[level].push({ id, level, a, b, c, type, roots: [
      rational(numerator - squareRoot, denominator),
      rational(numerator + squareRoot, denominator),
    ] });
  }
  for (let i = 1; i <= 50; i++) {
    add(0, 1, 0, -(i * i), 'square');
    add(0, 1, i, 0, 'zero');
    add(0, 1, -i, 0, 'zero');
  }
  for (let r = -12; r <= 12; r++) {
    for (let s = r; s <= 12; s++) {
      if (r && s && r + s) add(1, 1, -(r + s), r * s, r === s ? 'repeated' : 'full');
    }
  }
  for (const d of [2, 3, 4, 5]) {
    for (let n = -15; n <= 15; n++) {
      if (gcd(BigInt(d), BigInt(n)) !== 1n) continue;
      for (let s = -9; s <= 9; s++) {
        if (s) add(2, d, -(n + d * s), n * s, 'full');
      }
      add(2, d * d, -2 * d * n, n * n, 'repeated');
    }
  }
  return bank;
}

export const bank = makeBank();

export function pickTask(level, excluded, seen, type) {
  const candidates = bank[level].filter(task => !excluded.has(task.id));
  const unseen = candidates.filter(task => !seen.has(task.id));
  const matching = candidates.filter(task => task.type === type);
  const unseenMatching = matching.filter(task => !seen.has(task.id));
  const pool = [unseenMatching, matching, unseen, candidates].find(group => group.length);
  return pool?.[Math.floor(Math.random() * pool.length)];
}

export function newTest(seen) {
  const groups = [3, 4, 3].map((count, level) => {
    const fresh = bank[level].filter(task => !seen.has(task.id));
    for (let i = fresh.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
    }
    return fresh.slice(0, count);
  });
  const tasks = groups.flat();
  return tasks.length === 10 ? tasks : null;
}

export function recentDistinct(records) {
  const firstAnswers = new Map();
  for (const record of records) {
    if (!firstAnswers.has(record.id)) firstAnswers.set(record.id, record);
  }
  const recent = new Set();
  for (let i = records.length - 1; i >= 0 && recent.size < 10; i--) recent.add(records[i].id);
  return [...recent].map(id => firstAnswers.get(id));
}

export function recommendation(records) {
  const counts = {};
  for (const record of records) {
    if (!record.eligible) counts[record.type] = (counts[record.type] ?? 0) + 1;
  }
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
}
