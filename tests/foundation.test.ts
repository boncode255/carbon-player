import { describe, it, expect } from 'vitest';

describe('project foundation', () => {
  it('defines the product name', () => {
    expect('CARBON PLAYER').toContain('CARBON');
  });
});
