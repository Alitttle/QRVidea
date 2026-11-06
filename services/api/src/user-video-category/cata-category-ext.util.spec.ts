import {
  CUPLAYER_CATEGORY_EXT_KEY,
  buildCuplayerCategoryExtForCreate,
  extractCuplayerCategoryFromExt,
  mergeCuplayerCategoryExt,
} from './cata-category-ext.util';

describe('cata-category-ext.util', () => {
  it('buildCuplayerCategoryExtForCreate returns undefined when empty', () => {
    expect(buildCuplayerCategoryExtForCreate()).toBeUndefined();
    expect(buildCuplayerCategoryExtForCreate('', '')).toBeUndefined();
  });

  it('merge preserves unrelated ext keys', () => {
    const existing = JSON.stringify({
      legacy: 1,
      [CUPLAYER_CATEGORY_EXT_KEY]: { coverImageUrl: 'https://a' },
    });
    const next = mergeCuplayerCategoryExt(existing, {
      description: 'hello',
    });
    expect(next).toContain('"legacy":1');
    expect(next).toContain('"description":"hello"');
  });

  it('merge null clears cover and returns null when box empty', () => {
    const base = JSON.stringify({
      [CUPLAYER_CATEGORY_EXT_KEY]: { coverImageUrl: 'https://a' },
    });
    expect(mergeCuplayerCategoryExt(base, { coverImageUrl: null })).toBeNull();
  });

  it('extract reads nested fields', () => {
    const ext = JSON.stringify({
      [CUPLAYER_CATEGORY_EXT_KEY]: {
        coverImageUrl: 'https://c',
        description: 'd',
      },
    });
    expect(extractCuplayerCategoryFromExt(ext)).toEqual({
      coverImageUrl: 'https://c',
      description: 'd',
    });
  });
});
