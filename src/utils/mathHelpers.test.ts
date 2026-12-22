import { expect, test } from 'bun:test';
import { copula, josa, steps } from './mathHelpers';

test('particles follow how a number, a fraction or a word is read', () => {
  // 영 일 이 삼 사 오 육 칠 팔 구
  const read = ['0과', '1과', '2와', '3과', '4와', '5와', '6과', '7과', '8과', '9와'];
  expect(read.map((_, n) => josa(n, '과'))).toEqual(read);
  expect([3, 7, 10, 4].map((n) => josa(n, '으로'))).toEqual(['3으로', '7로', '10으로', '4로']);
  expect(josa(0.25, '을')).toBe('0.25를');
  // 4분의 3, 3분의 2
  expect([josa('3/4', '은'), josa('2/3', '은')]).toEqual(['3/4은', '2/3는']);
  expect([josa('정사각형', '이'), josa('마름모', '이')]).toEqual(['정사각형이', '마름모가']);
  expect(['공', '구슬', '바구니'].map((word) => josa(word, '으로'))).toEqual([
    '공으로',
    '구슬로',
    '바구니로',
  ]);
  // The word decides, not the number before it
  expect([josa('4명', '을'), josa('3개', '을')]).toEqual(['4명을', '3개를']);
  expect(['30°', '12cm', '□'].map((text) => josa(text, '은'))).toEqual(['30°는', '12cm는', '□는']);
});

test('copula gives only the ending', () => {
  expect([13, 0.16, '3/4', '3명'].map(copula)).toEqual(Array(4).fill('이에요'));
  expect([12, 0.24, '2/3', '3개', '13cm'].map(copula)).toEqual(Array(5).fill('예요'));
});

test('steps numbers the titles after leaving out the ones that do not apply', () => {
  expect(steps(['통분하기', '3/6'], false, ['더하기', '5/6'])).toEqual([
    { title: '1단계: 통분하기', content: '3/6' },
    { title: '2단계: 더하기', content: '5/6' },
  ]);
});
