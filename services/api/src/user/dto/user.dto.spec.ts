import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateProfileDto } from './user.dto';

describe('UpdateProfileDto', () => {
  const base = {
    contactName: '张三',
  };

  it('passes when optional profile fields are empty (nullable DB columns)', async () => {
    const dto = plainToInstance(UpdateProfileDto, {
      ...base,
      orgName: '',
      contactPhone: '',
      industry: '',
      scale: '',
      website: '',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('fails when contactName is missing', async () => {
    const dto = plainToInstance(UpdateProfileDto, {
      orgName: '公司',
      website: 'https://example.com',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'contactName')).toBe(true);
  });

  it('passes when only required contactName is set', async () => {
    const dto = plainToInstance(UpdateProfileDto, {
      contactName: '李四',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
