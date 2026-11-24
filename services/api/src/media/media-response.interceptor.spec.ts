import { lastValueFrom, of } from 'rxjs';
import config from '../config';
import { MediaResponseInterceptor } from './media-response.interceptor';

describe('private media response boundary', () => {
  const media = {
    restoreStoredUrls: jest.fn(),
    protectData: jest.fn(),
    publicContext: jest.fn(),
  };
  const interceptor = new MediaResponseInterceptor(media as any);
  const original = config.deployMode;
  const run = (req: any, data: any = { cover: 'raw' }) => {
    const response = { setHeader: jest.fn() };
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ path: '/material/list', params: {}, ...req }),
        getResponse: () => response,
      }),
    };
    return {
      value: lastValueFrom(
        interceptor.intercept(context as any, { handle: () => of(data) }),
      ),
      response,
    };
  };
  beforeEach(() => {
    config.deployMode = 'private';
    jest.clearAllMocks();
    media.protectData.mockReturnValue({ cover: 'protected' });
    media.restoreStoredUrls.mockReturnValue({ cover: 'stable' });
  });
  afterAll(() => {
    config.deployMode = original;
  });
  it('gives a child account the owning account preview scope and disables caching', async () => {
    const { value, response } = run({
      method: 'GET',
      user: { userid: 'child', ccUserId: 'owner' },
    });
    expect(await value).toEqual({ cover: 'protected' });
    expect(media.protectData).toHaveBeenCalledWith(
      { cover: 'raw' },
      { kind: 'asset-preview', owner: 'owner', id: 'owner' },
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'private, no-store',
    );
  });
  it('normalizes owned URLs before a mutation handler reads its body', async () => {
    const req: any = {
      method: 'POST',
      user: { userid: 'owner' },
      body: { cover: 'ticket' },
      params: {},
      path: '/custom-page/update',
    };
    const context = { switchToHttp: () => ({ getRequest: () => req }) };
    const next = {
      handle: jest.fn(() => {
        expect(req.body).toEqual({ cover: 'stable' });
        return of('saved');
      }),
    };
    expect(
      await lastValueFrom(interceptor.intercept(context as any, next)),
    ).toBe('saved');
    expect(media.restoreStoredUrls).toHaveBeenCalledWith({ cover: 'ticket' }, [
      'owner',
    ]);
  });
  it.each([
    ['album', '/album/share/a1', { albumId: 'a1' }, 'a1'],
    ['column', '/video-column/detail/c1', { rid: 'c1' }, 'c1'],
  ])(
    'checks published %s state before protecting public covers',
    async (kind, path, params, id) => {
      const grant = { kind, owner: 'owner', id };
      media.publicContext.mockResolvedValue(grant);
      expect(await run({ method: 'GET', path, params }).value).toEqual({
        cover: 'protected',
      });
      expect(media.publicContext).toHaveBeenCalledWith(kind, id);
      expect(media.protectData).toHaveBeenCalledWith({ cover: 'raw' }, grant);
    },
  );
  it('does not alter upload credentials or cloud responses', async () => {
    expect(
      await run({
        method: 'GET',
        path: '/cos/get-upload-credential',
        user: { userid: 'owner' },
      }).value,
    ).toEqual({ cover: 'raw' });
    config.deployMode = 'cloud';
    expect(
      await run({ method: 'GET', user: { userid: 'owner' } }).value,
    ).toEqual({ cover: 'raw' });
    expect(media.protectData).not.toHaveBeenCalled();
  });
});
