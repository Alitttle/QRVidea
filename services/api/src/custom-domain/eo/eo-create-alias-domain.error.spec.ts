import { HttpStatus } from '@nestjs/common';
import {
  CustomDomainErrorCode,
  mapEoCreateAliasDomainError,
} from './eo-create-alias-domain.error';

describe('mapEoCreateAliasDomainError', () => {
  it('maps duplicate name to conflict occupied code', () => {
    const mapped = mapEoCreateAliasDomainError({
      Code: 'ResourceInUse.DuplicateName',
      Message: 'duplicate',
    });
    expect(mapped.httpStatus).toBe(HttpStatus.CONFLICT);
    expect(mapped.code).toBe(CustomDomainErrorCode.EO_DUPLICATE_NAME);
  });

  it('maps domain no icp code', () => {
    const mapped = mapEoCreateAliasDomainError({
      Code: 'OperationDenied.DomainNoICP',
      Message: 'no icp',
    });
    expect(mapped.code).toBe(CustomDomainErrorCode.EO_DOMAIN_NO_ICP);
  });

  it('maps invalid alias domain name code', () => {
    const mapped = mapEoCreateAliasDomainError({
      Code: 'InvalidParameterValue.InvalidAliasDomainName',
      Message: 'invalid',
    });
    expect(mapped.code).toBe(CustomDomainErrorCode.EO_INVALID_ALIAS_NAME);
  });

  it('falls back to generic code with EO message', () => {
    const mapped = mapEoCreateAliasDomainError({
      Code: 'UnknownError',
      Message: 'something wrong',
    });
    expect(mapped.code).toBe(CustomDomainErrorCode.EO_GENERIC);
    expect(mapped.messageZh).toBe('something wrong');
  });
});
