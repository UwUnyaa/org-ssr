'use strict';

/**
 * Stub for .org page modules. In the real build, orga (a Rollup plugin)
 * compiles each .org file into a React component that takes the shared
 * component map. For tests, a component that just renders its children is
 * enough; tests that need a specific shape can `jest.mock` a real page.
 */
const React = require('react');

const OrgPageStub = ({ children }) =>
  React.createElement('div', { 'data-org-stub': true }, children);

module.exports = OrgPageStub;
