import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Difficulty, Problem } from '../../types/math';
import { formatAnswer } from '../answer';
import { gcd } from '../mathHelpers';
import { KID_CALL } from '../profile';
import { importLabs } from '../testHelpers';
import { generateRatioProblem } from './ratios';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;
const SPEED = '걸린 시간에 대한 거리의 비율 (속력)';
const DENSITY = '넓이에 대한 인구의 비율 (인구 밀도)';
const JUICE = '비율 활용 (진하기)';

// ---- exact arithmetic on the numbers a text shows ----
type Q = [num: number, den: number];
const norm = ([n, d]: Q): Q => {
  const g = gcd(Math.abs(n), Math.abs(d)) || 1;
  return d < 0 ? [-n / g, -d / g] : [n / g, d / g];
};
const OPS: Record<string, (a: Q, b: Q) => Q> = {
  '+': (a, b) => norm([a[0] * b[1] + b[0] * a[1], a[1] * b[1]]),
  '-': (a, b) => norm([a[0] * b[1] - b[0] * a[1], a[1] * b[1]]),
  '×': (a, b) => norm([a[0] * b[0], a[1] * b[1]]),
  '÷': (a, b) => norm([a[0] * b[1], a[1] * b[0]]),
};
const TERM = '(?:\\d+/\\d+|\\d+(?:\\.\\d+)?%?)';
// "3/4", "0.25", "40%" and "12" as a fraction
function term(text: string): Q {
  const fraction = text.match(/^(\d+)\/(\d+)$/);
  if (fraction) return norm([Number(fraction[1]), Number(fraction[2])]);
  const [whole, decimals = ''] = text.replace('%', '').split('.');
  return norm([Number(whole + decimals), 10 ** decimals.length * (text.endsWith('%') ? 100 : 1)]);
}
// One side of an equation, × and ÷ before + and -
function evaluate(side: string): Q {
  const parts = side.match(new RegExp(`${TERM}|[+\\-×÷]`, 'g')) ?? [];
  const values: Q[] = [term(parts[0])];
  const adds: string[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const [op, next] = [parts[i], term(parts[i + 1])];
    if (op === '×' || op === '÷') values.push(OPS[op](values.pop() as Q, next));
    else {
      adds.push(op);
      values.push(next);
    }
  }
  return adds.reduce((sum, op, i) => OPS[op](sum, values[i + 1]), values[0]);
}
const SIDE = `${TERM}(?: [+\\-×÷] ${TERM})*`;
const CHAIN = new RegExp(`${SIDE}(?: = ${SIDE})+`, 'g');
// Every "a ÷ b = c = d" that is not true. A 비 such as "2 : 3 = 4 : 6" is not a calculation.
function falseEquations(text: string, blank?: string): string[] {
  const plain = (blank === undefined ? text : text.replaceAll('□', blank)).replace(
    /\S+ : \S+(?: = \S+ : \S+)?/g,
    ' ; ',
  );
  return [...plain.matchAll(CHAIN)]
    .map(([chain]) => chain)
    .filter((chain) => {
      const [first, ...rest] = chain.split(' = ').map(evaluate);
      return rest.some(([n, d]) => n !== first[0] || d !== first[1]);
    });
}

// ---- the answer again, from nothing but the words of the question ----
const numbersIn = (text: string) => (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const whole = (n: number): Q => [n, 1];
function solve(p: Problem): Q | undefined {
  const q = p.question;
  const n = numbersIn(q);
  switch (p.subtopic) {
    case '할인율':
      // "정가가 P원 … S원에 … 할인율은" or "P원짜리 … R% 할인"
      return q.includes('할인율은')
        ? norm([(n[0] - n[1]) * 100, n[0]])
        : norm([n[0] * (100 - n[1]), 100]);
    case '비율을 분수로': {
      const m = q.match(/^비 (\d+) : (\d+)의 비율을 기약분수로 나타내세요\.$/);
      return m ? norm([Number(m[1]), Number(m[2])]) : undefined;
    }
    case '비율을 소수로': {
      const batting = q.match(/(\d+)타수 중 안타를 (\d+)개/);
      if (batting) return norm([Number(batting[2]), Number(batting[1])]);
      const m = q.match(/^비 (\d+) : (\d+)의 비율을 소수로 나타내세요\.$/);
      return m ? norm([Number(m[1]), Number(m[2])]) : undefined;
    }
    case '비로 나타내기': {
      const m = q.match(/^'(.+)'[을를] 비로 나타내면 (\d+|□) : (\d+|□)입니다\. □에 알맞은/);
      const pair = m && readAsRatio(m[1]);
      if (!m || !pair) return undefined;
      if (m[2] === '□' && Number(m[3]) === pair[1]) return whole(pair[0]);
      return m[3] === '□' && Number(m[2]) === pair[0] ? whole(pair[1]) : undefined;
    }
    case '비의 성질': {
      let m = q.match(
        /^비 (\d+) : (\d+)의 전항과 후항에 (\d+)[을를] 곱하면 (\d+|□) : (\d+|□)입니다/,
      );
      if (m) {
        const [a, b, k] = m.slice(1, 4).map(Number);
        if (m[4] === '□') return Number(m[5]) === b * k ? whole(a * k) : undefined;
        return Number(m[4]) === a * k ? whole(b * k) : undefined;
      }
      m = q.match(
        /^비 (\d+) : (\d+)의 전항과 후항을 (\d+)(?:으로|로) 나누면 (\d+|□) : (\d+|□)입니다/,
      );
      if (m) {
        const [a, b, k] = m.slice(1, 4).map(Number);
        if (m[4] === '□') return Number(m[5]) * k === b ? norm([a, k]) : undefined;
        return Number(m[4]) * k === a ? norm([b, k]) : undefined;
      }
      m = q.match(
        /^(\d+) : (\d+)[와과] 비율이 같은 비 중에서 (전항|후항)이 (\d+)인 비는 (\d+|□) : (\d+|□)입니다/,
      );
      if (!m) return undefined;
      const [a, b, given] = [Number(m[1]), Number(m[2]), Number(m[4])];
      if (m[3] === '후항') {
        return m[5] === '□' && Number(m[6]) === given ? norm([a * given, b]) : undefined;
      }
      return m[6] === '□' && Number(m[5]) === given ? norm([b * given, a]) : undefined;
    }
    case '간단한 자연수의 비': {
      const m = q.match(
        /^(\S+) : (\S+?)[을를] 가장 간단한 자연수의 비로 나타내면 (\d+|□) : (\d+|□)입니다/,
      );
      if (!m) return undefined;
      const [x, y] = [term(m[1]), term(m[2])];
      const [a, b] = [x[0] * y[1], y[0] * x[1]];
      const g = gcd(a, b);
      if (m[3] === '□') return Number(m[4]) === b / g ? whole(a / g) : undefined;
      return Number(m[3]) === a / g ? whole(b / g) : undefined;
    }
    case '비례식 활용': {
      let m = q.match(
        /^쿠키 (\d+)개를 만드는 데 밀가루 (\d+)g이 필요합니다\. .*쿠키 (\d+)개를 만들려면/,
      );
      if (m) return norm([Number(m[2]) * Number(m[3]), Number(m[1])]);
      m = q.match(/^쿠키 (\d+)개를 만드는 데 밀가루 (\d+)g이 필요합니다\. .*밀가루 (\d+)g을 모두/);
      if (m) return norm([Number(m[1]) * Number(m[3]), Number(m[2])]);
      m = q.match(
        /^빨간 물감과 노란 물감을 (\d+) : (\d+)의 비로 .* (빨간|노란) 물감을 (\d+)mL 넣었다면 (빨간|노란) 물감은/,
      );
      if (!m || m[3] === m[5]) return undefined;
      const [red, yellow, given] = [Number(m[1]), Number(m[2]), Number(m[4])];
      return m[3] === '빨간' ? norm([given * yellow, red]) : norm([given * red, yellow]);
    }
    case JUICE:
      // 시럽 ÷ (시럽 + 탄산수)
      return norm([n[0] * 100, n[0] + n[1]]);
    case SPEED:
    case DENSITY: {
      // One pair "기준량, 비교하는 양" (with the 1 of the note), or two pairs to compare
      if (n.length === 3) return norm([n[1], n[0]]);
      const [first, second] = [norm([n[1], n[0]]), norm([n[3], n[2]])];
      return first[0] * second[1] > second[0] * first[1] ? first : second;
    }
    case '백분율 (%)':
      return norm([n[1] * 100, n[0]]);
    case '비례식의 성질': {
      const m = q.match(/: (\d+|□) : (\d+|□) = (\d+|□) : (\d+|□)$/);
      if (!m) return undefined;
      const [a, b, c, d] = m.slice(1).map(Number);
      const blank = m.slice(1).indexOf('□');
      return [norm([b * c, d]), norm([a * d, c]), norm([a * d, b]), norm([b * c, a])][blank];
    }
    case '비례 관계와 가격':
      return q.includes('1자루의 값') ? norm([n[1], n[0]]) : norm([n[1] * n[2], n[0]]);
    case '백분율만큼 구하기':
      return norm([n[0] * n[1], 100]);
    case '비율을 백분율로': {
      const m = q.match(/^비율 (\S+?)[을를] 백분율로 나타내면 몇 %인가요\?$/);
      return m ? OPS['×'](term(m[1]), whole(100)) : undefined;
    }
    case '남은 비율 (백분율)':
      return whole(100 - n.reduce((sum, x) => sum + x, 0));
    case '두 수 비교하기 (몇 배)': {
      const m = q.match(
        /^(.+?) (\d+)(?:개|명|마리), (.+?) (\d+)(?:개|명|마리)[가이] 있습니다\. (.+?) 수는 (.+?) 수의 몇 배/,
      );
      if (!m) return undefined;
      const count: Record<string, number> = { [m[1]]: Number(m[2]), [m[3]]: Number(m[4]) };
      return norm([count[m[5]], count[m[6]]]);
    }
    case '비교하는 양 구하기': {
      const m =
        q.match(/^기준량이 (\d+)이고 비율이 (\S+)일 때 비교하는 양은 얼마인가요\?$/) ??
        q.match(/학생 (\d+)명 중 안경을 쓴 학생의 비율은 (\S+)입니다\. 안경을 쓴 학생은 몇 명/);
      return m ? OPS['×'](whole(Number(m[1])), term(m[2])) : undefined;
    }
    case '기준량 구하기': {
      const m = q.match(/^비교하는 양이 (\d+)이고 비율이 (\S+)일 때 기준량은 얼마인가요\?$/);
      return m ? OPS['÷'](whole(Number(m[1])), term(m[2])) : undefined;
    }
    case '비례배분으로 전체 구하기': {
      const m = q.match(
        /^(\S+)와 (\S+)가 스티커를 (\d+) : (\d+)의 비로 나누어 가졌더니 (.+)\. 처음에 있던 스티커는 모두/,
      );
      if (!m) return undefined;
      const [r1, r2] = [Number(m[3]), Number(m[4])];
      const share: Record<string, number> = { [m[1]]: r1, [m[2]]: r2 };
      const gap = m[5].match(/^(\S+)가 (\S+)보다 (\d+)장 더 많이 가졌습니다$/);
      if (gap) {
        if (share[gap[1]] <= share[gap[2]]) return undefined;
        return norm([Number(gap[3]) * (r1 + r2), share[gap[1]] - share[gap[2]]]);
      }
      const one = m[5].match(/^(\S+)가 (\d+)장을 가졌습니다$/);
      return one ? norm([Number(one[2]) * (r1 + r2), share[one[1]]]) : undefined;
    }
    case '비례배분': {
      const m = q.match(
        /^스티커 (\d+)장을 (\S+)와 (\S+)가 (\d+) : (\d+)의 비로 나누어 가지려고 합니다\. (.+)$/,
      );
      if (!m) return undefined;
      const [total, r1, r2] = [Number(m[1]), Number(m[4]), Number(m[5])];
      const share: Record<string, number> = { [m[2]]: r1, [m[3]]: r2 };
      if (m[6] === '두 사람이 갖게 될 스티커 수의 차는 몇 장일까요?') {
        return norm([total * Math.abs(r1 - r2), r1 + r2]);
      }
      const who = m[6].match(/^(\S+)가 갖게 될 스티커는 몇 장일까요\?$/);
      return who ? norm([total * share[who[1]], r1 + r2]) : undefined;
    }
  }
  return undefined;
}
// How a 비 is read, as [비교하는 양, 기준량]
function readAsRatio(words: string): [number, number] | undefined {
  let m = words.match(/^(\d+) 대 (\d+)$/) ?? words.match(/^(\d+)[와과] (\d+)의 비$/);
  if (m) return [Number(m[1]), Number(m[2])];
  m = words.match(/^(\d+)에 대한 (\d+)의 비$/);
  if (m) return [Number(m[2]), Number(m[1])];
  m = words.match(/^(\d+)의 (\d+)에 대한 비$/);
  return m ? [Number(m[1]), Number(m[2])] : undefined;
}

const answerOf = (p: Problem): Q =>
  typeof p.correctAnswer === 'number'
    ? term(String(p.correctAnswer))
    : norm([p.correctAnswer.num, p.correctAnswer.den]);
const each = (check: (p: Problem, difficulty: Difficulty) => void) => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) check(generateRatioProblem(difficulty), difficulty);
  }
};
const told = (p: Problem) => [p.hint, ...p.explanations.map((e) => e.content)];

test('the answer follows from the words of the question', () => {
  const seen = new Set<string>();
  each((p) => {
    seen.add(p.subtopic);
    expect(p.id).toStartWith('rat_');
    expect(p.topicId).toBe('ratios');
    const solved = solve(p);
    if (!solved) throw new Error(`cannot solve: ${p.question}`);
    if (solved[0] !== answerOf(p)[0] || solved[1] !== answerOf(p)[1]) {
      throw new Error(`${p.question} → ${formatAnswer(p)}, but ${solved[0]}/${solved[1]}`);
    }
  });
  // 기준량 구하기 is asked at hard only, the other 20 at every difficulty
  expect(seen.size).toBe(21);
});

test('answers come out even: a whole number, a short decimal or a fraction in lowest terms', () => {
  each((p) => {
    if (typeof p.correctAnswer !== 'number') {
      const { num, den } = p.correctAnswer;
      expect(['비율을 분수로', '두 수 비교하기 (몇 배)']).toContain(p.subtopic);
      expect(gcd(num, den)).toBe(1);
      expect(den).toBeGreaterThan(1);
    } else if (p.subtopic === '비율을 소수로') {
      // 0.25 at the longest, never 0.3333…
      expect(String(p.correctAnswer)).toMatch(/^0\.\d{1,2}$/);
    } else {
      if (!Number.isInteger(p.correctAnswer)) throw new Error(`${p.question} → ${p.correctAnswer}`);
      expect(p.correctAnswer).toBeGreaterThan(0);
    }
    // No 0.30000000000000004 anywhere a child reads
    for (const text of [p.question, ...told(p)]) expect(text).not.toMatch(/\d\.\d{3}/);
  });
});

test('every calculation in a hint or an explanation is true', () => {
  each((p) => {
    // In a 비례식 the □ of the explanation is the answer
    const blank = ['비례식 활용', '비례식의 성질'].includes(p.subtopic)
      ? String(p.correctAnswer)
      : undefined;
    for (const text of told(p)) {
      const wrong = falseEquations(text, blank);
      if (wrong.length > 0) throw new Error(`${wrong[0]} in "${text}" (${p.question})`);
    }
  });
});

test('the 기준량 an explanation names is the one the question divides by', () => {
  each((p, difficulty) => {
    const n = numbersIn(p.question);
    const first = p.explanations[0].content;
    const all = p.explanations.map((e) => e.content).join('\n');
    if (p.subtopic === '비율을 분수로') {
      expect(first).toMatch(new RegExp(`오른쪽 ${n[1]}[이가] 기준량`));
      expect(first).toMatch(new RegExp(`왼쪽 ${n[0]}[은는] 비교하는 양`));
      expect(all).toContain(`${n[0]} ÷ ${n[1]} = ${n[0]}/${n[1]}`);
    } else if (p.subtopic === SPEED && difficulty !== 'hard') {
      expect(first).toContain(`걸린 시간 ${n[0]}시간이 기준량`);
      expect(all).toContain(`${n[1]} ÷ ${n[0]} = ${p.correctAnswer}`);
    } else if (p.subtopic === DENSITY && difficulty !== 'hard') {
      expect(first).toContain(`넓이 ${n[0]}km²가 기준량`);
      expect(all).toContain(`${n[1]} ÷ ${n[0]} = ${p.correctAnswer}`);
    } else if (p.subtopic === JUICE) {
      // Not the 탄산수 alone: the whole juice
      expect(first).toContain(`${n[0]} + ${n[1]} = ${n[0] + n[1]}mL`);
      expect(all).toContain(`주스 ${n[0] + n[1]}mL가 기준량, 딸기 시럽 ${n[0]}mL가 비교하는 양`);
    } else if (p.subtopic === '비로 나타내기' && difficulty !== 'easy') {
      const pair = readAsRatio(p.question.match(/^'(.+?)'/)?.[1] ?? '');
      expect(first).toMatch(new RegExp(`'${pair?.[1]}에 대한'.* ${pair?.[1]}[이가] 기준량`));
      expect(all).toContain(`(비교하는 양) : (기준량)으로 쓰면 ${pair?.[0]} : ${pair?.[1]}`);
    } else if (p.subtopic === '할인율' && difficulty === 'hard') {
      // The 정가, not the sale price
      expect(all).toContain(`정가 ${n[0]}원이 기준량이라서 비율은 ${n[0] - n[1]}/${n[0]}`);
    }
  });
});

test('a 비례식 keeps every term a two-digit number at most', () => {
  // Hard used to reach 15 × 9 = 135, as in "12 : 14 = 96 : □"
  each((p) => {
    if (p.subtopic !== '비례식의 성질') return;
    const terms = [...numbersIn(p.question), p.correctAnswer as number];
    expect(terms).toHaveLength(4);
    expect(Math.max(...terms)).toBeLessThan(100);
  });
});

test('a percent of 100 is never asked', () => {
  // "100의 75%는 얼마인가요?" only repeats the 75
  each((p) => {
    if (p.subtopic !== '백분율만큼 구하기') return;
    expect(numbersIn(p.question)[0]).not.toBe(100);
  });
});

test('explanations and hints speak plainly, a short line at a time', () => {
  each((p) => {
    for (const text of told(p)) {
      expect(text).not.toMatch(/입니다|습니다|합니다|됩니다|므로/);
      // A/B does not draw as a fraction
      expect(text).not.toMatch(/[A-Za-z]\/[A-Za-z]/);
    }
    for (const { content } of p.explanations) {
      for (const line of content.split('\n')) {
        if (line.length > 45) throw new Error(`${line.length} letters: ${line}`);
      }
    }
    // Enough steps to follow, few enough to read
    expect(p.explanations.length).toBeGreaterThanOrEqual(2);
    expect(p.explanations.length).toBeLessThanOrEqual(4);
  });
});

const UNITS: Record<string, string[]> = {
  할인율: ['원', '%'],
  '비례 관계와 가격': ['원'],
  비례배분: ['장'],
  '비례배분으로 전체 구하기': ['장'],
  '비례식 활용': ['g', 'mL', '개'],
  [JUICE]: ['%'],
  [SPEED]: ['km'],
  [DENSITY]: ['명'],
  '백분율 (%)': ['%'],
  '비율을 백분율로': ['%'],
  '남은 비율 (백분율)': ['%'],
  '두 수 비교하기 (몇 배)': ['배'],
};

test('the explanation ends on the answer with its unit', () => {
  each((p) => {
    const units = UNITS[p.subtopic];
    if (!units) return;
    const answer = formatAnswer(p);
    // 비례식 활용 ends on a check of the answer, so its unit is one step earlier
    const closing = p.explanations
      .slice(p.subtopic === '비례식 활용' ? -2 : -1)
      .map((e) => e.content)
      .join('\n');
    if (!units.some((unit) => closing.includes(`${answer}${unit}`))) {
      throw new Error(`no "${answer}${units[0]}" in "${closing}" (${p.question})`);
    }
  });
});

test('hints name the idea, not the finished calculation', () => {
  each((p, difficulty) => {
    if (p.subtopic === '비례식 활용') {
      // The 비례식 is for the child to set up
      expect(p.hint).not.toContain('=');
      expect(p.hint).toContain('□');
    }
    if (p.subtopic === '할인율') {
      const [price, second] = numbersIn(p.question);
      const discount = difficulty === 'hard' ? price - second : (price * second) / 100;
      expect(numbersIn(p.hint)).not.toContain(discount);
      expect(numbersIn(p.hint)).not.toContain(p.correctAnswer as number);
    }
    if (p.subtopic === '비로 나타내기') {
      // "에 대한" only where the question says it
      expect(p.hint.includes('에 대한')).toBe(p.question.includes('에 대한'));
    }
    if (p.subtopic === '남은 비율 (백분율)') expect(numbersIn(p.hint)).toEqual([100, 100]);
  });
});

test('a discount is worked out in halves and tenths', () => {
  each((p, difficulty) => {
    if (p.subtopic !== '할인율' || difficulty === 'hard') return;
    const [price, rate] = numbersIn(p.question);
    const work = p.explanations[1].content;
    if (rate === 50) expect(work).toContain(`${price} ÷ 2 = ${price / 2}원`);
    else if (rate === 25) expect(work).toContain(`${price / 2} ÷ 2 = ${price / 4}원`);
    else expect(work).toContain(`${price} ÷ 10 = ${price / 10}원`);
    // Never the one-line "7000 × 15/100 = 1050"
    expect(work).not.toContain('/100');
  });
});

test('names in a share-out are the ones the question uses', () => {
  each((p) => {
    if (!p.subtopic.startsWith('비례배분')) return;
    const friend = p.question.match(new RegExp(`${KID_CALL}와 (\\S+)가`))?.[1];
    const [r1, r2] = (p.question.match(/(\d+) : (\d+)의 비로/) ?? []).slice(1).map(Number);
    expect(p.explanations[0].content).toMatch(
      new RegExp(`${KID_CALL}는 ${r1}묶음, ${friend}는 ${r2}묶음을 가[져졌]`),
    );
  });
});

test('the lab opens on the ideas of the unit', async () => {
  const { RatiosLab } = await importLabs(() => import('../../components/Lab/RatiosLab'));
  const html = renderToStaticMarkup(createElement(RatiosLab));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  expect(html).toContain('핵심 개념');
  // The card comes before the guide of how to use the lab
  expect(html.indexOf('핵심 개념')).toBeLessThan(html.indexOf('실험 순서'));
  // 기준량 is the term after the colon, in the card and in the reading of the sliders' 2 : 3
  expect(html).toContain('뒤의 수 5가 기준량, 앞의 수 2가 비교하는 양');
  expect(html).toContain('앞의 2가 전항(비교하는 양), 뒤의 3이 후항(기준량)이에요.');
  // 2 + 3 = 5 묶음, and 30 cups shared out as 12 and 18
  // Each expression is held on one line by a span of its own, so read the words without the tags
  const said = html.replace(/<[^>]+>/g, '');
  expect(said).toContain('전체는 2 + 3 = 5묶음이에요. 30 ÷ 5 = 6, 1묶음은 6컵이에요.');
  expect(html).toContain('<span class="whitespace-nowrap">30 ÷ 5 = 6,</span>');
  expect(html).toContain('= 6 × 2 = 12컵');
  expect(html).toContain('= 6 × 3 = 18컵');
  expect(html).toContain('× 100 = 40%');
  // Which amount the others are measured against: the water in the ratio, the whole juice in the rate
  expect(said).toContain('탄산수 3컵을 기준으로 시럽 2컵을 비교한 비예요.');
  expect(said).toContain('이번에는 탄산수가 아니라 전체 주스 5컵이 기준량이에요.');
  expect(said).toContain('전체 주스 5컵이 기준량, 시럽 2컵이 비교하는 양이에요.');
});
