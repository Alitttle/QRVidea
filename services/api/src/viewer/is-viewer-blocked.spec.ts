import { In } from 'typeorm';
import { isViewerBlockedForMerchant } from './is-viewer-blocked';
import { Viewer } from './entity/viewer.entity';
import { ViewerToUser } from './entity/viewer-to-user.entity';

describe('isViewerBlockedForMerchant', () => {
  const manager = {
    findOne: jest.fn(),
    find: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns false when userId or viewerId is missing', async () => {
    expect(
      await isViewerBlockedForMerchant(manager as never, {
        userId: '',
        viewerId: 'v1',
      }),
    ).toBe(false);
    expect(manager.findOne).not.toHaveBeenCalled();
  });

  it('returns true when the viewer-to-user row is blocked', async () => {
    manager.findOne.mockResolvedValueOnce({ isBlocked: true });

    expect(
      await isViewerBlockedForMerchant(manager as never, {
        userId: 'user-1',
        viewerId: 'v1',
      }),
    ).toBe(true);
    expect(manager.findOne).toHaveBeenCalledTimes(1);
    expect(manager.find).not.toHaveBeenCalled();
  });

  it('returns true when another viewer with the same phone is blocked', async () => {
    manager.findOne
      .mockResolvedValueOnce({ isBlocked: false })
      .mockResolvedValueOnce({ isBlocked: true });
    manager.find.mockResolvedValueOnce([
      { id: 'imported-viewer' },
      { id: 'wechat-guest' },
    ]);

    expect(
      await isViewerBlockedForMerchant(manager as never, {
        userId: 'user-1',
        viewerId: 'wechat-guest',
        phone: '13800138000',
      }),
    ).toBe(true);
    expect(manager.find).toHaveBeenCalledWith(Viewer, {
      where: { phone: '13800138000' },
      select: { id: true },
    });
    expect(manager.findOne).toHaveBeenNthCalledWith(2, ViewerToUser, {
      where: {
        userId: 'user-1',
        viewerId: In(['imported-viewer']),
        isBlocked: true,
      },
    });
  });

  it('loads phone from viewer when not passed', async () => {
    manager.findOne
      .mockResolvedValueOnce({ isBlocked: false })
      .mockResolvedValueOnce({ id: 'v1', phone: '13900001111' });
    manager.find.mockResolvedValueOnce([{ id: 'v1' }]);

    expect(
      await isViewerBlockedForMerchant(manager as never, {
        userId: 'user-1',
        viewerId: 'v1',
      }),
    ).toBe(false);
    expect(manager.findOne).toHaveBeenNthCalledWith(2, Viewer, {
      where: { id: 'v1' },
      select: { id: true, phone: true },
    });
  });
});
