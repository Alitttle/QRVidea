import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('MaterialController tag/group responses', () => {
  const controllerSrc = readFileSync(
    join(__dirname, 'material.controller.ts'),
    'utf8',
  );

  it('uses portResult envelopes instead of raw { code } objects', () => {
    expect(controllerSrc).not.toMatch(/return\s*\{\s*code:\s*(200|500)/);
    expect(controllerSrc).toMatch(/portResult\.success\('', result\)/);
  });
});
