import { ChildUserLevel } from '../common/type';
import {
  childLevelFromLoginPayload,
  isChildLevelDeniedAdminLogin,
  isChildRestrictedToOwnVideos,
} from './child-login-acl';

describe('child-login-acl', () => {
  it('denies uploader / classifier / maintainer / distributor', () => {
    expect(isChildLevelDeniedAdminLogin(ChildUserLevel.UPLOADER)).toBe(true);
    expect(isChildLevelDeniedAdminLogin(ChildUserLevel.CLASSFIER)).toBe(true);
    expect(isChildLevelDeniedAdminLogin(ChildUserLevel.MAINTAINER)).toBe(true);
    expect(isChildLevelDeniedAdminLogin(ChildUserLevel.DISTRIBUTOR)).toBe(
      true,
    );
    expect(isChildLevelDeniedAdminLogin('3')).toBe(true);
  });

  it('allows editor / operator / administrator', () => {
    expect(isChildLevelDeniedAdminLogin(ChildUserLevel.EDITOR)).toBe(false);
    expect(isChildLevelDeniedAdminLogin(ChildUserLevel.OPERATOR)).toBe(false);
    expect(isChildLevelDeniedAdminLogin(ChildUserLevel.ADMINISTRATOR)).toBe(
      false,
    );
  });

  it('reads role from userlevel/grade, never from message copy', () => {
    expect(childLevelFromLoginPayload({ userlevel: 3 })).toBe(3);
    expect(childLevelFromLoginPayload({ grade: '4' })).toBe('4');
    expect(
      childLevelFromLoginPayload({
        userlevel: '7',
        grade: '1',
      }),
    ).toBe('7');
    expect(
      childLevelFromLoginPayload({
        userlevel: ['3'],
      }),
    ).toBeUndefined();
    expect(childLevelFromLoginPayload({})).toBeUndefined();
    expect(childLevelFromLoginPayload(null)).toBeUndefined();
  });

  it('treats viewAllVideosEnabled=N as own-videos-only', () => {
    expect(isChildRestrictedToOwnVideos('N')).toBe(true);
    expect(isChildRestrictedToOwnVideos('Y')).toBe(false);
    expect(isChildRestrictedToOwnVideos(undefined)).toBe(false);
    expect(isChildRestrictedToOwnVideos(null)).toBe(false);
  });
});
