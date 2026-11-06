import { getMetadataArgsStorage } from 'typeorm';
import { VideoColumnAccessPermission } from './video-column-access-permission.entity';

describe('VideoColumnAccessPermission', () => {
  it('value 不建 vtag 外键，指定观众和手机号也能写入', () => {
    const relation = getMetadataArgsStorage().relations.find(
      (item) =>
        item.target === VideoColumnAccessPermission &&
        item.propertyName === 'vtag',
    );

    expect(relation?.options.createForeignKeyConstraints).toBe(false);
  });
});
