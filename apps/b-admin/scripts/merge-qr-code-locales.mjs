import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const packs = {
  zh_CN: {
    qr_code_dialog: {
      style_title: '样式选择',
      color_title: '颜色选择',
      foreground_color: '前景色',
      background_color: '背景色',
      icon_title: '设置图标',
      text_title: '添加文字',
      text_placeholder: '文字标题',
      save: '保存二维码',
      save_large: '保存二维码大图',
      toast_save_failed: '保存二维码失败',
      download_filename: 'custom-qr-code-with-text.png'
    }
  },
  zh_TW: {
    qr_code_dialog: {
      style_title: '樣式選擇',
      color_title: '顏色選擇',
      foreground_color: '前景色',
      background_color: '背景色',
      icon_title: '設定圖示',
      text_title: '新增文字',
      text_placeholder: '文字標題',
      save: '儲存二維碼',
      save_large: '儲存二維碼大圖',
      toast_save_failed: '儲存二維碼失敗',
      download_filename: 'custom-qr-code-with-text.png'
    }
  },
  en_US: {
    qr_code_dialog: {
      style_title: 'Style',
      color_title: 'Color',
      foreground_color: 'Foreground',
      background_color: 'Background',
      icon_title: 'Icon',
      text_title: 'Text',
      text_placeholder: 'Text title',
      save: 'Save QR code',
      save_large: 'Save large QR code',
      toast_save_failed: 'Failed to save QR code',
      download_filename: 'custom-qr-code-with-text.png'
    }
  },
  ko_KR: {
    qr_code_dialog: {
      style_title: '스타일 선택',
      color_title: '색상 선택',
      foreground_color: '전경색',
      background_color: '배경색',
      icon_title: '아이콘 설정',
      text_title: '텍스트 추가',
      text_placeholder: '텍스트 제목',
      save: 'QR 코드 저장',
      save_large: '큰 QR 코드 저장',
      toast_save_failed: 'QR 코드 저장에 실패했습니다',
      download_filename: 'custom-qr-code-with-text.png'
    }
  },
  ja_JP: {
    qr_code_dialog: {
      style_title: 'スタイル選択',
      color_title: 'カラー選択',
      foreground_color: '前景色',
      background_color: '背景色',
      icon_title: 'アイコン設定',
      text_title: '文字追加',
      text_placeholder: '文字タイトル',
      save: 'QRコードを保存',
      save_large: 'QRコード大画像を保存',
      toast_save_failed: 'QRコードの保存に失敗しました',
      download_filename: 'custom-qr-code-with-text.png'
    }
  }
};

for (const locale of Object.keys(packs)) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  json.qr_code_dialog = packs[locale].qr_code_dialog;
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged qr_code_dialog locales.');
