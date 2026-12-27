import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LabConcept } from './LabConcept';

const render = (points: string[], example?: string) =>
  renderToStaticMarkup(createElement(LabConcept, { points, example }));

// What a child reads, with each stacked fraction written as [a/b]
const visible = (html: string) =>
  html
    .replace(/<span class="sr-only">[^<]*<\/span>/g, '')
    .replace(
      /<span class="px-0.5">([^<]*)<\/span><span class="px-0.5 border-t[^"]*">([^<]*)<\/span>/g,
      '[$1/$2]',
    )
    .replace(/<[^>]+>/g, '');

const items = (html: string) =>
  [...html.matchAll(/<li(?: [^>]*)?>(.*?)<\/li>/g)].map((m) => visible(m[1]));

const POINTS = [
  '약수는 어떤 수를 나누어떨어지게 하는 수예요.',
  '배수는 어떤 수를 1배, 2배, 3배… 한 수예요.',
];

test('the card is a region named by its "핵심 개념" heading', () => {
  const html = render(POINTS, '6의 약수: 1, 2, 3, 6');
  const labelledBy = html.match(/<section aria-labelledby="([^"]+)"/)?.[1];
  expect(labelledBy).toBeTruthy();
  const heading = html.match(/<h4 id="([^"]+)"[^>]*>(.*?)<\/h4>/);
  expect(heading?.[1]).toBe(labelledBy as string);
  expect(visible(heading?.[2] ?? '')).toBe('핵심 개념');
});

test('every point is a list item and the example follows the list', () => {
  const html = render(POINTS, '6의 약수: 1, 2, 3, 6');
  expect(html.match(/<ul/g)).toHaveLength(1);
  expect(items(html)).toEqual(POINTS);
  const afterList = html.slice(html.indexOf('</ul>'));
  expect(visible(afterList)).toBe('예6의 약수: 1, 2, 3, 6');
});

test('fractions in a point and in the example are drawn by MathText', () => {
  const html = render(['1/3은 전체를 3으로 나눈 것 중의 1이에요.'], '2와 1/4 = 9/4');
  expect(items(html)).toEqual(['[1/3]은 전체를 3으로 나눈 것 중의 1이에요.']);
  expect(visible(html.slice(html.indexOf('</ul>')))).toBe('예2[1/4] = [9/4]');
  // Read aloud as "3분의 1", not "1/3"
  expect(html).toContain('<span class="sr-only">3분의 1</span>');
  expect(visible(html)).not.toContain('1/3은');
});

test('one point, four points and a missing example all render', () => {
  const one = render(['각도는 두 변이 벌어진 정도예요.']);
  expect(items(one)).toHaveLength(1);
  expect(one).not.toContain('<p');
  expect(visible(one)).toBe('핵심 개념각도는 두 변이 벌어진 정도예요.');

  const four = ['하나예요.', '둘이에요.', '셋이에요.', '넷이에요.'];
  expect(items(render(four, '예시'))).toEqual(four);

  // An empty example is the same as none
  expect(render(POINTS, '')).not.toContain('<p');
});
