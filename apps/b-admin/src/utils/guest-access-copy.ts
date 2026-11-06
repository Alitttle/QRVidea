export type GuestAccessContext =
  | 'overview'
  | 'videos'
  | 'pages'
  | 'users'
  | 'materials'
  | 'account'
  | 'team'
  | 'editor'
  | 'trial';

type ContextCopy = {
  available: string;
  restricted: string;
};

type GuestAccessCopy = {
  badge: string;
  title: string;
  description: string;
  availableLabel: string;
  restrictedLabel: string;
  login: string;
  register: string;
  trial: string;
  starting: string;
  error: string;
  contexts: Record<GuestAccessContext, ContextCopy>;
};

const COPY: Record<string, GuestAccessCopy> = {
  zh_CN: {
    badge: '访客试用模式',
    title: '当前页面可以直接体验',
    description:
      '以下操作只会保存在当前浏览器。登录或创建试用空间后，才会保存到账号、允许公网分享并进入真实业务数据。',
    availableLabel: '现在可以使用',
    restrictedLabel: '登录后正式使用',
    login: '登录',
    register: '注册账号',
    trial: '开始免注册试用',
    starting: '正在创建试用空间…',
    error: '试用创建失败，请稍后重试或使用登录/注册。',
    contexts: {
      overview: {
        available: '浏览演示数据、切换统计范围和预览二维码。',
        restricted: '真实播放、转化和用户数据仅登录后可查看。'
      },
      videos: {
        available: '浏览示例视频、搜索筛选、模拟上传和预览二维码。',
        restricted: '真实上传、转码、发布、删除和回收站恢复需要登录。'
      },
      pages: {
        available: '浏览模板并编辑浏览器内的本地演示页面。',
        restricted: '保存到账号、发布公网页面和生成可分享二维码需要登录。'
      },
      users: {
        available: '浏览、搜索和添加演示用户与标签。',
        restricted: '真实访客、信息采集、导出和用户管理需要登录。'
      },
      materials: {
        available: '浏览示例素材并模拟本地上传。',
        restricted: '真实上传、替换、删除和跨页面使用素材需要登录。'
      },
      account: {
        available: '查看账号能力和设置示例。',
        restricted: '账号信息、播放域名、密码和子账号管理需要登录。'
      },
      team: {
        available: '查看团队协作支持的成员、任务和内容共享能力。',
        restricted: '成员邀请、角色权限、任务、内容分享和协作通知需要登录。'
      },
      editor: {
        available: '编辑模板、调整内容、保存本地草稿并预览。',
        restricted: '保存到账号、发布公开页面和生成可分享二维码需要登录。'
      },
      trial: {
        available: '查看专业版试用权益、额度和适用条件。',
        restricted: '创建试用空间后即可上传、保存、发布和管理真实内容。'
      }
    }
  },
  zh_TW: {
    badge: '訪客試用模式',
    title: '目前頁面可以直接體驗',
    description:
      '以下操作只會儲存在目前瀏覽器。登入或建立試用空間後，才會同步到帳號、允許公開分享並使用真實業務資料。',
    availableLabel: '現在可以使用',
    restrictedLabel: '登入後正式使用',
    login: '登入',
    register: '註冊帳號',
    trial: '開始免註冊試用',
    starting: '正在建立試用空間…',
    error: '試用建立失敗，請稍後重試或使用登入/註冊。',
    contexts: {
      overview: {
        available: '瀏覽示範資料、切換統計範圍和預覽二維碼。',
        restricted: '真實播放、轉換與使用者資料需登入後查看。'
      },
      videos: {
        available: '瀏覽範例影片、搜尋篩選、模擬上傳和預覽二維碼。',
        restricted: '真實上傳、轉碼、發佈、刪除與回收站還原需要登入。'
      },
      pages: {
        available: '瀏覽範本並編輯瀏覽器內的本地示範頁面。',
        restricted: '儲存至帳號、公開發佈和分享二維碼需要登入。'
      },
      users: {
        available: '瀏覽、搜尋和新增示範使用者與標籤。',
        restricted: '真實訪客、表單收集、匯出與使用者管理需要登入。'
      },
      materials: {
        available: '瀏覽範例素材並模擬本地端上傳。',
        restricted: '真實上傳、替換、刪除與跨頁面使用素材需要登入。'
      },
      account: {
        available: '查看帳號能力與設定範例。',
        restricted: '帳號資訊、播放網域、密碼與子帳號管理需要登入。'
      },
      team: {
        available: '查看團隊協作支援的成員、任務與內容分享能力。',
        restricted: '成員邀請、角色權限、任務、分享與通知需要登入。'
      },
      editor: {
        available: '編輯範本、調整內容、儲存本地草稿並預覽。',
        restricted: '儲存至帳號、公開發佈和分享二維碼需要登入。'
      },
      trial: {
        available: '查看專業版試用權益、額度與適用條件。',
        restricted: '建立試用空間後即可上傳、儲存、發佈和管理真實內容。'
      }
    }
  },
  en_US: {
    badge: 'Guest trial mode',
    title: 'You can explore this page now',
    description:
      'Changes below stay in this browser. Sign in or create a trial workspace to save to an account, share publicly, and use real business data.',
    availableLabel: 'Available now',
    restrictedLabel: 'Requires sign-in',
    login: 'Sign in',
    register: 'Create account',
    trial: 'Start free trial',
    starting: 'Creating trial workspace…',
    error: 'Could not create the trial. Retry or use sign-in/register.',
    contexts: {
      overview: {
        available: 'Browse sample data, switch date ranges, and preview QR codes.',
        restricted: 'Real playback, conversion, and audience data require sign-in.'
      },
      videos: {
        available: 'Browse sample videos, filter, simulate uploads, and preview QR codes.',
        restricted: 'Real upload, transcoding, publishing, deletion, and restore require sign-in.'
      },
      pages: {
        available: 'Browse templates and edit a local in-browser demo page.',
        restricted: 'Saving to an account, publishing, and sharing QR codes require sign-in.'
      },
      users: {
        available: 'Browse, search, and add sample users and tags.',
        restricted: 'Real leads, form collection, export, and user management require sign-in.'
      },
      materials: {
        available: 'Browse sample assets and simulate a local upload.',
        restricted: 'Real upload, replacement, deletion, and cross-page asset use require sign-in.'
      },
      account: {
        available: 'Review account capabilities and sample settings.',
        restricted: 'Account details, playback domain, password, and sub-accounts require sign-in.'
      },
      team: {
        available: 'Review the member, task, and content-sharing capabilities.',
        restricted: 'Invitations, roles, tasks, sharing, and notifications require sign-in.'
      },
      editor: {
        available: 'Edit templates, save a local draft, and preview the page.',
        restricted: 'Saving to an account, publishing, and sharing QR codes require sign-in.'
      },
      trial: {
        available: 'Review Professional trial benefits, quotas, and conditions.',
        restricted: 'Create the trial workspace to upload, save, publish, and manage real content.'
      }
    }
  },
  es_ES: {
    badge: 'Modo de prueba como invitado',
    title: 'Puedes explorar esta página ahora',
    description:
      'Los cambios se guardan solo en este navegador. Inicia sesión o crea un espacio de prueba para guardar en una cuenta, compartir públicamente y usar datos reales.',
    availableLabel: 'Disponible ahora',
    restrictedLabel: 'Requiere iniciar sesión',
    login: 'Iniciar sesión',
    register: 'Crear cuenta',
    trial: 'Iniciar prueba gratuita',
    starting: 'Creando espacio de prueba…',
    error: 'No se pudo crear la prueba. Reintenta o usa acceso/registro.',
    contexts: {
      overview: {
        available: 'Explora datos de ejemplo, cambia el periodo y previsualiza códigos QR.',
        restricted: 'Las reproducciones, conversiones y audiencias reales requieren iniciar sesión.'
      },
      videos: {
        available: 'Explora vídeos, filtra, simula cargas y previsualiza códigos QR.',
        restricted: 'La carga, transcodificación, publicación, eliminación y restauración reales requieren acceso.'
      },
      pages: {
        available: 'Explora plantillas y edita una página local en el navegador.',
        restricted: 'Guardar en una cuenta, publicar y compartir códigos QR requiere acceso.'
      },
      users: {
        available: 'Explora, busca y añade usuarios y etiquetas de muestra.',
        restricted: 'Los contactos, formularios, exportación y gestión reales requieren acceso.'
      },
      materials: {
        available: 'Explora recursos de ejemplo y simula una carga local.',
        restricted: 'La carga, sustitución, eliminación y uso real de recursos requieren acceso.'
      },
      account: {
        available: 'Consulta capacidades y ajustes de ejemplo.',
        restricted: 'Los datos, dominio de reproducción, contraseña y subcuentas requieren acceso.'
      },
      team: {
        available: 'Consulta las funciones de miembros, tareas y contenido compartido.',
        restricted: 'Invitaciones, roles, tareas, recursos compartidos y avisos requieren acceso.'
      },
      editor: {
        available: 'Edita plantillas, guarda un borrador local y previsualiza la página.',
        restricted: 'Guardar en una cuenta, publicar y compartir códigos QR requiere acceso.'
      },
      trial: {
        available: 'Consulta beneficios, cuotas y condiciones de la prueba Profesional.',
        restricted: 'Crea el espacio de prueba para cargar, guardar, publicar y gestionar contenido real.'
      }
    }
  },
  ja_JP: {
    badge: 'ゲスト体験モード',
    title: 'このページは今すぐ体験できます',
    description:
      '操作内容はこのブラウザ内だけに保存されます。ログインまたは体験ワークスペースを作成すると、アカウント保存・公開共有・実際のデータ利用が可能になります。',
    availableLabel: '今すぐ利用可能',
    restrictedLabel: 'ログイン後に利用',
    login: 'ログイン',
    register: 'アカウント登録',
    trial: '無登録体験を開始',
    starting: '体験ワークスペースを作成中…',
    error: '体験を作成できませんでした。再試行するかログイン/登録してください。',
    contexts: {
      overview: {
        available: 'サンプルデータ、期間切替、QRコードのプレビューを試せます。',
        restricted: '実際の再生・転換・ユーザーデータの確認にはログインが必要です。'
      },
      videos: {
        available: '動画例の閲覧、検索、アップロード模擬、QRプレビューを試せます。',
        restricted: '実際のアップロード、変換、公開、削除、復元にはログインが必要です。'
      },
      pages: {
        available: 'テンプレートを選び、ブラウザ内のローカルページを編集できます。',
        restricted: 'アカウント保存、公開、QR共有にはログインが必要です。'
      },
      users: {
        available: 'サンプルユーザーとタグの閲覧・検索・追加を試せます。',
        restricted: '実際の顧客情報、フォーム収集、出力、管理にはログインが必要です。'
      },
      materials: {
        available: 'サンプル素材の閲覧とローカルアップロードの模擬を試せます。',
        restricted: '実際のアップロード、置換、削除、共有利用にはログインが必要です。'
      },
      account: {
        available: 'アカウント機能と設定例を確認できます。',
        restricted: 'アカウント情報、再生ドメイン、パスワード、子アカウント管理にはログインが必要です。'
      },
      team: {
        available: 'メンバー、タスク、コンテンツ共有の機能を確認できます。',
        restricted: '招待、権限、タスク、共有、通知の利用にはログインが必要です。'
      },
      editor: {
        available: 'テンプレート編集、ローカル下書き保存、プレビューを試せます。',
        restricted: 'アカウント保存、公開、QR共有にはログインが必要です。'
      },
      trial: {
        available: 'Professional 体験の特典、容量、条件を確認できます。',
        restricted: '体験ワークスペースを作成すると、実データのアップロードと管理が可能です。'
      }
    }
  },
  ko_KR: {
    badge: '게스트 체험 모드',
    title: '이 페이지를 지금 체험할 수 있습니다',
    description:
      '아래 작업은 현재 브라우저에만 저장됩니다. 로그인하거나 체험 워크스페이스를 만들면 계정 저장, 공개 공유 및 실제 업무 데이터를 사용할 수 있습니다.',
    availableLabel: '지금 사용 가능',
    restrictedLabel: '로그인 후 사용',
    login: '로그인',
    register: '계정 만들기',
    trial: '무가입 체험 시작',
    starting: '체험 워크스페이스 생성 중…',
    error: '체험을 만들지 못했습니다. 다시 시도하거나 로그인/가입하세요.',
    contexts: {
      overview: {
        available: '샘플 데이터, 기간 전환, QR 코드 미리보기를 체험하세요.',
        restricted: '실제 재생, 전환, 사용자 데이터는 로그인 후 확인할 수 있습니다.'
      },
      videos: {
        available: '샘플 영상, 검색, 업로드 시뮬레이션, QR 미리보기를 체험하세요.',
        restricted: '실제 업로드, 변환, 게시, 삭제 및 복원은 로그인이 필요합니다.'
      },
      pages: {
        available: '템플릿을 둘러보고 브라우저 로컬 페이지를 편집할 수 있습니다.',
        restricted: '계정 저장, 공개 게시, QR 공유는 로그인이 필요합니다.'
      },
      users: {
        available: '샘플 사용자와 태그를 보고 검색하고 추가할 수 있습니다.',
        restricted: '실제 리드, 폼 수집, 내보내기, 사용자 관리는 로그인이 필요합니다.'
      },
      materials: {
        available: '샘플 소재를 보고 로컬 업로드를 시뮬레이션할 수 있습니다.',
        restricted: '실제 업로드, 교체, 삭제 및 공유 사용은 로그인이 필요합니다.'
      },
      account: {
        available: '계정 기능과 설정 예시를 확인할 수 있습니다.',
        restricted: '계정 정보, 재생 도메인, 비밀번호, 하위 계정 관리는 로그인이 필요합니다.'
      },
      team: {
        available: '멤버, 작업, 콘텐츠 공유 기능을 확인할 수 있습니다.',
        restricted: '초대, 권한, 작업, 공유 및 알림은 로그인이 필요합니다.'
      },
      editor: {
        available: '템플릿 편집, 로컬 초안 저장, 페이지 미리보기를 체험하세요.',
        restricted: '계정 저장, 공개 게시, QR 공유는 로그인이 필요합니다.'
      },
      trial: {
        available: 'Professional 체험 혜택, 용량, 조건을 확인할 수 있습니다.',
        restricted: '체험 워크스페이스를 만들면 실제 콘텐츠를 업로드하고 관리할 수 있습니다.'
      }
    }
  }
};

export function buildGuestAccessCopy(
  language: string,
  context: GuestAccessContext
): GuestAccessCopy & ContextCopy {
  const localized = COPY[language] || COPY.zh_CN;
  return {
    ...localized,
    ...localized.contexts[context]
  };
}
