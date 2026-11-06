import { i18n } from '@/intl/i18n';
import { checkPasswd } from '@/utils/utils';

export const formRules = {
  // 手机号校验
  phone: [
    {
      validator: (rule, value, callback) => {
        if (value && !/^(\+?0?86-?)?1[3-9]\d{9}$/.test(value)) {
          callback(new Error(i18n.t('a3c61cf0ccdd8742')));
        } else {
          callback();
        }
      }
    }
  ],
  // 频道密码 & 角色管理密码  账号密码验证规则
  password: (passwdType) => {
    return [
      { type: 'string', message: i18n.t('e93cb6cc8d5978ed'), required: true },
      {
        validator: (rule, value, callback) => {
          if (!checkPasswd(value, passwdType)) {
            if (passwdType) {
              callback(new Error(i18n.t('ffab0ca5c247a053')));
            } else {
              callback(new Error(i18n.t('0e922535d74f3fb7')));
            }
          } else {
            callback();
          }
        }
      }
    ];
  },

  // 链接地址校验
  urlRules: [
    {
      validator: (rule, value, callback) => {
        const err = i18n.t('497cab3c5196005e');
        if (!value) callback(err);
        else if (
          /^(http[s]?:\/\/){1}([0-9A-Za-z-.@:%_+~#=]+)+(\/(.)*)?(\?(.)*)?/.test(
            value
          )
        )
          callback();
        else callback(err);
      }
    }
  ],

  // 广告链接地址校验，有ftp
  advertUrlRules: [
    {
      validator: (rule, value, callback) => {
        const err = i18n.t('bbc802231e05892e');
        if (!value) callback(err);
        else if (
          /^((ht|f)tp[s]?:\/\/){1}([0-9A-Za-z-.@:%_+~#=]+)+(\/(.)*)?(\?(.)*)?/.test(
            value
          )
        )
          callback();
        else callback(err);
      }
    }
  ],

  email: [
    { type: 'email', message: i18n.t('ea6fe5be9c9c7936'), required: true }
  ]

  // ***验证规则
};
