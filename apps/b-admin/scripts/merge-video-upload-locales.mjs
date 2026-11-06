import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const packs = {
  zh_CN: {
    video_upload: {
      page_title: '视频上传',
      label_video_directory: '视频目录：',
      btn_clear: '清空',
      label_courseware_opt: '课件优化：',
      radio_off: '关闭',
      radio_on: '开启',
      link_explain: '说明',
      label_watermark: '视频水印：',
      link_go_settings: '去设置',
      no_watermark: '不压水印',
      watermark_preview_alt: '水印预览',
      warning_text:
        '严禁上传涉及色情、暴力、黄赌毒等违反国家法律法规的内容，或侵犯他人版权和涉及政治相关的内容。如有违反，我们有权封停账号并向有关部门举报。',
      tip1: '1. 视频文件的大小不能超过2GB。',
      tip2_before_link:
        '2. 视频上传后，系统会根据源视频码率进行转码。具体转码规则请参考',
      tip2_link: '点播转码规则',
      tip2_after: '。',
      tip3:
        '3. 视频编码后，系统会对视频进行审核，审核时间为10分钟，审核通过后才可以播放。',
      section_upload_list: '上传列表',
      col_name: '视频名称',
      col_format: '视频格式',
      col_size: '视频大小',
      col_category: '视频目录',
      col_progress: '上传进度',
      col_actions: '操作',
      pause_all: '全部暂停',
      cancel_all: '全部取消',
      btn_pause: '暂停',
      btn_resume: '继续',
      btn_cancel: '取消',
      btn_edit: '编辑',
      dialog_select_dir: '选择目录',
      default_category: '默认分类',
      drag_hint: '拖拽文件到这里上传 或',
      select_file: '选择文件',
      watermark_pos_tl: '左上角',
      watermark_pos_tr: '右上角',
      watermark_pos_bl: '左下角',
      watermark_pos_br: '右下角',
      watermark_desc: '压图片水印(位于视频的{position})',
      progress_completed: '已完成'
    }
  },
  en_US: {
    video_upload: {
      page_title: 'Video upload',
      label_video_directory: 'Video folder:',
      btn_clear: 'Clear',
      label_courseware_opt: 'Courseware optimization:',
      radio_off: 'Off',
      radio_on: 'On',
      link_explain: 'Learn more',
      label_watermark: 'Video watermark:',
      link_go_settings: 'Settings',
      no_watermark: 'No watermark',
      watermark_preview_alt: 'Watermark preview',
      warning_text:
        'Do not upload illegal content (pornography, violence, drugs, etc.), content that infringes others’ rights, or politically sensitive material. Violations may lead to account suspension and reporting to authorities.',
      tip1: '1. Each file must be 2GB or smaller.',
      tip2_before_link:
        '2. After upload, videos are transcoded based on source bitrate. See the',
      tip2_link: 'VOD transcoding rules',
      tip2_after: ' for details.',
      tip3:
        '3. After encoding, videos are reviewed (about 10 minutes). Playback is enabled once approved.',
      section_upload_list: 'Upload queue',
      col_name: 'Name',
      col_format: 'Format',
      col_size: 'Size',
      col_category: 'Folder',
      col_progress: 'Progress',
      col_actions: 'Actions',
      pause_all: 'Pause all',
      cancel_all: 'Cancel all',
      btn_pause: 'Pause',
      btn_resume: 'Resume',
      btn_cancel: 'Cancel',
      btn_edit: 'Edit',
      dialog_select_dir: 'Choose folder',
      default_category: 'Default',
      drag_hint: 'Drag files here or',
      select_file: 'choose files',
      watermark_pos_tl: 'top left',
      watermark_pos_tr: 'top right',
      watermark_pos_bl: 'bottom left',
      watermark_pos_br: 'bottom right',
      watermark_desc: 'Image watermark ({position})',
      progress_completed: 'Completed'
    }
  },
  ko_KR: {
    video_upload: {
      page_title: '동영상 업로드',
      label_video_directory: '동영상 폴더:',
      btn_clear: '비우기',
      label_courseware_opt: '강의자료 최적화:',
      radio_off: '끄기',
      radio_on: '켜기',
      link_explain: '설명',
      label_watermark: '동영상 워터마크:',
      link_go_settings: '설정으로',
      no_watermark: '워터마크 없음',
      watermark_preview_alt: '워터마크 미리보기',
      warning_text:
        '음란·폭력·마약 등 불법 콘텐츠, 타인의 저작권 침해 또는 정치 관련 콘텐츠 업로드를 금지합니다. 위반 시 계정 정지 및 관계 기관 신고 조치를 받을 수 있습니다.',
      tip1: '1. 파일당 최대 2GB입니다.',
      tip2_before_link:
        '2. 업로드 후 원본 비트레이트에 따라 트랜스코딩됩니다. 자세한 규칙은',
      tip2_link: 'VOD 트랜스코딩 규칙',
      tip2_after: '을 참고하세요.',
      tip3:
        '3. 인코딩 후 검수(약 10분)를 거치며, 승인 후 재생할 수 있습니다.',
      section_upload_list: '업로드 목록',
      col_name: '이름',
      col_format: '형식',
      col_size: '크기',
      col_category: '폴더',
      col_progress: '진행률',
      col_actions: '작업',
      pause_all: '전체 일시정지',
      cancel_all: '전체 취소',
      btn_pause: '일시정지',
      btn_resume: '계속',
      btn_cancel: '취소',
      btn_edit: '편집',
      dialog_select_dir: '폴더 선택',
      default_category: '기본',
      drag_hint: '파일을 여기로 끌어오거나',
      select_file: '파일 선택',
      watermark_pos_tl: '왼쪽 위',
      watermark_pos_tr: '오른쪽 위',
      watermark_pos_bl: '왼쪽 아래',
      watermark_pos_br: '오른쪽 아래',
      watermark_desc: '이미지 워터마크(동영상 {position})',
      progress_completed: '완료됨'
    }
  },
  ja_JP: {
    video_upload: {
      page_title: '動画アップロード',
      label_video_directory: '動画フォルダ：',
      btn_clear: 'クリア',
      label_courseware_opt: '教材最適化：',
      radio_off: 'オフ',
      radio_on: 'オン',
      link_explain: '説明',
      label_watermark: '動画ウォーターマーク：',
      link_go_settings: '設定へ',
      no_watermark: 'ウォーターマークなし',
      watermark_preview_alt: 'ウォーターマークプレビュー',
      warning_text:
        '違法な内容（ポルノ、暴力、薬物など）、他人の権利侵害や政治関連のコンテンツのアップロードは禁止です。違反があった場合、アカウント停止および当局への通報となる場合があります。',
      tip1: '1. 1ファイルあたり最大2GBです。',
      tip2_before_link:
        '2. アップロード後、ソースのビットレートに基づきトランスコードされます。詳細は',
      tip2_link: 'VODトランスコード規則',
      tip2_after: 'をご覧ください。',
      tip3:
        '3. エンコード後に審査（約10分）があり、承認後に再生できます。',
      section_upload_list: 'アップロード一覧',
      col_name: '名前',
      col_format: '形式',
      col_size: 'サイズ',
      col_category: 'フォルダ',
      col_progress: '進捗',
      col_actions: '操作',
      pause_all: 'すべて一時停止',
      cancel_all: 'すべてキャンセル',
      btn_pause: '一時停止',
      btn_resume: '再開',
      btn_cancel: 'キャンセル',
      btn_edit: '編集',
      dialog_select_dir: 'フォルダを選択',
      default_category: 'デフォルト',
      drag_hint: 'ファイルをここにドラッグするか',
      select_file: 'ファイルを選択',
      watermark_pos_tl: '左上',
      watermark_pos_tr: '右上',
      watermark_pos_bl: '左下',
      watermark_pos_br: '右下',
      watermark_desc: '画像ウォーターマーク（動画の{position}）',
      progress_completed: '完了'
    }
  }
};

for (const locale of Object.keys(packs)) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  json.video_upload = packs[locale].video_upload;
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged video_upload locales.');
