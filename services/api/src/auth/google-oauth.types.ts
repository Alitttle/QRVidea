import { User } from '../user/entity/user.entity';

export type GoogleOauthSessionUser = {
  user: User;
  isNew: boolean;
};
