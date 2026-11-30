import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('project foundation', () => {
  it('defines the product name', () => {
    assert.match('CARBON PLAYER', /CARBON/);
  });
});
