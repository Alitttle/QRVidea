import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const packs = {
  zh_CN: {
    user_messages_review: {
      search_placeholder: '请输入关键词搜索',
      btn_refresh: '刷新',
      btn_approve: '通过',
      btn_reject: '拒绝',
      btn_prev: '上一个',
      btn_next: '下一个',
      empty_none: '暂无审核记录',
      empty_done: '没有更多待审核记录',
      reject_title: '拒绝原因',
      reject_placeholder: '请输入拒绝原因（选填）',
      btn_cancel: '取消',
      btn_confirm_reject: '确定拒绝',
      toast_load_fail: '加载详情失败',
      toast_last: '已经是最后一条记录',
      toast_first: '已经是第一条记录',
      toast_approve_ok: '审核通过',
      toast_reject_ok: '已拒绝',
      toast_action_fail: '操作失败'
    },
    user_messages_detail_page: {
      header_fields: '涉及题目：{fields}',
      section_stats: '数据统计',
      stat_yesterday: '昨日提交次数',
      stat_yesterday_tip: '昨日提交的信息采集记录数',
      stat_total: '总提交次数',
      stat_total_tip: '该模板下所有提交记录总数',
      stat_ref: '被引用次数',
      stat_ref_tip: '当前使用该模板的专栏数量',
      section_form_detail: '表单详情',
      tab_users: '用户信息',
      tab_columns: '引用表单专栏',
      btn_export: '导出',
      col_user_info: '用户信息',
      wx_openid: '微信OpenID：',
      col_form_name: '表单名称',
      col_submitted_at: '提交时间',
      col_actions: '操作',
      btn_detail: '明细',
      col_column_name: '专栏名称',
      col_collected_count: '已收集信息数',
      col_status: '状态',
      status_active: '进行中',
      status_off: '未上架',
      btn_download: '下载采集信息',
      btn_column_detail: '专栏详情',
      toast_load_fail: '加载模板详情失败',
      toast_download_ok: '下载成功',
      toast_download_fail: '下载失败'
    },
    user_messages_collection_detail: {
      toast_load_fail: '加载采集明细失败',
      crumb_user_list: '用户列表',
      crumb_user_detail: '用户详情',
      crumb_users: '用户',
      crumb_info_collection: '信息采集',
      crumb_collection_detail: '采集详细'
    }
  },
  en_US: {
    user_messages_review: {
      search_placeholder: 'Search by keyword',
      btn_refresh: 'Refresh',
      btn_approve: 'Approve',
      btn_reject: 'Reject',
      btn_prev: 'Previous',
      btn_next: 'Next',
      empty_none: 'No pending review records',
      empty_done: 'No more records to review',
      reject_title: 'Reject reason',
      reject_placeholder: 'Enter reject reason (optional)',
      btn_cancel: 'Cancel',
      btn_confirm_reject: 'Confirm reject',
      toast_load_fail: 'Could not load details',
      toast_last: 'This is the last record',
      toast_first: 'This is the first record',
      toast_approve_ok: 'Approved',
      toast_reject_ok: 'Rejected',
      toast_action_fail: 'Operation failed'
    },
    user_messages_detail_page: {
      header_fields: 'Fields: {fields}',
      section_stats: 'Statistics',
      stat_yesterday: 'Yesterday submissions',
      stat_yesterday_tip: 'Number of records submitted yesterday',
      stat_total: 'Total submissions',
      stat_total_tip: 'Total records under this template',
      stat_ref: 'Referenced by columns',
      stat_ref_tip: 'Number of columns using this template',
      section_form_detail: 'Form details',
      tab_users: 'User records',
      tab_columns: 'Referenced columns',
      btn_export: 'Export',
      col_user_info: 'User info',
      wx_openid: 'WeChat OpenID: ',
      col_form_name: 'Form name',
      col_submitted_at: 'Submitted at',
      col_actions: 'Actions',
      btn_detail: 'Details',
      col_column_name: 'Column name',
      col_collected_count: 'Collected count',
      col_status: 'Status',
      status_active: 'Active',
      status_off: 'Not listed',
      btn_download: 'Download records',
      btn_column_detail: 'Column details',
      toast_load_fail: 'Could not load template details',
      toast_download_ok: 'Download succeeded',
      toast_download_fail: 'Download failed'
    },
    user_messages_collection_detail: {
      toast_load_fail: 'Could not load collection details',
      crumb_user_list: 'User list',
      crumb_user_detail: 'User details',
      crumb_users: 'Users',
      crumb_info_collection: 'Info collection',
      crumb_collection_detail: 'Collection details'
    }
  },
  ko_KR: {
    user_messages_review: {
      search_placeholder: '키워드 검색',
      btn_refresh: '새로고침',
      btn_approve: '승인',
      btn_reject: '거절',
      btn_prev: '이전',
      btn_next: '다음',
      empty_none: '검토 기록이 없습니다',
      empty_done: '더 이상 대기 기록이 없습니다',
      reject_title: '거절 사유',
      reject_placeholder: '거절 사유 입력(선택)',
      btn_cancel: '취소',
      btn_confirm_reject: '거절 확정',
      toast_load_fail: '상세 로드 실패',
      toast_last: '마지막 기록입니다',
      toast_first: '첫 기록입니다',
      toast_approve_ok: '승인되었습니다',
      toast_reject_ok: '거절되었습니다',
      toast_action_fail: '작업 실패'
    },
    user_messages_detail_page: {
      header_fields: '질문 항목: {fields}',
      section_stats: '통계',
      stat_yesterday: '어제 제출 수',
      stat_yesterday_tip: '어제 제출된 정보수집 기록 수',
      stat_total: '총 제출 수',
      stat_total_tip: '해당 템플릿 전체 제출 수',
      stat_ref: '참조 횟수',
      stat_ref_tip: '현재 템플릿을 사용하는 칼럼 수',
      section_form_detail: '폼 상세',
      tab_users: '사용자 정보',
      tab_columns: '참조 칼럼',
      btn_export: '내보내기',
      col_user_info: '사용자 정보',
      wx_openid: 'WeChat OpenID: ',
      col_form_name: '폼 이름',
      col_submitted_at: '제출 시간',
      col_actions: '작업',
      btn_detail: '상세',
      col_column_name: '칼럼 이름',
      col_collected_count: '수집 건수',
      col_status: '상태',
      status_active: '진행중',
      status_off: '미게시',
      btn_download: '수집 정보 다운로드',
      btn_column_detail: '칼럼 상세',
      toast_load_fail: '템플릿 상세 로드 실패',
      toast_download_ok: '다운로드 성공',
      toast_download_fail: '다운로드 실패'
    },
    user_messages_collection_detail: {
      toast_load_fail: '수집 상세 로드 실패',
      crumb_user_list: '사용자 목록',
      crumb_user_detail: '사용자 상세',
      crumb_users: '사용자',
      crumb_info_collection: '정보 수집',
      crumb_collection_detail: '수집 상세'
    }
  },
  ja_JP: {
    user_messages_review: {
      search_placeholder: 'キーワードで検索',
      btn_refresh: '更新',
      btn_approve: '承認',
      btn_reject: '却下',
      btn_prev: '前へ',
      btn_next: '次へ',
      empty_none: '審査待ちの記録はありません',
      empty_done: 'これ以上の審査待ちはありません',
      reject_title: '却下理由',
      reject_placeholder: '却下理由を入力（任意）',
      btn_cancel: 'キャンセル',
      btn_confirm_reject: '却下を確定',
      toast_load_fail: '詳細の読み込みに失敗しました',
      toast_last: '最後の記録です',
      toast_first: '最初の記録です',
      toast_approve_ok: '承認しました',
      toast_reject_ok: '却下しました',
      toast_action_fail: '操作に失敗しました'
    },
    user_messages_detail_page: {
      header_fields: '設問: {fields}',
      section_stats: '統計',
      stat_yesterday: '昨日の提出数',
      stat_yesterday_tip: '昨日提出された情報収集記録数',
      stat_total: '総提出数',
      stat_total_tip: 'このテンプレート全体の提出数',
      stat_ref: '参照回数',
      stat_ref_tip: '現在このテンプレートを利用中のコラム数',
      section_form_detail: 'フォーム詳細',
      tab_users: 'ユーザー情報',
      tab_columns: '参照コラム',
      btn_export: 'エクスポート',
      col_user_info: 'ユーザー情報',
      wx_openid: 'WeChat OpenID: ',
      col_form_name: 'フォーム名',
      col_submitted_at: '提出日時',
      col_actions: '操作',
      btn_detail: '詳細',
      col_column_name: 'コラム名',
      col_collected_count: '収集済み件数',
      col_status: '状態',
      status_active: '公開中',
      status_off: '未公開',
      btn_download: '収集情報をダウンロード',
      btn_column_detail: 'コラム詳細',
      toast_load_fail: 'テンプレート詳細の取得に失敗しました',
      toast_download_ok: 'ダウンロード成功',
      toast_download_fail: 'ダウンロード失敗'
    },
    user_messages_collection_detail: {
      toast_load_fail: '収集詳細の取得に失敗しました',
      crumb_user_list: 'ユーザー一覧',
      crumb_user_detail: 'ユーザー詳細',
      crumb_users: 'ユーザー',
      crumb_info_collection: '情報収集',
      crumb_collection_detail: '収集詳細'
    }
  }
};

for (const locale of Object.keys(packs)) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  Object.assign(json, packs[locale]);
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged user messages review/detail locale keys.');
