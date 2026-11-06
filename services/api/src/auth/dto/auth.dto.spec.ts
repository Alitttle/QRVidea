import { validate } from 'class-validator';
import { CompleteInformationDto } from './auth.dto';

describe('CompleteInformationDto', () => {
  it('should reject when email, company or name is missing', async () => {
    const dto = new CompleteInformationDto();
    const errors = await validate(dto);
    const props = errors.map((error) => error.property);

    expect(props).toContain('email');
    expect(props).toContain('company');
    expect(props).toContain('name');
  });

  it('should pass when email, company and name are all provided', async () => {
    const dto = new CompleteInformationDto();
    dto.email = 'tester@polyv.com';
    dto.company = 'ACME';
    dto.name = '张三';

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
