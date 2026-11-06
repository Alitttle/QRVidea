import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const packs = {
  zh_CN: {
    user_list: {
      add_user_dialog_title: '添加用户',
      add_user_label_phone: '手机号',
      add_user_placeholder_phone: '请输入11位手机号',
      add_user_btn_cancel: '取消',
      add_user_btn_confirm: '确定',
      add_user_rule_phone_required: '请输入手机号',
      add_user_rule_phone_digits: '手机号必须为11位数字',
      add_user_rule_phone_invalid: '请输入正确的11位手机号',
      add_user_toast_success: '添加用户成功'
    }
  },
  zh_TW: {
    user_list: {
      add_user_dialog_title: '新增用戶',
      add_user_label_phone: '手機號',
      add_user_placeholder_phone: '請輸入11位手機號',
      add_user_btn_cancel: '取消',
      add_user_btn_confirm: '確定',
      add_user_rule_phone_required: '請輸入手機號',
      add_user_rule_phone_digits: '手機號必須為11位數字',
      add_user_rule_phone_invalid: '請輸入正確的11位手機號',
      add_user_toast_success: '新增用戶成功'
    }
  },
  en_US: {
    user_list: {
      add_user_dialog_title: 'Add user',
      add_user_label_phone: 'Phone',
      add_user_placeholder_phone: 'Enter 11-digit phone number',
      add_user_btn_cancel: 'Cancel',
      add_user_btn_confirm: 'Confirm',
      add_user_rule_phone_required: 'Please enter phone number',
      add_user_rule_phone_digits: 'Phone number must be 11 digits',
      add_user_rule_phone_invalid: 'Please enter a valid 11-digit phone number',
      add_user_toast_success: 'User added successfully'
    }
  },
  ko_KR: {
    user_list: {
      add_user_dialog_title: '사용자 추가',
      add_user_label_phone: '휴대폰 번호',
      add_user_placeholder_phone: '11자리 휴대폰 번호를 입력하세요',
      add_user_btn_cancel: '취소',
      add_user_btn_confirm: '확인',
      add_user_rule_phone_required: '휴대폰 번호를 입력하세요',
      add_user_rule_phone_digits: '휴대폰 번호는 11자리 숫자여야 합니다',
      add_user_rule_phone_invalid: '올바른 11자리 휴대폰 번호를 입력하세요',
      add_user_toast_success: '사용자 추가 성공'
    }
  },
  ja_JP: {
    user_list: {
      add_user_dialog_title: 'ユーザー追加',
      add_user_label_phone: '電話番号',
      add_user_placeholder_phone: '11桁の電話番号を入力してください',
      add_user_btn_cancel: 'キャンセル',
      add_user_btn_confirm: '確定',
      add_user_rule_phone_required: '電話番号を入力してください',
      add_user_rule_phone_digits: '電話番号は11桁の数字である必要があります',
      add_user_rule_phone_invalid: '正しい11桁の電話番号を入力してください',
      add_user_toast_success: 'ユーザーを追加しました'
    }
  }
};

for (const locale of Object.keys(packs)) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  json.user_list = {
    ...(json.user_list ?? {}),
    ...packs[locale].user_list
  };
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged user_list add-user dialog locales.');
