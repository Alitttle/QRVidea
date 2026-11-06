import { NotFoundException } from '@nestjs/common';
import { GoogleAuthGuard } from './google-auth.guard';
import config from '../config';

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    deployMode: 'cloud',
  },
}));

describe('GoogleAuthGuard', () => {
  const guard = new GoogleAuthGuard();

  it('throws NotFoundException in private mode before OAuth redirect', async () => {
    (config as { deployMode: string }).deployMode = 'private';
    await expect(
      guard.canActivate({} as never),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
