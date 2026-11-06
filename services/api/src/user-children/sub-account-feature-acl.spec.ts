import { ChildUserLevel } from '../common/type';
import { UserForToken } from '../types/request';
import {
  assertMainAccountForSubAccountAdmin,
  canManageCustomPageOrColumn,
} from './sub-account-feature-acl';

function mainUser(): UserForToken {
  return {
    userid: 'u1',
    ccUserId: 'cc1',
    username: 'main',
    email: 'main@test.com',
    name: 'main',
    isAdministrator: true,
    webDomain: '',
    jwtType: 'manage',
  };
}

function child(level: ChildUserLevel): UserForToken {
  return {
    ...mainUser(),
    childuserid: 'child1',
    childEmail: 'c@test.com',
    userlevel: String(level),
  };
}

describe('sub-account-feature-acl', () => {
  it('main account can write and delete custom-page/column', () => {
    expect(canManageCustomPageOrColumn(mainUser())).toEqual({
      allowWrite: true,
      allowDelete: true,
    });
  });

  it('operator can write but not delete', () => {
    expect(canManageCustomPageOrColumn(child(ChildUserLevel.OPERATOR))).toEqual(
      {
        allowWrite: true,
        allowDelete: false,
      },
    );
  });

  it('admin child cannot write custom-page/column', () => {
    const r = canManageCustomPageOrColumn(
      child(ChildUserLevel.ADMINISTRATOR),
    );
    expect(r.allowWrite).toBe(false);
    expect(r.allowDelete).toBe(false);
  });

  it('editor child cannot write', () => {
    expect(
      canManageCustomPageOrColumn(child(ChildUserLevel.EDITOR)).allowWrite,
    ).toBe(false);
  });

  it('child cannot manage sub-accounts', () => {
    expect(assertMainAccountForSubAccountAdmin(child(ChildUserLevel.OPERATOR)))
      .toBeTruthy();
    expect(assertMainAccountForSubAccountAdmin(mainUser())).toBeNull();
  });
});
