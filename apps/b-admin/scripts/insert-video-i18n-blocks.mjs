import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../src/intl/locales');

const blocks = {
  zh_TW: {
    video_edit: {
      page_title: '編輯內容',
      field_title: '影片標題',
      placeholder_title: '請輸入影片標題',
      field_intro: '影片簡介',
      field_logo: '影片圖示',
      field_initial_plays: '初始播放',
      field_initial_likes: '初始按讚',
      field_outline: '影片大綱',
      btn_edit_outline: '編輯大綱',
      btn_save: '儲 存',
      toast_save_ok: '儲存成功',
      toast_save_fail: '儲存失敗',
      toast_outline_unpublished: '未發布影片不可開啟大綱',
      toast_outline_on: '已開啟影片大綱',
      toast_outline_off: '已關閉影片大綱',
      toast_outline_edit_denied: '僅已審核並發布之影片可編輯大綱'
    },
    video_outline: {
      breadcrumb_parent: '編輯內容',
      breadcrumb_current: '編輯大綱',
      field_intro_label: '大綱簡介',
      placeholder_intro: '請輸入大綱簡介，建議 40~120 字',
      section_chapters: '章節列表',
      btn_add_chapter: '新增章節',
      chapter_title: '章節 {n}',
      btn_delete: '刪除',
      field_chapter_title: '章節標題',
      placeholder_chapter_title: '請輸入章節標題',
      field_start: '開始時間',
      field_end: '結束時間',
      field_points: '章節重點',
      placeholder_point: '請輸入此條重點',
      btn_add_point: '新增重點',
      field_keywords: '關鍵字',
      placeholder_keywords: '多個關鍵字請以頓號、逗號分隔',
      btn_cancel: '取 消',
      btn_save: '儲 存',
      toast_save_ok: '大綱儲存成功',
      toast_save_fail: '大綱儲存失敗',
      toast_load_fail: '取得大綱失敗',
      status_label: {
        disabled: '已關閉大綱',
        pending: '尚未產生',
        processing: '產生中',
        waiting_srt: '等待字幕產生',
        success: '產生完成',
        failed: '產生失敗',
        unknown: '未知'
      },
      banner: {
        disabled:
          '影片已關閉大綱功能，目前不顯示大綱內容。如需編輯，請先在影片設定中開啟大綱。',
        pending:
          '大綱尚未產生。請在影片編輯頁開啟「章節大綱」並觸發產生，或等待工作完成。',
        processing: '大綱產生中，請稍候。頁面將自動更新進度。',
        waiting_srt: '正在等待字幕產生，字幕就緒後將自動產生大綱。',
        success: '大綱已產生完成，可編輯下方簡介與章節。',
        failed_title: '大綱產生失敗',
        failed_desc: '請稍後重試，或在影片編輯頁重新觸發產生。',
        fallback_title: '大綱狀態：{status}'
      }
    },
    video_resolution_setting: {
      dialog_title: '影片設定',
      label_quality: '優先播放畫質:',
      btn_save: '儲存',
      label_size: '影片原始大小:',
      label_traffic: '播放流量消耗:',
      label_hint_title: '高畫質壓縮說明:',
      hint_body:
        '酷播雲平台會自動對影片做高畫質、超高畫質壓縮，可大幅節省使用者流量與營運成本。',
      label_watch_link: '影片觀看連結:',
      btn_copy_link: '複製連結',
      preview_title: '影片預覽',
      preview_link: '預覽',
      toast_copy_ok: '連結已複製到剪貼簿',
      toast_save_ok: '儲存成功',
      quality_sd: '標清',
      quality_hd: '高清',
      quality_uhd: '超清'
    },
    video_preview_dialog: {
      title: '影片預覽',
      btn_download_qr: '下載 QR Code',
      btn_edit: '編輯內容',
      btn_close: '結束預覽',
      default_intro: '暫無簡介'
    },
    video_preview_placeholder: {
      default_title: '影片標題',
      views_suffix: '次瀏覽',
      default_intro: '暫無簡介'
    },
    video_column_review_status: {
      s0: '待審核',
      s1: '已通過',
      s2: '已拒絕'
    },
    video_select_dialog: {
      search_placeholder: '以標題或 VID 搜尋',
      category_placeholder: '影片目錄',
      loading: '載入影片清單中...',
      empty: '暫無影片資料',
      tag_added: '已加入',
      btn_confirm: '確定',
      btn_cancel: '取消'
    },
    global_video_setting: {
      page_title: '影片設定',
      section_play: '播放設定',
      label_player_size: '播放器大小',
      placeholder_width: '寬(px)',
      placeholder_height: '高(px)',
      note_height: '(0 為高度自動)',
      label_preferred: '首選播放',
      note_new_video_only: '*此設定僅對新上傳影片有效',
      label_autoplay: '是否自動播放',
      yes: '是',
      no: '否',
      label_speed_mode: '是否開啟極速模式',
      open: '開啟',
      close: '關閉',
      note_speed_detail:
        '*極速模式會在播放前預載，提升觀看體驗，但可能產生額外流量',
      section_watermark: '影片浮水印',
      label_watermark_show: '浮水印顯示',
      show: '顯示',
      hide: '不顯示',
      label_watermark_upload: '上傳浮水印',
      label_watermark_pos: '浮水印位置',
      pos_tl: '左上角',
      pos_tr: '右上角',
      pos_bl: '左下角',
      pos_br: '右下角',
      wm_tip_1: '1. 影片浮水印僅對新上傳影片有效，不支援連結、透明度調整；',
      wm_tip_2_prefix: '2. 影片浮水印僅支援',
      wm_tip_2_suffix:
        '圖片格式，建議不超過 250×250，超過會依 250 比例壓縮；',
      wm_tip_3_prefix: '3. 影片浮水印僅支援',
      wm_tip_3_suffix: '格式，影片浮水印不超過 50M；'
    },
    custom_page_editor: {
      page_name_placeholder: '請輸入頁面名稱',
      insert_video: '插入影片',
      btn_video: '影片',
      insert_image: '插入圖片',
      btn_image: '圖片',
      insert_audio: '插入音訊',
      btn_audio: '音訊',
      insert_pdf: '插入 PDF',
      btn_pdf: 'PDF',
      page_templates: '頁面範本',
      btn_templates: '範本',
      btn_preview: '預覽',
      preview_popup_title: '手機掃碼預覽',
      saving_wait: '儲存中，請稍候…',
      open_direct: '點擊直接開啟',
      btn_save: '儲存',
      btn_publish: '發布',
      ai_assistant_title: 'AI 助理',
      btn_ai: 'AI 助理',
      theme_color_label: '顏色:',
      theme_primary: '主題色',
      custom_color: '自訂色值',
      margin_label: '邊距:',
      page_padding_px: '頁面內邊距 (px)',
      background_label: '背景:',
      bg_set: '畫布背景圖 · 已設定',
      bg_set_action: '設定畫布背景圖',
      bg_canvas: '畫布背景圖',
      not_set: '未設定',
      replace_bg: '更換背景圖',
      pick_from_library: '從素材庫選擇',
      clear_bg: '清除背景',
      bg_help:
        '背景圖鋪滿整個頁面 body，自動 cover 置中。適合沉浸式主視覺、品牌落地頁。'
    }
  },
  ja_JP: {
    video_edit: {
      page_title: 'コンテンツ編集',
      field_title: '動画タイトル',
      placeholder_title: 'タイトルを入力',
      field_intro: '動画紹介',
      field_logo: '動画アイコン',
      field_initial_plays: '初期再生数',
      field_initial_likes: '初期いいね',
      field_outline: '動画アウトライン',
      btn_edit_outline: 'アウトライン編集',
      btn_save: '保存',
      toast_save_ok: '保存しました',
      toast_save_fail: '保存に失敗しました',
      toast_outline_unpublished: '未公開の動画ではアウトラインを有効にできません',
      toast_outline_on: 'アウトラインを有効にしました',
      toast_outline_off: 'アウトラインを無効にしました',
      toast_outline_edit_denied: '審査済み公開動画のみアウトラインを編集できます'
    },
    video_outline: {
      breadcrumb_parent: 'コンテンツ編集',
      breadcrumb_current: 'アウトライン編集',
      field_intro_label: 'アウトライン紹介',
      placeholder_intro: '紹介文を入力（40〜120文字推奨）',
      section_chapters: 'チャプター一覧',
      btn_add_chapter: 'チャプターを追加',
      chapter_title: 'チャプター {n}',
      btn_delete: '削除',
      field_chapter_title: 'チャプタータイトル',
      placeholder_chapter_title: 'タイトルを入力',
      field_start: '開始時間',
      field_end: '終了時間',
      field_points: '要点',
      placeholder_point: '要点を入力',
      btn_add_point: '要点を追加',
      field_keywords: 'キーワード',
      placeholder_keywords: 'カンマで区切って入力',
      btn_cancel: 'キャンセル',
      btn_save: '保存',
      toast_save_ok: 'アウトラインを保存しました',
      toast_save_fail: 'アウトラインの保存に失敗しました',
      toast_load_fail: 'アウトラインの取得に失敗しました',
      status_label: {
        disabled: 'アウトライン無効',
        pending: '未生成',
        processing: '生成中',
        waiting_srt: '字幕待ち',
        success: '生成完了',
        failed: '生成失敗',
        unknown: '不明'
      },
      banner: {
        disabled:
          'アウトラインは無効です。編集するには動画設定で有効にしてください。',
        pending:
          '未生成です。編集ページで章アウトラインを有効化するか、処理完了を待ってください。',
        processing: '生成中です。ページが自動更新されます。',
        waiting_srt: '字幕生成を待っています。準備ができたら自動生成されます。',
        success: '生成完了。下の紹介とチャプターを編集できます。',
        failed_title: 'アウトライン生成失敗',
        failed_desc: '後でもう一度試すか、編集ページから再実行してください。',
        fallback_title: 'アウトライン状態: {status}'
      }
    },
    video_resolution_setting: {
      dialog_title: '動画設定',
      label_quality: '優先画質:',
      btn_save: '保存',
      label_size: '元ファイルサイズ:',
      label_traffic: '再生トラフィック:',
      label_hint_title: 'HD圧縮について:',
      hint_body:
        'プラットフォームがHD/SDにトランスコードし、帯域とコストを削減します。',
      label_watch_link: '視聴リンク:',
      btn_copy_link: 'リンクをコピー',
      preview_title: '動画プレビュー',
      preview_link: 'プレビュー',
      toast_copy_ok: 'クリップボードにコピーしました',
      toast_save_ok: '保存しました',
      quality_sd: '標準画質',
      quality_hd: '高画質',
      quality_uhd: '超高画質'
    },
    video_preview_dialog: {
      title: '動画プレビュー',
      btn_download_qr: 'QRをダウンロード',
      btn_edit: 'コンテンツ編集',
      btn_close: 'プレビューを閉じる',
      default_intro: '紹介なし'
    },
    video_preview_placeholder: {
      default_title: '動画タイトル',
      views_suffix: ' 回視聴',
      default_intro: '紹介なし'
    },
    video_column_review_status: {
      s0: '審査待ち',
      s1: '承認済み',
      s2: '却下'
    },
    video_select_dialog: {
      search_placeholder: 'タイトルまたはVIDで検索',
      category_placeholder: '動画フォルダ',
      loading: '読み込み中...',
      empty: '動画がありません',
      tag_added: '追加済み',
      btn_confirm: 'OK',
      btn_cancel: 'キャンセル'
    },
    global_video_setting: {
      page_title: '動画設定',
      section_play: '再生設定',
      label_player_size: 'プレイヤーサイズ',
      placeholder_width: '幅(px)',
      placeholder_height: '高さ(px)',
      note_height: '(0で高さ自動)',
      label_preferred: '優先再生',
      note_new_video_only: '*新規アップロード動画のみ有効',
      label_autoplay: '自動再生',
      yes: 'はい',
      no: 'いいえ',
      label_speed_mode: '高速プリロード',
      open: 'オン',
      close: 'オフ',
      note_speed_detail:
        '*再生前にプリロードします。体験は向上しますが流量が増える場合があります',
      section_watermark: '動画ウォーターマーク',
      label_watermark_show: '表示',
      show: '表示',
      hide: '非表示',
      label_watermark_upload: '画像をアップロード',
      label_watermark_pos: '位置',
      pos_tl: '左上',
      pos_tr: '右上',
      pos_bl: '左下',
      pos_br: '右下',
      wm_tip_1: '1. ウォーターマークは新規アップロードのみ。URL/透明度は不可。',
      wm_tip_2_prefix: '2. 対応形式',
      wm_tip_2_suffix: '画像。250×250を目安（超過は縮小）。',
      wm_tip_3_prefix: '3. ファイル形式',
      wm_tip_3_suffix: '、最大50MB。'
    },
    custom_page_editor: {
      page_name_placeholder: 'ページ名を入力',
      insert_video: '動画を挿入',
      btn_video: '動画',
      insert_image: '画像を挿入',
      btn_image: '画像',
      insert_audio: '音声を挿入',
      btn_audio: '音声',
      insert_pdf: 'PDFを挿入',
      btn_pdf: 'PDF',
      page_templates: 'テンプレート',
      btn_templates: 'テンプレート',
      btn_preview: 'プレビュー',
      preview_popup_title: 'スマホでスキャンしてプレビュー',
      saving_wait: '保存中…',
      open_direct: '直接開く',
      btn_save: '保存',
      btn_publish: '公開',
      ai_assistant_title: 'AIアシスタント',
      btn_ai: 'AIアシスタント',
      theme_color_label: '色:',
      theme_primary: 'テーマカラー',
      custom_color: 'カスタム色',
      margin_label: '余白:',
      page_padding_px: 'ページ余白 (px)',
      background_label: '背景:',
      bg_set: 'キャンバス背景・設定済み',
      bg_set_action: '背景を設定',
      bg_canvas: 'キャンバス背景',
      not_set: '未設定',
      replace_bg: '背景を差し替え',
      pick_from_library: 'ライブラリから選択',
      clear_bg: '背景をクリア',
      bg_help:
        '背景はページ全体にカバー表示されます。ヒーローセクション向け。'
    }
  },
  ko_KR: {
    video_edit: {
      page_title: '콘텐츠 편집',
      field_title: '동영상 제목',
      placeholder_title: '제목을 입력하세요',
      field_intro: '동영상 소개',
      field_logo: '동영상 아이콘',
      field_initial_plays: '초기 재생',
      field_initial_likes: '초기 좋아요',
      field_outline: '동영상 목차',
      btn_edit_outline: '목차 편집',
      btn_save: '저장',
      toast_save_ok: '저장되었습니다',
      toast_save_fail: '저장에 실패했습니다',
      toast_outline_unpublished: '미게시 동영상은 목차를 켤 수 없습니다',
      toast_outline_on: '동영상 목차를 켰습니다',
      toast_outline_off: '동영상 목차를 껐습니다',
      toast_outline_edit_denied: '심사 완료·게시된 동영상만 목차를 편집할 수 있습니다'
    },
    video_outline: {
      breadcrumb_parent: '콘텐츠 편집',
      breadcrumb_current: '목차 편집',
      field_intro_label: '목차 소개',
      placeholder_intro: '목차 소개를 입력하세요(40~120자 권장)',
      section_chapters: '챕터 목록',
      btn_add_chapter: '챕터 추가',
      chapter_title: '챕터 {n}',
      btn_delete: '삭제',
      field_chapter_title: '챕터 제목',
      placeholder_chapter_title: '챕터 제목을 입력하세요',
      field_start: '시작 시간',
      field_end: '종료 시간',
      field_points: '핵심 요점',
      placeholder_point: '요점을 입력하세요',
      btn_add_point: '요점 추가',
      field_keywords: '키워드',
      placeholder_keywords: '쉼표로 구분하여 입력',
      btn_cancel: '취소',
      btn_save: '저장',
      toast_save_ok: '목차가 저장되었습니다',
      toast_save_fail: '목차 저장에 실패했습니다',
      toast_load_fail: '목차를 불러오지 못했습니다',
      status_label: {
        disabled: '목차 꺼짐',
        pending: '아직 생성되지 않음',
        processing: '생성 중',
        waiting_srt: '자막 대기 중',
        success: '생성 완료',
        failed: '생성 실패',
        unknown: '알 수 없음'
      },
      banner: {
        disabled:
          '이 동영상은 목차가 꺼져 있습니다. 편집하려면 동영상 설정에서 목차를 켜 주세요.',
        pending:
          '목차가 아직 없습니다. 편집 페이지에서 챕터 목차를 켜거나 작업이 끝날 때까지 기다려 주세요.',
        processing: '목차를 생성 중입니다. 페이지가 자동으로 갱신됩니다.',
        waiting_srt: '자막 생성을 기다리는 중입니다. 준비되면 자동으로 생성됩니다.',
        success: '목차 생성이 완료되었습니다. 아래 소개와 챕터를 편집할 수 있습니다.',
        failed_title: '목차 생성 실패',
        failed_desc: '잠시 후 다시 시도하거나 편집 페이지에서 다시 실행하세요.',
        fallback_title: '목차 상태: {status}'
      }
    },
    video_resolution_setting: {
      dialog_title: '동영상 설정',
      label_quality: '우선 재생 화질:',
      btn_save: '저장',
      label_size: '원본 파일 크기:',
      label_traffic: '재생 트래픽:',
      label_hint_title: 'HD 압축 안내:',
      hint_body:
        '플랫폼이 HD/SD로 트랜스코딩하여 대역폭과 비용을 절감합니다.',
      label_watch_link: '시청 링크:',
      btn_copy_link: '링크 복사',
      preview_title: '동영상 미리보기',
      preview_link: '미리보기',
      toast_copy_ok: '클립보드에 복사했습니다',
      toast_save_ok: '저장되었습니다',
      quality_sd: '일반 화질',
      quality_hd: '고화질',
      quality_uhd: '초고화질'
    },
    video_preview_dialog: {
      title: '동영상 미리보기',
      btn_download_qr: 'QR 다운로드',
      btn_edit: '콘텐츠 편집',
      btn_close: '미리보기 닫기',
      default_intro: '소개 없음'
    },
    video_preview_placeholder: {
      default_title: '동영상 제목',
      views_suffix: '회 조회',
      default_intro: '소개 없음'
    },
    video_column_review_status: {
      s0: '심사 대기',
      s1: '승인됨',
      s2: '거절됨'
    },
    video_select_dialog: {
      search_placeholder: '제목 또는 VID로 검색',
      category_placeholder: '동영상 폴더',
      loading: '목록 불러오는 중...',
      empty: '동영상이 없습니다',
      tag_added: '추가됨',
      btn_confirm: '확인',
      btn_cancel: '취소'
    },
    global_video_setting: {
      page_title: '동영상 설정',
      section_play: '재생 설정',
      label_player_size: '플레이어 크기',
      placeholder_width: '너비(px)',
      placeholder_height: '높이(px)',
      note_height: '(0이면 높이 자동)',
      label_preferred: '선호 재생',
      note_new_video_only: '*새로 업로드한 동영상에만 적용',
      label_autoplay: '자동 재생',
      yes: '예',
      no: '아니오',
      label_speed_mode: '고속 사전 로드',
      open: '켜기',
      close: '끄기',
      note_speed_detail:
        '*재생 전 사전 로드로 체감 품질이 좋아질 수 있으며 트래픽이 늘 수 있습니다',
      section_watermark: '동영상 워터마크',
      label_watermark_show: '워터마크 표시',
      show: '표시',
      hide: '숨김',
      label_watermark_upload: '워터마크 업로드',
      label_watermark_pos: '위치',
      pos_tl: '왼쪽 위',
      pos_tr: '오른쪽 위',
      pos_bl: '왼쪽 아래',
      pos_br: '오른쪽 아래',
      wm_tip_1: '1. 워터마크는 새 업로드에만 적용되며 URL/투명도 조절은 지원하지 않습니다.',
      wm_tip_2_prefix: '2. 지원 형식',
      wm_tip_2_suffix: ' 이미지. 250×250 권장(초과 시 축소).',
      wm_tip_3_prefix: '3. 파일 형식 ',
      wm_tip_3_suffix: ', 최대 50MB.'
    },
    custom_page_editor: {
      page_name_placeholder: '페이지 이름을 입력하세요',
      insert_video: '동영상 삽입',
      btn_video: '동영상',
      insert_image: '이미지 삽입',
      btn_image: '이미지',
      insert_audio: '오디오 삽입',
      btn_audio: '오디오',
      insert_pdf: 'PDF 삽입',
      btn_pdf: 'PDF',
      page_templates: '페이지 템플릿',
      btn_templates: '템플릿',
      btn_preview: '미리보기',
      preview_popup_title: '휴대폰으로 스캔해 미리보기',
      saving_wait: '저장 중…',
      open_direct: '바로 열기',
      btn_save: '저장',
      btn_publish: '게시',
      ai_assistant_title: 'AI 도우미',
      btn_ai: 'AI 도우미',
      theme_color_label: '색:',
      theme_primary: '테마 색',
      custom_color: '사용자 지정 색',
      margin_label: '여백:',
      page_padding_px: '페이지 안쪽 여백 (px)',
      background_label: '배경:',
      bg_set: '캔버스 배경 · 설정됨',
      bg_set_action: '캔버스 배경 설정',
      bg_canvas: '캔버스 배경',
      not_set: '미설정',
      replace_bg: '배경 바꾸기',
      pick_from_library: '라이브러리에서 선택',
      clear_bg: '배경 지우기',
      bg_help:
        '배경은 페이지 body 전체를 덮습니다(cover, 가운데). 히어로 섹션에 적합합니다.'
    }
  }
};

function patch(langFile, langKey) {
  const p = join(root, langFile);
  const data = JSON.parse(readFileSync(p, 'utf8'));
  const extra = blocks[langKey];
  for (const [k, v] of Object.entries(extra)) {
    data[k] = v;
  }
  writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

patch('zh_TW.json', 'zh_TW');
patch('ja_JP.json', 'ja_JP');
patch('ko_KR.json', 'ko_KR');
