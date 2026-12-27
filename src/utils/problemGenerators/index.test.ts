import { afterEach, beforeEach, expect, test } from 'bun:test';
import { drawAgainOnThrow, generateProblem, generateProblemStrict } from '.';

// Every redraw is logged; kept here so the test output stays quiet and the count can be checked
let logged: unknown[][] = [];
const consoleError = console.error;
const random = Math.random;

beforeEach(() => {
  logged = [];
  console.error = (...args: unknown[]) => {
    logged.push(args);
  };
});
afterEach(() => {
  console.error = consoleError;
  Math.random = random;
});

// A draw that throws the first `failures` times it is called
const flaky = (failures: number) => {
  const draw = Object.assign(
    () => {
      draw.calls++;
      if (draw.calls <= failures) throw new Error(`draw ${draw.calls} failed`);
      return `problem ${draw.calls}`;
    },
    { calls: 0 },
  );
  return draw;
};

// Every generator starts by picking something at random, so this makes the first draws throw
const breakRandom = (failures: number) => {
  let thrown = 0;
  Math.random = () => {
    if (thrown < failures) {
      thrown++;
      throw new Error(`generator failure ${thrown}`);
    }
    return random();
  };
  return () => thrown;
};

test('a draw that works is made once and nothing is logged', () => {
  const draw = flaky(0);
  expect(drawAgainOnThrow(draw)).toBe('problem 1');
  expect(draw.calls).toBe(1);
  expect(logged).toHaveLength(0);
});

test('a draw that fails a few times is made again until it works', () => {
  const draw = flaky(3);
  expect(drawAgainOnThrow(draw)).toBe('problem 4');
  expect(draw.calls).toBe(4);
  expect(logged).toHaveLength(3);
  expect(logged[0][1]).toEqual(new Error('draw 1 failed'));
});

test('the fifth redraw is the last chance', () => {
  const draw = flaky(5);
  expect(drawAgainOnThrow(draw)).toBe('problem 6');
  expect(draw.calls).toBe(6);
});

test('a draw that never works throws its last error', () => {
  const draw = flaky(Number.POSITIVE_INFINITY);
  expect(() => drawAgainOnThrow(draw)).toThrow('draw 6 failed');
  expect(draw.calls).toBe(6);
  expect(logged).toHaveLength(5);

  const twice = flaky(Number.POSITIVE_INFINITY);
  expect(() => drawAgainOnThrow(twice, 1)).toThrow('draw 2 failed');
});

test('generateProblem gives a problem after a generator threw a few times', () => {
  const thrown = breakRandom(3);
  const problem = generateProblem('factors', 'easy');
  expect(thrown()).toBe(3);
  expect(problem.topicId).toBe('factors');
  expect(problem.question).toBeTruthy();
  expect(logged).toHaveLength(3);
});

test('generateProblem throws when the generator fails every time', () => {
  const thrown = breakRandom(Number.POSITIVE_INFINITY);
  expect(() => generateProblem('factors', 'easy')).toThrow('generator failure 6');
  expect(thrown()).toBe(6);
});

test('generateProblemStrict throws at the first failure', () => {
  const thrown = breakRandom(1);
  expect(() => generateProblemStrict('factors', 'easy')).toThrow('generator failure 1');
  expect(thrown()).toBe(1);
  expect(logged).toHaveLength(0);

  // The same single failure is drawn over by generateProblem
  breakRandom(1);
  expect(generateProblem('factors', 'easy').topicId).toBe('factors');
});
