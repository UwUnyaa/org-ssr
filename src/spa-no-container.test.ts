/**
 * The SPA only activates on pages that have a #page-content container —
 * e.g. it must leave the dev server (and any other container-less page)
 * completely untouched. spa.ts decides this at import time, and jest gives
 * this file a fresh module registry and DOM, so the module is imported here
 * with no container present.
 */

beforeAll(async () => {
  document.head.innerHTML = '';
  document.body.innerHTML = '<a href="/page-two/">Go</a>';
  await import('./spa.ts');
});

afterEach(() => {
  delete (globalThis as { fetch?: unknown }).fetch;
});

const click = (target: Node): MouseEvent => {
  const event = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
};

/** Let pending promises settle, before asserting negatives. */
const flush = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

it('leaves link clicks to the browser', async () => {
  const fetchMock = jest.fn();
  (globalThis as { fetch?: unknown }).fetch = fetchMock;
  const anchor = document.querySelector('a')!;
  const event = click(anchor);
  await flush();

  expect(event.defaultPrevented).toBe(false);
  expect(fetchMock).not.toHaveBeenCalled();
});

it('leaves popstate events alone', async () => {
  const fetchMock = jest.fn();
  (globalThis as { fetch?: unknown }).fetch = fetchMock;
  window.dispatchEvent(new Event('popstate'));
  await flush();

  expect(fetchMock).not.toHaveBeenCalled();
});
