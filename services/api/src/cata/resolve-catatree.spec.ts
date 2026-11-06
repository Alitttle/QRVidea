import { CataEntityFactory } from './entity/cata.entity';
import {
  fallbackCatatree,
  resolveCatatreeForCataid,
} from './resolve-catatree';

jest.mock('./entity/cata.entity', () => ({
  CataEntityFactory: {
    getRepository: jest.fn(),
  },
}));

describe('resolveCatatreeForCataid', () => {
  const findOne = jest.fn();

  beforeEach(() => {
    findOne.mockReset();
    (CataEntityFactory.getRepository as jest.Mock).mockReturnValue({
      findOne,
    });
  });

  it('fallbackCatatree uses 1 for root and missing ids', () => {
    expect(fallbackCatatree(1)).toBe('1');
    expect(fallbackCatatree('1')).toBe('1');
    expect(fallbackCatatree(undefined)).toBe('1');
    expect(fallbackCatatree(101)).toBe('1,101');
  });

  it('returns 1 without querying when cataid is root', async () => {
    await expect(resolveCatatreeForCataid('u1', '1')).resolves.toBe('1');
    expect(CataEntityFactory.getRepository).not.toHaveBeenCalled();
  });

  it('uses catatree from category row', async () => {
    findOne.mockResolvedValue({ catatree: '1,101,103' });
    await expect(resolveCatatreeForCataid('u1', 103)).resolves.toBe(
      '1,101,103',
    );
    expect(CataEntityFactory.getRepository).toHaveBeenCalledWith('u1');
    expect(findOne).toHaveBeenCalledWith({
      select: { catatree: true },
      where: { cataid: 103 },
    });
  });

  it('falls back to 1,{cataid} when category row is missing', async () => {
    findOne.mockResolvedValue(null);
    await expect(resolveCatatreeForCataid('u1', '99')).resolves.toBe('1,99');
  });
});
