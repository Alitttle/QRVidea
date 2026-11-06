import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const packs = {
  zh_CN: {
    user_video_category: {
      create_dialog_title: '新建分类',
      edit_dialog_title: '编辑分类',
      field_name: '分类名称',
      field_cover: '分类封面',
      field_intro: '分类简介',
      placeholder_name: '请输入分类名称',
      placeholder_intro_create: '选填，简要说明该分类用途',
      placeholder_intro_edit: '选填，简要说明该分类用途；清空后保存将去掉简介',
      cover_tip_create:
        '选填。建议尺寸 750×422px 或 16:9，支持 PNG、JPG、GIF、WEBP，不超过 10MB',
      cover_tip_edit:
        '选填。建议尺寸 750×422px 或 16:9，支持 PNG、JPG、GIF、WEBP，不超过 10MB；去掉封面后保存将清空封面',
      add_video: '添加视频',
      add_column: '添加专栏',
      add_form: '新建采集',
      pick_link_hint_with_form:
        '请选择视频、专栏作为跳转目标，或选择信息采集模板（点击路由块后从页面底部弹出表单）；暂不支持自定义外链。',
      pick_link_hint_no_form: '请选择视频、专栏作为跳转目标；暂不支持自定义外链。',
      tab_video: '视频',
      tab_column: '专栏',
      tab_form: '信息采集',
      search_video_placeholder: '搜索视频标题',
      search_column_placeholder: '搜索专栏名称',
      search_form_placeholder: '搜索表单名称',
      empty_videos: '暂无视频',
      empty_columns: '暂无已上架专栏',
      empty_forms: '暂无信息采集模板',
      unit_video_count: '{count} 个视频',
      unit_field_submit: '{count} 个字段 · 提交 {submitCount}',
      pick_link_title: '选择跳转目标',
      add_content_title: '添加内容',
      btn_clear: '清空',
      default_form_name: '信息登记',
      toast_add_success: '添加成功',
      toast_add_partial:
        '已添加 {okCount} 项，{failedCount} 项失败（{failedPreview}{more}）',
      toast_add_all_failed: '全部未添加成功（{failedPreview}{more}）',
      punctuation_semicolon: '；',
      punctuation_ellipsis: '…'
    }
  },
  en_US: {
    user_video_category: {
      create_dialog_title: 'Create category',
      edit_dialog_title: 'Edit category',
      field_name: 'Category name',
      field_cover: 'Category cover',
      field_intro: 'Category description',
      placeholder_name: 'Enter category name',
      placeholder_intro_create: 'Optional. Briefly describe this category.',
      placeholder_intro_edit:
        'Optional. Briefly describe this category. Save empty to clear description.',
      cover_tip_create:
        'Optional. Recommended size 750x422px or 16:9, supports PNG/JPG/GIF/WEBP, up to 10MB.',
      cover_tip_edit:
        'Optional. Recommended size 750x422px or 16:9, supports PNG/JPG/GIF/WEBP, up to 10MB; saving after clearing will remove the cover.',
      add_video: 'Add video',
      add_column: 'Add column',
      add_form: 'Create form',
      pick_link_hint_with_form:
        'Select a video or column as link target, or select an information form template (click a route block to open the form at page bottom). Custom external links are not supported yet.',
      pick_link_hint_no_form:
        'Select a video or column as link target. Custom external links are not supported yet.',
      tab_video: 'Video',
      tab_column: 'Column',
      tab_form: 'Form',
      search_video_placeholder: 'Search video title',
      search_column_placeholder: 'Search column name',
      search_form_placeholder: 'Search form name',
      empty_videos: 'No videos',
      empty_columns: 'No published columns',
      empty_forms: 'No form templates',
      unit_video_count: '{count} videos',
      unit_field_submit: '{count} fields · {submitCount} submits',
      pick_link_title: 'Select link target',
      add_content_title: 'Add content',
      btn_clear: 'Clear',
      default_form_name: 'Info form',
      toast_add_success: 'Added successfully',
      toast_add_partial:
        'Added {okCount} item(s), {failedCount} failed ({failedPreview}{more})',
      toast_add_all_failed: 'All items failed to add ({failedPreview}{more})',
      punctuation_semicolon: '; ',
      punctuation_ellipsis: '...'
    }
  },
  ko_KR: {
    user_video_category: {
      create_dialog_title: '분류 생성',
      edit_dialog_title: '분류 편집',
      field_name: '분류 이름',
      field_cover: '분류 커버',
      field_intro: '분류 소개',
      placeholder_name: '분류 이름을 입력하세요',
      placeholder_intro_create: '선택 사항. 분류 용도를 간단히 설명하세요.',
      placeholder_intro_edit:
        '선택 사항. 분류 용도를 간단히 설명하세요. 비우고 저장하면 소개가 제거됩니다.',
      cover_tip_create:
        '선택 사항. 권장 크기 750x422px 또는 16:9, PNG/JPG/GIF/WEBP 지원, 10MB 이하',
      cover_tip_edit:
        '선택 사항. 권장 크기 750x422px 또는 16:9, PNG/JPG/GIF/WEBP 지원, 10MB 이하; 커버를 제거하고 저장하면 커버가 비워집니다.',
      add_video: '동영상 추가',
      add_column: '칼럼 추가',
      add_form: '수집 양식 생성',
      pick_link_hint_with_form:
        '동영상/칼럼을 이동 대상로 선택하거나 정보수집 템플릿을 선택하세요(라우트 블록 클릭 시 페이지 하단에 폼이 표시됨). 사용자 지정 외부 링크는 아직 지원되지 않습니다.',
      pick_link_hint_no_form:
        '동영상/칼럼을 이동 대상로 선택하세요. 사용자 지정 외부 링크는 아직 지원되지 않습니다.',
      tab_video: '동영상',
      tab_column: '칼럼',
      tab_form: '정보수집',
      search_video_placeholder: '동영상 제목 검색',
      search_column_placeholder: '칼럼 이름 검색',
      search_form_placeholder: '폼 이름 검색',
      empty_videos: '동영상이 없습니다',
      empty_columns: '게시된 칼럼이 없습니다',
      empty_forms: '정보수집 템플릿이 없습니다',
      unit_video_count: '{count}개 동영상',
      unit_field_submit: '{count}개 필드 · 제출 {submitCount}',
      pick_link_title: '이동 대상 선택',
      add_content_title: '콘텐츠 추가',
      btn_clear: '비우기',
      default_form_name: '정보 등록',
      toast_add_success: '추가되었습니다',
      toast_add_partial:
        '{okCount}개 추가, {failedCount}개 실패 ({failedPreview}{more})',
      toast_add_all_failed: '모두 추가 실패 ({failedPreview}{more})',
      punctuation_semicolon: '; ',
      punctuation_ellipsis: '...'
    }
  },
  ja_JP: {
    user_video_category: {
      create_dialog_title: '分類を作成',
      edit_dialog_title: '分類を編集',
      field_name: '分類名',
      field_cover: '分類カバー',
      field_intro: '分類紹介',
      placeholder_name: '分類名を入力してください',
      placeholder_intro_create: '任意。分類の用途を簡単に説明してください。',
      placeholder_intro_edit:
        '任意。分類の用途を簡単に説明してください。空で保存すると紹介が削除されます。',
      cover_tip_create:
        '任意。推奨サイズ 750x422px または 16:9、PNG/JPG/GIF/WEBP 対応、10MB 以下',
      cover_tip_edit:
        '任意。推奨サイズ 750x422px または 16:9、PNG/JPG/GIF/WEBP 対応、10MB 以下。カバーを外して保存するとカバーはクリアされます。',
      add_video: '動画を追加',
      add_column: 'コラムを追加',
      add_form: '収集フォーム作成',
      pick_link_hint_with_form:
        'リンク先として動画・コラムを選択するか、情報収集テンプレートを選択してください（ルートブロックをクリックするとページ下部にフォームが表示されます）。カスタム外部リンクは未対応です。',
      pick_link_hint_no_form:
        'リンク先として動画・コラムを選択してください。カスタム外部リンクは未対応です。',
      tab_video: '動画',
      tab_column: 'コラム',
      tab_form: '情報収集',
      search_video_placeholder: '動画タイトルを検索',
      search_column_placeholder: 'コラム名を検索',
      search_form_placeholder: 'フォーム名を検索',
      empty_videos: '動画がありません',
      empty_columns: '公開中のコラムがありません',
      empty_forms: '情報収集テンプレートがありません',
      unit_video_count: '{count}本の動画',
      unit_field_submit: '{count}項目 · 提出 {submitCount}',
      pick_link_title: 'リンク先を選択',
      add_content_title: 'コンテンツ追加',
      btn_clear: 'クリア',
      default_form_name: '情報登録',
      toast_add_success: '追加しました',
      toast_add_partial:
        '{okCount}件追加、{failedCount}件失敗（{failedPreview}{more}）',
      toast_add_all_failed: 'すべて追加に失敗しました（{failedPreview}{more}）',
      punctuation_semicolon: '；',
      punctuation_ellipsis: '…'
    }
  }
};

for (const locale of Object.keys(packs)) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  json.user_video_category = {
    ...(json.user_video_category ?? {}),
    ...packs[locale].user_video_category
  };
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged user_video_category dialog locales.');
