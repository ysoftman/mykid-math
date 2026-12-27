import { expect, test } from 'bun:test';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GAME_ASSETS } from '../utils/gameAssets';
import { ErrorBoundary, ErrorCard } from './ErrorBoundary';

const child = createElement('p', null, '문제 화면');
const text = (html: string) => html.replace(/<[^>]+>/g, '');

// A boundary that is not mounted: setState is stood in for, so a press on the button can be followed
const unmounted = (resetKey?: string) => {
  const boundary = new ErrorBoundary({ resetKey, children: child });
  boundary.setState = (patch) => {
    boundary.state = { ...boundary.state, ...(patch as object) };
  };
  return boundary;
};
const fail = (boundary: ErrorBoundary) => {
  boundary.state = { ...boundary.state, ...ErrorBoundary.getDerivedStateFromError() };
};

test('children are drawn as they are while nothing fails', () => {
  const html = renderToStaticMarkup(createElement(ErrorBoundary, { resetKey: 'quiz' }, child));
  expect(html).toBe('<p>문제 화면</p>');
});

test('the card tells a child what happened in plain Korean and offers one button', () => {
  const html = renderToStaticMarkup(createElement(ErrorCard, { onRetry: () => {} }));
  expect(html).toContain('role="alert"');
  expect(text(html)).toContain('화면을 불러오다 문제가 생겼어요');
  expect(html.match(/<button/g)).toHaveLength(1);
  expect(html).toMatch(/<button type="button"[^>]*>.*다시 시도<\/button>/);
  expect(html).toContain(`src="${GAME_ASSETS.uiRedo}"`);
  // No English error wording, and nothing frightening
  expect(text(html)).not.toMatch(/[A-Za-z]|오류|에러|실패|고장/);
});

test('a failed boundary draws the card, and "다시 시도" draws the children again', () => {
  const boundary = unmounted();
  expect(boundary.render()).toBe(child);

  fail(boundary);
  const card = boundary.render() as ReactElement<{ onRetry: () => void }>;
  expect(card.type).toBe(ErrorCard);

  card.props.onRetry();
  expect(boundary.render()).toBe(child);

  // Failing again after a retry shows the same card again
  fail(boundary);
  expect((boundary.render() as ReactElement).type).toBe(ErrorCard);
});

test('a new resetKey clears the failure and the same one keeps it', () => {
  const failed = { failed: true, resetKey: 'quiz:factors' };
  expect(
    ErrorBoundary.getDerivedStateFromProps({ resetKey: 'quiz:factors', children: child }, failed),
  ).toBeNull();
  expect(
    ErrorBoundary.getDerivedStateFromProps({ resetKey: 'lab:factors', children: child }, failed),
  ).toEqual({
    failed: false,
    resetKey: 'lab:factors',
  });
  // Without a resetKey the failure stays until "다시 시도"
  expect(ErrorBoundary.getDerivedStateFromProps({ children: child }, { failed: true })).toBeNull();
});

test('the exception is written to the console', () => {
  const original = console.error;
  const logged: unknown[][] = [];
  console.error = (...args: unknown[]) => {
    logged.push(args);
  };
  try {
    const error = new Error('boom');
    unmounted().componentDidCatch(error, { componentStack: '\n    at QuizRunner' });
    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain(error);
  } finally {
    console.error = original;
  }
});
