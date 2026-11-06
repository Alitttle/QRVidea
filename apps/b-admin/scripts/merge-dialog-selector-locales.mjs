import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const packs = {
  zh_CN: {
    dialog_template_selector: {
      title: '引用信息采集',
      search_placeholder: '输入表单名称搜索',
      btn_create: '+ 新建采集',
      col_name: '表单名称',
      col_ref_count: '当前引用次数',
      col_created_at: '创建时间',
      col_actions: '操作',
      btn_detail: '详情',
      btn_cancel: '取消',
      btn_confirm: '确定',
      toast_select_one: '请选择一个信息采集模板'
    },
    dialog_tag_selector: {
      title_select: '选择标签',
      title_batch: '批量选择标签 ({count}个用户)',
      list_title: '标签列表 ({count})',
      selected_title: '已选择 ({count})',
      search_placeholder: '输入标签名称',
      empty_text: '暂无标签',
      btn_new_tag: '新建标签',
      btn_clear: '清空',
      btn_cancel: '取消',
      btn_confirm: '确定',
      toast_load_fail: '获取标签列表失败',
      toast_update_fail: '更新标签失败'
    },
    dialog_viewer_selector: {
      title: '选择用户',
      list_title: '用户列表 ({count})',
      selected_title: '已选择 ({count})',
      search_placeholder: '输入用户昵称',
      empty_text: '暂无用户',
      unknown_user: '未知用户',
      btn_clear: '清空',
      btn_cancel: '取消',
      btn_confirm: '确定',
      toast_load_fail: '获取用户列表失败',
      toast_update_fail: '更新用户选择失败'
    }
  },
  en_US: {
    dialog_template_selector: {
      title: 'Reference lead forms',
      search_placeholder: 'Search by form name',
      btn_create: '+ New form',
      col_name: 'Form name',
      col_ref_count: 'References',
      col_created_at: 'Created at',
      col_actions: 'Actions',
      btn_detail: 'Details',
      btn_cancel: 'Cancel',
      btn_confirm: 'Confirm',
      toast_select_one: 'Select one lead form template'
    },
    dialog_tag_selector: {
      title_select: 'Select tags',
      title_batch: 'Select tags in batch ({count} users)',
      list_title: 'Tags ({count})',
      selected_title: 'Selected ({count})',
      search_placeholder: 'Search tags',
      empty_text: 'No tags',
      btn_new_tag: 'New tag',
      btn_clear: 'Clear',
      btn_cancel: 'Cancel',
      btn_confirm: 'Confirm',
      toast_load_fail: 'Could not load tag list',
      toast_update_fail: 'Failed to update tags'
    },
    dialog_viewer_selector: {
      title: 'Select users',
      list_title: 'Users ({count})',
      selected_title: 'Selected ({count})',
      search_placeholder: 'Search by nickname',
      empty_text: 'No users',
      unknown_user: 'Unknown user',
      btn_clear: 'Clear',
      btn_cancel: 'Cancel',
      btn_confirm: 'Confirm',
      toast_load_fail: 'Could not load users',
      toast_update_fail: 'Failed to update user selection'
    }
  },
  ko_KR: {
    dialog_template_selector: {
      title: '정보수집 템플릿 인용',
      search_placeholder: '폼 이름으로 검색',
      btn_create: '+ 새 수집',
      col_name: '폼 이름',
      col_ref_count: '현재 인용 수',
      col_created_at: '생성 시간',
      col_actions: '작업',
      btn_detail: '상세',
      btn_cancel: '취소',
      btn_confirm: '확인',
      toast_select_one: '정보수집 템플릿을 하나 선택하세요'
    },
    dialog_tag_selector: {
      title_select: '태그 선택',
      title_batch: '태그 일괄 선택 ({count}명 사용자)',
      list_title: '태그 목록 ({count})',
      selected_title: '선택됨 ({count})',
      search_placeholder: '태그 이름 입력',
      empty_text: '태그가 없습니다',
      btn_new_tag: '태그 생성',
      btn_clear: '비우기',
      btn_cancel: '취소',
      btn_confirm: '확인',
      toast_load_fail: '태그 목록을 불러오지 못했습니다',
      toast_update_fail: '태그 업데이트 실패'
    },
    dialog_viewer_selector: {
      title: '사용자 선택',
      list_title: '사용자 목록 ({count})',
      selected_title: '선택됨 ({count})',
      search_placeholder: '닉네임 입력',
      empty_text: '사용자가 없습니다',
      unknown_user: '알 수 없는 사용자',
      btn_clear: '비우기',
      btn_cancel: '취소',
      btn_confirm: '확인',
      toast_load_fail: '사용자 목록을 불러오지 못했습니다',
      toast_update_fail: '사용자 선택 업데이트 실패'
    }
  },
  ja_JP: {
    dialog_template_selector: {
      title: '情報収集を引用',
      search_placeholder: 'フォーム名で検索',
      btn_create: '+ 新規作成',
      col_name: 'フォーム名',
      col_ref_count: '参照回数',
      col_created_at: '作成日時',
      col_actions: '操作',
      btn_detail: '詳細',
      btn_cancel: 'キャンセル',
      btn_confirm: '確定',
      toast_select_one: '情報収集テンプレートを1つ選択してください'
    },
    dialog_tag_selector: {
      title_select: 'タグを選択',
      title_batch: 'タグを一括選択（{count}ユーザー）',
      list_title: 'タグ一覧 ({count})',
      selected_title: '選択済み ({count})',
      search_placeholder: 'タグ名を入力',
      empty_text: 'タグがありません',
      btn_new_tag: 'タグ作成',
      btn_clear: 'クリア',
      btn_cancel: 'キャンセル',
      btn_confirm: '確定',
      toast_load_fail: 'タグ一覧の取得に失敗しました',
      toast_update_fail: 'タグの更新に失敗しました'
    },
    dialog_viewer_selector: {
      title: 'ユーザーを選択',
      list_title: 'ユーザー一覧 ({count})',
      selected_title: '選択済み ({count})',
      search_placeholder: 'ニックネームを入力',
      empty_text: 'ユーザーがいません',
      unknown_user: '不明なユーザー',
      btn_clear: 'クリア',
      btn_cancel: 'キャンセル',
      btn_confirm: '確定',
      toast_load_fail: 'ユーザー一覧の取得に失敗しました',
      toast_update_fail: 'ユーザー選択の更新に失敗しました'
    }
  }
};

for (const locale of Object.keys(packs)) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  Object.assign(json, packs[locale]);
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged selector dialog i18n packs.');
