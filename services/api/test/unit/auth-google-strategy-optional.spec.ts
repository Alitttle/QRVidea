import * as fs from 'fs';
import * as path from 'path';

describe('AuthModule GoogleStrategy optional registration', () => {
  const root = path.join(__dirname, '../..');

  it('only registers GoogleStrategy when clientId is set', () => {
    const src = fs.readFileSync(
      path.join(root, 'src/auth/auth.module.ts'),
      'utf8',
    );
    expect(src).toMatch(
      /config\.googleConfig\?\.clientId\s*\?\s*\[\s*GoogleStrategy\s*\]\s*:\s*\[\s*\]/,
    );
  });

  it('private overlay clears Google OAuth client credentials', () => {
    const src = fs.readFileSync(
      path.join(root, 'src/config/private.ts'),
      'utf8',
    );
    expect(src).toMatch(/googleConfig:\s*\{[\s\S]*clientId:\s*''/);
  });
});
