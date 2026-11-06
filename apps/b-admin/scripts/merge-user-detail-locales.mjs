import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const packs = {
  zh_CN: {
    user_detail_page: {
      crumb_user_list: '用户列表',
      crumb_user_detail: '用户详情',
      no_tags: '暂无标签',
      label_user_id: '用户ID',
      btn_copy: '复制',
      label_phone: '手机号',
      label_first_login: '首次登录时间',
      label_wechat_unionid: '微信UnionId',
      label_wechat_openid: '微信OpenId',
      stat_watch_video: '观看视频数 (个)',
      stat_watch_video_tip: '观看过的视频数量',
      stat_subscribed_column: '订阅专栏数 (个)',
      stat_subscribed_column_tip: '已订阅的专栏数量',
      stat_collection_count: '信息采集次数',
      stat_collection_count_tip: '用户提交的信息采集记录数',
      tab_subscription: '订阅记录',
      tab_collection: '采集记录',
      col_column_info: '专栏信息',
      col_shelf_at: '上架时间',
      col_subscription_count: '订阅量',
      col_video_count: '更新期数',
      col_status: '状态',
      col_actions: '操作',
      no_intro: '暂无简介',
      status_on: '已上架',
      status_off: '已下架',
      btn_view: '查看',
      col_form_name: '表单名称',
      col_submitted_at: '提交时间',
      btn_detail: '明细',
      toast_copy_ok: '已复制到剪贴板',
      toast_copy_fail: '复制失败'
    },
    video_column_page: {
      tips_desc_1:
        '视频专栏可实现一个二维码观看一批视频内容，支持列表观看，支持观看权限的分配',
      tips_desc_2:
        '免费版专栏数 1 个，专业版专栏数 2 个，经典版专栏数 10 个，先锋版专栏数 30 个，企业版专栏数 100 个'
    }
  },
  en_US: {
    user_detail_page: {
      crumb_user_list: 'User list',
      crumb_user_detail: 'User details',
      no_tags: 'No tags',
      label_user_id: 'User ID',
      btn_copy: 'Copy',
      label_phone: 'Phone',
      label_first_login: 'First login time',
      label_wechat_unionid: 'WeChat UnionId',
      label_wechat_openid: 'WeChat OpenId',
      stat_watch_video: 'Watched videos',
      stat_watch_video_tip: 'Number of watched videos',
      stat_subscribed_column: 'Subscribed columns',
      stat_subscribed_column_tip: 'Number of subscribed columns',
      stat_collection_count: 'Form submissions',
      stat_collection_count_tip: 'Number of submitted collection records',
      tab_subscription: 'Subscriptions',
      tab_collection: 'Collection records',
      col_column_info: 'Column info',
      col_shelf_at: 'Listed at',
      col_subscription_count: 'Subscriptions',
      col_video_count: 'Episodes',
      col_status: 'Status',
      col_actions: 'Actions',
      no_intro: 'No description',
      status_on: 'Listed',
      status_off: 'Unlisted',
      btn_view: 'View',
      col_form_name: 'Form name',
      col_submitted_at: 'Submitted at',
      btn_detail: 'Details',
      toast_copy_ok: 'Copied to clipboard',
      toast_copy_fail: 'Copy failed'
    },
    video_column_page: {
      tips_desc_1:
        'Video columns let viewers watch a batch of videos from one QR code, with list playback and access control.',
      tips_desc_2:
        'Plan limits: Free 1 column, Professional 2, Classic 10, Pioneer 30, Enterprise 100.'
    }
  },
  ko_KR: {
    user_detail_page: {
      crumb_user_list: '사용자 목록',
      crumb_user_detail: '사용자 상세',
      no_tags: '태그 없음',
      label_user_id: '사용자 ID',
      btn_copy: '복사',
      label_phone: '휴대폰',
      label_first_login: '첫 로그인 시간',
      label_wechat_unionid: 'WeChat UnionId',
      label_wechat_openid: 'WeChat OpenId',
      stat_watch_video: '시청 영상 수',
      stat_watch_video_tip: '시청한 영상 개수',
      stat_subscribed_column: '구독 칼럼 수',
      stat_subscribed_column_tip: '구독한 칼럼 개수',
      stat_collection_count: '정보수집 횟수',
      stat_collection_count_tip: '제출한 정보수집 기록 수',
      tab_subscription: '구독 기록',
      tab_collection: '수집 기록',
      col_column_info: '칼럼 정보',
      col_shelf_at: '게시 시간',
      col_subscription_count: '구독 수',
      col_video_count: '업데이트 수',
      col_status: '상태',
      col_actions: '작업',
      no_intro: '소개 없음',
      status_on: '게시중',
      status_off: '미게시',
      btn_view: '보기',
      col_form_name: '폼 이름',
      col_submitted_at: '제출 시간',
      btn_detail: '상세',
      toast_copy_ok: '클립보드에 복사되었습니다',
      toast_copy_fail: '복사 실패'
    },
    video_column_page: {
      tips_desc_1:
        '영상 칼럼은 하나의 QR 코드로 여러 영상을 목록 재생할 수 있고, 시청 권한 설정을 지원합니다.',
      tips_desc_2:
        '요금제별 칼럼 수: 무료 1개, 프로 2개, 클래식 10개, 파이오니어 30개, 엔터프라이즈 100개.'
    }
  },
  ja_JP: {
    user_detail_page: {
      crumb_user_list: 'ユーザー一覧',
      crumb_user_detail: 'ユーザー詳細',
      no_tags: 'タグなし',
      label_user_id: 'ユーザーID',
      btn_copy: 'コピー',
      label_phone: '電話番号',
      label_first_login: '初回ログイン日時',
      label_wechat_unionid: 'WeChat UnionId',
      label_wechat_openid: 'WeChat OpenId',
      stat_watch_video: '視聴動画数',
      stat_watch_video_tip: '視聴した動画の数',
      stat_subscribed_column: '購読コラム数',
      stat_subscribed_column_tip: '購読しているコラム数',
      stat_collection_count: '情報収集回数',
      stat_collection_count_tip: '提出した情報収集記録数',
      tab_subscription: '購読履歴',
      tab_collection: '収集履歴',
      col_column_info: 'コラム情報',
      col_shelf_at: '公開日時',
      col_subscription_count: '購読数',
      col_video_count: '更新本数',
      col_status: '状態',
      col_actions: '操作',
      no_intro: '紹介なし',
      status_on: '公開中',
      status_off: '非公開',
      btn_view: '表示',
      col_form_name: 'フォーム名',
      col_submitted_at: '提出日時',
      btn_detail: '詳細',
      toast_copy_ok: 'クリップボードにコピーしました',
      toast_copy_fail: 'コピーに失敗しました'
    },
    video_column_page: {
      tips_desc_1:
        '動画コラムでは、1つのQRコードで複数動画を一覧視聴でき、視聴権限の設定にも対応します。',
      tips_desc_2:
        'プラン別コラム数：無料1件、プロ2件、クラシック10件、パイオニア30件、エンタープライズ100件。'
    }
  }
};

for (const locale of Object.keys(packs)) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  Object.assign(json, packs[locale]);
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged user detail + video column tips locales.');
