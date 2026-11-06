import { readFileSync } from 'fs';
import { join } from 'path';

describe('seed-packagetype-mexico', () => {
  const sql = readFileSync(
    join(__dirname, '../../scripts/seed-packagetype-mexico.sql'),
    'utf8',
  );

  it('sets free packagetype 49 validity to 7 days (datetype=1)', () => {
    const row = sql.split('\n').find((line) => line.trim().startsWith('(49,'));
    expect(row).toBeDefined();
    expect(row).toMatch(/5368709120,\s*7,\s*1,\s*0\)/);
    expect(row).toMatch(/有效期7天/);
    expect(row).not.toMatch(/有效期5年/);
  });
});
