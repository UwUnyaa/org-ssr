/**
 * The page the SPA currently has in its #page-content container — its
 * "current page". visit() and restore() update it exactly when they swap new
 * content into the container, so it always names the page the container is
 * showing.
 *
 * The popstate listener compares a back/forward (or fragment) traversal
 * against it to tell a same-page traversal — the browser has already scrolled
 * to the target, so the SPA leaves it to the browser — from a cross-page one,
 * which must re-render the new page.
 *
 * It lives in its own module so the test suite can stand in for it
 * (jest.mock) and control which page counts as "current" between scenarios. A
 * browser never needs to reset it by hand: its only writers (visit, restore)
 * run precisely when the container changes, so it always matches the page in
 * the container.
 */

let currentPage = location.href;

/** Set the current page to the one whose content is now in the container. */
export const setCurrentPage = (url: string): void => {
  currentPage = url;
};

/** The current page: the one whose content is in the container. */
export const getCurrentPage = (): string => currentPage;
