/**
 * Patch tab / bracket_prefix labels in non-zh_CN preset packs (preset HTML stays zh_CN-sourced).
 * Run after extract-custom-page-preset-locale-packs.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PACK_DIR = path.join(
  ROOT,
  'src/intl/locales/custom_page_presets/packs'
);

const LABELS = {
  en_US: {
    title: 'Title',
    content: 'Body',
    image: 'Images',
    route: 'Navigation',
    bottomNav: 'Bottom nav',
    line: 'Dividers',
    video: 'Video',
    column: 'Column',
    category: 'Categories',
    formCollection: 'Forms',
    qrcode: 'QR code'
  },
  zh_TW: {
    title: '標題',
    content: '正文',
    image: '圖片',
    route: '導航',
    bottomNav: '底部導航',
    line: '分割線',
    video: '影片',
    column: '專欄',
    category: '分類',
    formCollection: '資訊收集',
    qrcode: '二維碼'
  },
  ko_KR: {
    title: '제목',
    content: '본문',
    image: '이미지',
    route: '내비게이션',
    bottomNav: '하단 내비',
    line: '구분선',
    video: '동영상',
    column: '칼럼',
    category: '분류',
    formCollection: '정보 수집',
    qrcode: 'QR 코드'
  },
  ja_JP: {
    title: 'タイトル',
    content: '本文',
    image: '画像',
    route: 'ナビ',
    bottomNav: '下部ナビ',
    line: '区切り線',
    video: '動画',
    column: 'コラム',
    category: '分類',
    formCollection: 'フォーム',
    qrcode: 'QRコード'
  }
};

for (const [loc, tabs] of Object.entries(LABELS)) {
  const p = path.join(PACK_DIR, `${loc}.json`);
  const pack = JSON.parse(fs.readFileSync(p, 'utf8'));
  pack.custom_page_presets.tabs = { ...tabs };
  pack.custom_page_presets.bracket_prefix = { ...tabs };
  fs.writeFileSync(p, JSON.stringify(pack, null, 2), 'utf8');
  console.log('patched', loc);
}
