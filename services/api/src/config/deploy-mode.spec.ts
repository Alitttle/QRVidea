import { isPrivateDeploy, resolveDeployMode } from './deploy-mode';

describe('deploy-mode', () => {
  it('defaults to cloud when unset', () => {
    expect(resolveDeployMode({})).toBe('cloud');
    expect(isPrivateDeploy({})).toBe(false);
  });

  it('reads DEPLOY_MODE=private', () => {
    expect(resolveDeployMode({ DEPLOY_MODE: 'private' })).toBe('private');
    expect(isPrivateDeploy({ DEPLOY_MODE: 'private' })).toBe(true);
  });

  it('treats unknown values as cloud', () => {
    expect(resolveDeployMode({ DEPLOY_MODE: 'saas' })).toBe('cloud');
  });

  it('is case-insensitive', () => {
    expect(resolveDeployMode({ DEPLOY_MODE: 'PRIVATE' })).toBe('private');
  });
});
