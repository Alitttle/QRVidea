(function () {
  'use strict';

  const TOKEN_KEY = 'x-auth-token';

  function authCookieDomain() {
    const runtime = window.__VOD_PRIVATE__;
    const raw = runtime && runtime.authCookieDomain;
    if (typeof raw !== 'string') return '';
    const domain = raw.trim().toLowerCase().replace(/^\.+/, '');
    if (
      !domain ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
        domain
      )
    ) {
      return '';
    }
    const host = window.location.hostname.toLowerCase();
    return host === domain || host.endsWith(`.${domain}`) ? domain : '';
  }

  function authCookieSameSite() {
    const runtime = window.__VOD_PRIVATE__;
    const value = runtime && runtime.authCookieSameSite;
    return value === 'Strict' || value === 'None' ? value : 'Lax';
  }

  function officialSiteUrl() {
    const runtime = window.__VOD_PRIVATE__;
    const configured = runtime && runtime.officialSiteUrl;
    if (typeof configured === 'string' && configured.trim()) {
      try {
        const url = new URL(configured.trim());
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          return `${url.toString().replace(/\/+$/, '')}/`;
        }
      } catch {
        // Fall through to the local A-site address.
      }
    }
    return `${window.location.protocol}//${window.location.hostname}:8765/`;
  }
  const TRIAL_KEY = 'qrveo-trial-account';
  const TRIAL_CLIENT_KEY = 'qrveo-trial-client-id';
  const QR_STYLE_KEY = 'qrveo-home-qr-style';
  const FROM_SITE_A = 'site-a';
  const DYNAMIC_CONTENT_LABELS = {
    政治: {
      zh_CN: '政治', zh_TW: '政治', en_US: 'Politics',
      es_ES: 'Política', ja_JP: '政治', ko_KR: '정치'
    },
    教育: {
      zh_CN: '教育', zh_TW: '教育', en_US: 'Education',
      es_ES: 'Educación', ja_JP: '教育', ko_KR: '교육'
    },
    商业: {
      zh_CN: '商业', zh_TW: '商業', en_US: 'Business',
      es_ES: 'Comercial', ja_JP: 'ビジネス', ko_KR: '비즈니스'
    },
    视频: {
      zh_CN: '视频', zh_TW: '影片', en_US: 'Video',
      es_ES: 'Vídeo', ja_JP: '動画', ko_KR: '동영상'
    },
    图片: {
      zh_CN: '图片', zh_TW: '圖片', en_US: 'Image',
      es_ES: 'Imagen', ja_JP: '画像', ko_KR: '이미지'
    },
    音频: {
      zh_CN: '音频', zh_TW: '音訊', en_US: 'Audio',
      es_ES: 'Audio', ja_JP: '音声', ko_KR: '오디오'
    },
    豪华会员: {
      zh_CN: '豪华会员', zh_TW: '豪華會員', en_US: 'Premium members',
      es_ES: 'Miembros premium', ja_JP: 'プレミアム会員', ko_KR: '프리미엄 회원'
    },
    普通会员: {
      zh_CN: '普通会员', zh_TW: '普通會員', en_US: 'Standard members',
      es_ES: 'Miembros estándar', ja_JP: '一般会員', ko_KR: '일반 회원'
    },
    表单收集: {
      zh_CN: '表单收集', zh_TW: '表單收集', en_US: 'Form collection',
      es_ES: 'Recopilación de formularios', ja_JP: 'フォーム収集', ko_KR: '양식 수집'
    },
    志愿填报: {
      zh_CN: '志愿填报', zh_TW: '志願填報', en_US: 'Volunteer application',
      es_ES: 'Solicitud de voluntariado', ja_JP: '志願申請', ko_KR: '지원서 제출'
    },
    默认分类: {
      zh_CN: '默认分类', zh_TW: '預設分類', en_US: 'Default category',
      es_ES: 'Categoría predeterminada', ja_JP: 'デフォルト分類', ko_KR: '기본 카테고리'
    }
  };
  const QR_STYLES = [
    { id: 'classic', name: '无样式', color: [6, 78, 59] },
    { id: 'sunset', name: '暖阳', color: [184, 91, 55] },
    { id: 'botanical', name: '森系', color: [63, 107, 91] },
    { id: 'badge', name: '徽章', color: [124, 58, 237] },
    { id: 'mono', name: '黑白', color: [17, 24, 39] },
    { id: 'romance', name: '浪漫', color: [190, 24, 93] },
    { id: 'celebration', name: '庆典', color: [126, 34, 206] }
  ];
  const QR_STYLE_COPY = {
    zh_CN: {
      title: '预制模板',
      groupLabel: '二维码样式',
      labels: {
        classic: '无样式',
        sunset: '暖阳',
        botanical: '森系',
        badge: '徽章',
        mono: '黑白',
        romance: '浪漫',
        celebration: '庆典'
      }
    },
    zh_TW: {
      title: '預製模板',
      groupLabel: '二維碼樣式',
      labels: {
        classic: '無樣式',
        sunset: '暖陽',
        botanical: '森系',
        badge: '徽章',
        mono: '黑白',
        romance: '浪漫',
        celebration: '慶典'
      }
    },
    en_US: {
      title: 'Preset templates',
      groupLabel: 'QR code style',
      labels: {
        classic: 'Plain',
        sunset: 'Sunset',
        botanical: 'Botanical',
        badge: 'Badge',
        mono: 'Monochrome',
        romance: 'Romance',
        celebration: 'Celebration'
      }
    },
    es_ES: {
      title: 'Plantillas predefinidas',
      groupLabel: 'Estilo del código QR',
      labels: {
        classic: 'Sin estilo',
        sunset: 'Atardecer',
        botanical: 'Botánico',
        badge: 'Insignia',
        mono: 'Monocromo',
        romance: 'Romántico',
        celebration: 'Celebración'
      }
    },
    ja_JP: {
      title: 'プリセットテンプレート',
      groupLabel: 'QRコードのスタイル',
      labels: {
        classic: 'スタイルなし',
        sunset: 'サンセット',
        botanical: 'ボタニカル',
        badge: 'バッジ',
        mono: 'モノクロ',
        romance: 'ロマンス',
        celebration: 'セレブレーション'
      }
    },
    ko_KR: {
      title: '프리셋 템플릿',
      groupLabel: 'QR 코드 스타일',
      labels: {
        classic: '기본',
        sunset: '선셋',
        botanical: '보태니컬',
        badge: '배지',
        mono: '모노크롬',
        romance: '로맨스',
        celebration: '셀레브레이션'
      }
    }
  };
  const AUTH_COPY = {
    zh_CN: {
      trial: '14天免费试用',
      trialNote: '无需填写注册信息，先在后台体验；之后可在后台内补登正式账号。',
      upgrade: '补登正式账号',
      officialBack: '← 回到官网',
      officialBackLabel: '回到官网',
      copyright: '版权所有 ©',
      creatingTrial: '正在创建试用空间…', trialUnavailable: '暂时无法创建试用空间。',
      sessionMissing: '服务端没有返回有效的登录凭证。', requestFailed: '请求失败',
      upgradeNote: '当前试用空间会保留。设置邮箱和密码后，即可登录正式账号。',
      email: '登录邮箱', name: '联系人姓名', company: '公司/组织（选填）',
      password: '登录密码', confirmPassword: '确认密码', later: '稍后再说',
      upgradeSubmit: '升级为正式账号', passwordMismatch: '两次输入的密码不一致。',
      upgrading: '正在升级…', upgraded: '正式账号已创建，可以使用这个邮箱登录。',
      upgradeFailed: '升级失败，请稍后重试。'
    },
    zh_TW: {
      trial: '14 天免費試用',
      trialNote: '無需填寫註冊資訊，先在後台體驗；之後可在後台內補登正式帳號。',
      upgrade: '補登正式帳號',
      officialBack: '← 回到官網',
      officialBackLabel: '回到官網',
      copyright: '版權所有 ©',
      creatingTrial: '正在建立試用空間…', trialUnavailable: '暫時無法建立試用空間。',
      sessionMissing: '服務端未傳回有效的登入憑證。', requestFailed: '請求失敗',
      upgradeNote: '目前的試用空間會保留。設定電子郵件和密碼後，即可登入正式帳號。',
      email: '登入電子郵件', name: '聯絡人姓名', company: '公司/組織（選填）',
      password: '登入密碼', confirmPassword: '確認密碼', later: '稍後再說',
      upgradeSubmit: '升級為正式帳號', passwordMismatch: '兩次輸入的密碼不一致。',
      upgrading: '正在升級…', upgraded: '正式帳號已建立，可以使用這個電子郵件登入。',
      upgradeFailed: '升級失敗，請稍後再試。'
    },
    en_US: {
      trial: '14-day free trial',
      trialNote: 'No registration required. Explore the workspace first and add a formal account later.',
      upgrade: 'Add formal account',
      officialBack: '← Back to website',
      officialBackLabel: 'Back to website',
      copyright: 'Copyright ©',
      creatingTrial: 'Creating your trial workspace…', trialUnavailable: 'Could not create your trial workspace.',
      sessionMissing: 'The service did not return a valid session.', requestFailed: 'Request failed',
      upgradeNote: 'Your trial workspace will be kept. Set an email and password to sign in to your account.',
      email: 'Email', name: 'Contact name', company: 'Company or organization (optional)',
      password: 'Password', confirmPassword: 'Confirm password', later: 'Later',
      upgradeSubmit: 'Create account', passwordMismatch: 'The passwords do not match.',
      upgrading: 'Creating account…', upgraded: 'Account created. You can sign in with this email.',
      upgradeFailed: 'Could not create the account. Please try again.'
    },
    es_ES: {
      trial: 'Prueba gratis de 14 días',
      trialNote: 'No necesitas registrarte. Explora primero el espacio de trabajo y añade una cuenta formal más tarde.',
      upgrade: 'Añadir cuenta formal',
      officialBack: '← Volver al sitio web',
      officialBackLabel: 'Volver al sitio web',
      copyright: 'Derechos de autor ©',
      creatingTrial: 'Creando tu espacio de prueba…', trialUnavailable: 'No se pudo crear tu espacio de prueba.',
      sessionMissing: 'El servicio no devolvió una sesión válida.', requestFailed: 'No se pudo completar la solicitud',
      upgradeNote: 'Tu espacio de prueba se conservará. Define un correo y una contraseña para iniciar sesión en tu cuenta.',
      email: 'Correo electrónico', name: 'Nombre de contacto', company: 'Empresa u organización (opcional)',
      password: 'Contraseña', confirmPassword: 'Confirma la contraseña', later: 'Más tarde',
      upgradeSubmit: 'Crear cuenta', passwordMismatch: 'Las contraseñas no coinciden.',
      upgrading: 'Creando cuenta…', upgraded: 'Cuenta creada. Ya puedes iniciar sesión con este correo.',
      upgradeFailed: 'No se pudo crear la cuenta. Inténtalo de nuevo.'
    },
    ja_JP: {
      trial: '14日間無料トライアル',
      trialNote: '登録情報の入力は不要です。まず管理画面をお試しいただき、後から正式アカウントへ登録できます。',
      upgrade: '正式アカウントを追加',
      officialBack: '← 公式サイトに戻る',
      officialBackLabel: '公式サイトに戻る',
      copyright: '著作権 ©',
      creatingTrial: '試用スペースを作成中…', trialUnavailable: '試用スペースを作成できませんでした。',
      sessionMissing: '有効なセッションが返されませんでした。', requestFailed: 'リクエストに失敗しました',
      upgradeNote: '試用スペースは保持されます。メールアドレスとパスワードを設定してログインできます。',
      email: 'メールアドレス', name: '担当者名', company: '会社・団体（任意）',
      password: 'パスワード', confirmPassword: 'パスワードの確認', later: '後で',
      upgradeSubmit: 'アカウントを作成', passwordMismatch: 'パスワードが一致しません。',
      upgrading: 'アカウントを作成中…', upgraded: 'アカウントを作成しました。このメールアドレスでログインできます。',
      upgradeFailed: 'アカウントを作成できませんでした。もう一度お試しください。'
    },
    ko_KR: {
      trial: '14일 무료 체험',
      trialNote: '회원가입 없이 먼저 관리자 화면을 체험하고 나중에 정식 계정으로 전환할 수 있습니다.',
      upgrade: '정식 계정으로 전환',
      officialBack: '← 공식 사이트로 돌아가기',
      officialBackLabel: '공식 사이트로 돌아가기',
      copyright: '저작권 ©',
      creatingTrial: '체험 공간을 만드는 중…', trialUnavailable: '체험 공간을 만들지 못했습니다.',
      sessionMissing: '유효한 세션이 반환되지 않았습니다.', requestFailed: '요청에 실패했습니다',
      upgradeNote: '체험 공간은 유지됩니다. 이메일과 비밀번호를 설정하면 계정에 로그인할 수 있습니다.',
      email: '이메일', name: '담당자 이름', company: '회사 또는 조직 (선택)',
      password: '비밀번호', confirmPassword: '비밀번호 확인', later: '나중에',
      upgradeSubmit: '계정 만들기', passwordMismatch: '비밀번호가 일치하지 않습니다.',
      upgrading: '계정을 만드는 중…', upgraded: '계정이 생성되었습니다. 이 이메일로 로그인할 수 있습니다.',
      upgradeFailed: '계정을 만들지 못했습니다. 다시 시도해 주세요.'
    }
  };
  let autoStarted = false;
  let busy = false;
  let allowCookieRestore = hasHashFlag('from');
  let qrStyleId = 'classic';
  try {
    const storedStyle = window.localStorage.getItem(QR_STYLE_KEY);
    if (QR_STYLES.some((style) => style.id === storedStyle)) {
      qrStyleId = storedStyle;
    }
  } catch {
    // Keep the default style when storage is unavailable.
  }

  function apiBase() {
    const runtime = window.__VOD_PRIVATE__ || {};
    return String(runtime.apiHost || 'http://127.0.0.1:30015').replace(
      /\/+$/,
      ''
    );
  }

  function currentPath() {
    const raw = window.location.hash.replace(/^#/, '');
    return raw.split('?')[0] || '/';
  }

  function hasHashFlag(name) {
    const raw = window.location.hash.replace(/^#/, '');
    const query = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : '';
    return new URLSearchParams(query).has(name);
  }

  function embeddedLanguage() {
    if (!hasHashFlag('embed')) return '';
    const raw = window.location.hash.replace(/^#/, '');
    const query = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : '';
    const language = (new URLSearchParams(query).get('lang') || '')
      .trim()
      .toLowerCase();
    if (language === 'zh' || language === 'zh-cn' || language === 'zh_cn') {
      return 'zh_CN';
    }
    if (language === 'zh-tw' || language === 'zh_tw') return 'zh_TW';
    if (language === 'es' || language === 'es-mx' || language === 'es_es') {
      return 'es_ES';
    }
    if (language === 'ja' || language === 'ja-jp' || language === 'ja_jp') {
      return 'ja_JP';
    }
    if (language === 'ko' || language === 'ko-kr' || language === 'ko_kr') {
      return 'ko_KR';
    }
    if (language === 'en' || language === 'en-us' || language === 'en_us') {
      return 'en_US';
    }
    return '';
  }

  function syncEmbeddedLanguage() {
    const language = embeddedLanguage();
    if (!language) return;
    document.documentElement.lang =
      language === 'zh_CN'
        ? 'zh-CN'
        : language === 'zh_TW'
          ? 'zh-TW'
          : language === 'es_ES'
            ? 'es-MX'
            : language === 'ja_JP'
              ? 'ja'
              : language === 'ko_KR'
                ? 'ko'
                : 'en';
    if (
      window.localStorage.getItem('cuplayer-admin-language') === language
    ) {
      return;
    }
    try {
      window.localStorage.setItem('cuplayer-admin-language', language);
      window.location.reload();
    } catch {
      // Language switching still remains available inside the B site.
    }
  }

  function syncAuthRouteState() {
    const path = currentPath();
    const isAuthPath = path === '/login' || path === '/register';
    document.documentElement.classList.toggle(
      'qrveo-auth-route-loading',
      isAuthPath
    );
    if (isAuthPath) {
      const language = window.localStorage.getItem(
        'cuplayer-admin-language'
      );
      document.documentElement.lang =
        language === 'zh_TW'
          ? 'zh-TW'
          : language === 'en_US'
            ? 'en'
            : language === 'es_ES'
              ? 'es-MX'
              : language === 'ja_JP'
                ? 'ja'
                : language === 'ko_KR'
                  ? 'ko'
                  : language === 'zh_CN'
                    ? 'zh-CN'
                    : 'es-MX';
    }
  }

  function finishEntryBootstrap() {
    if (
      !document.documentElement.classList.contains('qrveo-entry-booting') ||
      !document.querySelector('.app-container > .app-header')
    ) {
      return;
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.documentElement.classList.remove('qrveo-entry-booting');
      });
    });
  }

  function bindAuthRouteTransition() {
    if (document.documentElement.dataset.qrveoAuthRouteBound === 'true') {
      return;
    }
    document.documentElement.dataset.qrveoAuthRouteBound = 'true';
    document.addEventListener(
      'click',
      (event) => {
        const link = event.target?.closest?.('a[href]');
        const href = link?.getAttribute('href') || '';
        if (/#\/(?:login|register)(?:\?|$)/.test(href)) {
          document.documentElement.classList.add(
            'qrveo-auth-route-loading'
          );
        }
      },
      true
    );
  }

  function trialSession() {
    try {
      return JSON.parse(window.localStorage.getItem(TRIAL_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function trialClientId() {
    let value = window.localStorage.getItem(TRIAL_CLIENT_KEY) || '';
    if (!value) {
      value =
        window.crypto && typeof window.crypto.randomUUID === 'function'
          ? window.crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(TRIAL_CLIENT_KEY, value);
    }
    return value;
  }

  function authCopy() {
    const language = window.localStorage.getItem(
      'cuplayer-admin-language'
    );
    return AUTH_COPY[language] || AUTH_COPY.es_ES;
  }

  function qrStyleCopy() {
    const language = window.localStorage.getItem(
      'cuplayer-admin-language'
    );
    return QR_STYLE_COPY[language] || QR_STYLE_COPY.es_ES;
  }

  function readCookie(name) {
    const prefix = `${encodeURIComponent(name)}=`;
    for (const part of document.cookie.split(';')) {
      const value = part.trim();
      if (value.startsWith(prefix)) {
        return decodeURIComponent(value.slice(prefix.length));
      }
    }
    return '';
  }

  function writeSessionCookie(token) {
    const sameSite = authCookieSameSite();
    const secure =
      window.location.protocol === 'https:' || sameSite === 'None'
        ? '; Secure'
        : '';
    const value = token
      ? `${encodeURIComponent(TOKEN_KEY)}=${encodeURIComponent(
          token
        )}; Path=/; SameSite=${sameSite}; Max-Age=${4 * 60 * 60}${secure}`
      : `${encodeURIComponent(
          TOKEN_KEY
        )}=; Path=/; SameSite=${sameSite}; Max-Age=0${secure}`;
    document.cookie = value;
    const domain = authCookieDomain();
    if (domain) document.cookie = `${value}; Domain=${domain}`;
  }

  function tokenInfo(token) {
    const encodedPayload = String(token || '').split('.')[1];
    if (!encodedPayload) {
      return { issuedAt: 0, expiresAt: 0, isTrial: false };
    }
    try {
      const normalized = encodedPayload
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(encodedPayload.length / 4) * 4, '=');
      const payload = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(normalized), (char) => char.charCodeAt(0))
        )
      );
      return {
        issuedAt: Number.isFinite(Number(payload?.iat))
          ? Number(payload.iat) * 1000
          : 0,
        expiresAt: Number.isFinite(Number(payload?.exp))
          ? Number(payload.exp) * 1000
          : 0,
        isTrial: payload?.isTrial === true
      };
    } catch {
      return { issuedAt: 0, expiresAt: 0, isTrial: false };
    }
  }

  function tokenIsUsable(token) {
    if (!token) return false;
    const info = tokenInfo(token);
    return !info.expiresAt || info.expiresAt > Date.now() + 5000;
  }

  function clearBrowserSession() {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(TRIAL_KEY);
    writeSessionCookie('');
    try {
      window.sessionStorage.removeItem('cuplayer-auth-session-expired');
    } catch {
      // Session storage may be unavailable in restricted browser modes.
    }
  }

  function applyTrialMarker(isTrial) {
    if (isTrial) {
      if (!trialSession()) {
        window.localStorage.setItem(
          TRIAL_KEY,
          JSON.stringify({ startedAt: new Date().toISOString(), days: 14 })
        );
      }
      return;
    }
    window.localStorage.removeItem(TRIAL_KEY);
  }

  function syncSharedSession() {
    let token = window.localStorage.getItem(TOKEN_KEY) || '';
    let sharedToken = readCookie(TOKEN_KEY);
    let localInfo = tokenInfo(token);
    let sharedInfo = tokenInfo(sharedToken);
    if (token && !tokenIsUsable(token)) {
      window.localStorage.removeItem(TOKEN_KEY);
      token = '';
      localInfo = tokenInfo('');
    }
    if (sharedToken && !tokenIsUsable(sharedToken)) {
      writeSessionCookie('');
      sharedToken = '';
      sharedInfo = tokenInfo('');
    }
    const sharedIsNewer =
      sharedToken &&
      token !== sharedToken &&
      sharedInfo.issuedAt > localInfo.issuedAt;
    const sharedIsAuthoritative =
      sharedToken &&
      tokenIsUsable(sharedToken) &&
      (hasHashFlag('from') || !token || sharedIsNewer);
    if (sharedIsAuthoritative) {
      // A-site login/trial always carries the authoritative shared session.
      // Replace any stale B-site token instead of writing it back over the
      // cookie, otherwise the user can enter as the wrong account and miss
      // their existing pages.
      const tokenChanged = token !== sharedToken;
      if (tokenChanged) {
        window.localStorage.setItem(TOKEN_KEY, sharedToken);
      }
      allowCookieRestore = false;
      applyTrialMarker(sharedInfo.isTrial);
      if (tokenChanged) {
        window.location.reload();
      }
      return;
    }
    if (!token && allowCookieRestore && sharedToken) {
      window.localStorage.setItem(TOKEN_KEY, sharedToken);
      allowCookieRestore = false;
      applyTrialMarker(sharedInfo.isTrial);
      return;
    }
    if (token) applyTrialMarker(localInfo.isTrial);
    allowCookieRestore = false;
    if (token && token !== sharedToken) {
      writeSessionCookie(token);
    } else if (!token && sharedToken && !hasHashFlag('from')) {
      // A clears the shared cookie together with its own session.
      writeSessionCookie('');
    }
  }

  async function api(path, options) {
    const token = window.localStorage.getItem(TOKEN_KEY) || '';
    const requestOptions = options || {};
    const omitAuth = requestOptions.omitAuth === true;
    const fetchOptions = { ...requestOptions };
    delete fetchOptions.omitAuth;
    const headers = {
      Accept: 'application/json',
      ...(requestOptions.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token && !omitAuth ? { 'x-auth-token': token } : {}),
      ...(requestOptions.headers || {})
    };
    const response = await fetch(`${apiBase()}${path}`, {
      ...fetchOptions,
      headers,
      credentials: 'include'
    });
    const payload = await response.json().catch(() => null);
    if (
      !response.ok ||
      !payload ||
      payload.success !== true ||
      ![0, 200].includes(Number(payload.statusCode))
    ) {
      throw new Error(
        (payload && (payload.message || payload.error?.desc)) ||
          `${authCopy().requestFailed} (${response.status})`
      );
    }
    return payload.data || {};
  }

  function setNotice(message, kind) {
    let node = document.getElementById('qrveo-integration-notice');
    if (!node) {
      node = document.createElement('div');
      node.id = 'qrveo-integration-notice';
      node.style.cssText = [
        'position:fixed',
        'z-index:100000',
        'left:50%',
        'top:24px',
        'transform:translateX(-50%)',
        'max-width:min(560px,calc(100vw - 32px))',
        'padding:12px 18px',
        'border-radius:12px',
        'box-shadow:0 14px 34px rgb(15 23 42 / 20%)',
        'font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif',
        'text-align:center'
      ].join(';');
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.style.background = kind === 'error' ? '#fff1f2' : '#ecfdf5';
    node.style.color = kind === 'error' ? '#be123c' : '#065f46';
    node.style.border =
      kind === 'error'
        ? '1px solid #fecdd3'
        : '1px solid #a7f3d0';
    window.setTimeout(() => node && node.remove(), 3800);
  }

  function enterCurrentWorkspace() {
    const token = window.localStorage.getItem(TOKEN_KEY) || '';
    if (!tokenIsUsable(token)) {
      if (token) clearBrowserSession();
      return false;
    }
    const isTrial = tokenInfo(token).isTrial;
    const query = `from=${FROM_SITE_A}${isTrial ? '&trial=1' : ''}`;
    const target = `${window.location.origin}${window.location.pathname}#/secure/overview?${query}`;
    if (window.top && window.top !== window) {
      window.top.location.assign(target);
    } else {
      window.location.assign(target);
    }
    return true;
  }

  async function startTrial(button) {
    if (busy) return;
    busy = true;
    if (button) {
      button.disabled = true;
      button.textContent = authCopy().creatingTrial;
    }
    try {
      const data = await api('/auth/trial', {
        method: 'POST',
        body: JSON.stringify({ clientId: trialClientId() }),
        // A stale x-auth-token on the login page must not block a new trial.
        omitAuth: true
      });
      if (!data.token) {
        throw new Error(authCopy().sessionMissing);
      }
      window.localStorage.setItem(TOKEN_KEY, data.token);
      writeSessionCookie(data.token);
      allowCookieRestore = false;
      window.localStorage.setItem(
        TRIAL_KEY,
        JSON.stringify({
          userId: data.userId || '',
          startedAt: new Date().toISOString(),
          days: 14
        })
      );
      try {
        window.sessionStorage.removeItem('cuplayer-auth-session-expired');
      } catch {
        // Session storage may be unavailable in restricted browser modes.
      }
      enterCurrentWorkspace();
    } catch (error) {
      setNotice(error.message || authCopy().trialUnavailable, 'error');
      if (button) {
        button.disabled = false;
        button.textContent = authCopy().trial;
      }
    } finally {
      busy = false;
    }
  }

  function ensureStyles() {
    if (document.getElementById('qrveo-trial-integration-style')) return;
    const style = document.createElement('style');
    style.id = 'qrveo-trial-integration-style';
    style.textContent = `
      .qrveo-trial-entry {
        margin: 14px auto 2px;
        width: min(100%, 390px);
        text-align: center;
      }
      .qrveo-official-back {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        box-sizing: border-box;
        min-height: 40px;
        padding: 0 15px;
        border: 1px solid #b9cec4;
        border-radius: 999px;
        background: #ffffff;
        color: #064e3b;
        font: 650 13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;
        text-decoration: none;
        white-space: nowrap;
        transition: background 160ms ease, border-color 160ms ease, color 160ms ease;
      }
      .qrveo-official-back:hover {
        border-color: #064e3b;
        background: #e8eee9;
        color: #083f32;
      }
      .qrveo-official-back--header {
        align-self: center;
        flex: 0 0 auto;
        margin-left: 18px;
      }
      .app-header-nav > .primary-nav {
        margin-left: 10px;
      }
      .qrveo-trial-entry button,
      .qrveo-trial-floating {
        border: 1px solid #064e3b;
        border-radius: 11px;
        background: #e8eee9;
        color: #064e3b;
        font: 600 14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;
        cursor: pointer;
      }
      .qrveo-trial-entry button {
        width: 100%;
        min-height: 48px;
      }
      .qrveo-trial-entry button:hover,
      .qrveo-trial-floating:hover {
        background: #dce8e1;
      }
      .qrveo-trial-entry button:disabled {
        cursor: wait;
        opacity: .7;
      }
      .qrveo-trial-entry p {
        margin: 8px 0 0;
        color: #64748b;
        font: 12px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .qrveo-trial-floating {
        position: fixed;
        z-index: 99990;
        right: 22px;
        bottom: 22px;
        min-height: 42px;
        padding: 0 16px;
        box-shadow: 0 10px 28px rgb(15 118 110 / 18%);
      }
      .gen-style-picker {
        margin-top: 22px;
        padding-top: 18px;
        border-top: 1px solid #d9ded9;
      }
      .gen-style-picker__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 10px;
      }
      .gen-style-picker__head strong {
        color: #202724;
        font-size: 13px;
      }
      .gen-style-picker__head span {
        color: #64748b;
        font-size: 11.5px;
      }
      .gen-style-list {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 64px;
        gap: 8px;
        overflow-x: auto;
        padding: 2px 2px 7px;
        scrollbar-width: thin;
      }
      .gen-style-option {
        display: grid;
        gap: 6px;
        justify-items: center;
        padding: 5px 5px 6px;
        border: 1px solid transparent;
        border-radius: 11px;
        background: transparent;
        color: #64748b;
        font-family: inherit;
        cursor: pointer;
      }
      .gen-style-option:hover,
      .gen-style-option.is-active {
        border-color: #064e3b;
        background: #f3f6f2;
        color: #064e3b;
      }
      .gen-style-option:focus-visible {
        outline: 2px solid #b85b37;
        outline-offset: 2px;
      }
      .gen-style-option__preview {
        position: relative;
        display: grid;
        width: 54px;
        height: 54px;
        place-items: center;
        overflow: hidden;
        border: 1px solid #d9ded9;
        border-radius: 7px;
        background: #fff;
        color: #202724;
      }
      .gen-style-option__preview > span:first-child {
        font-size: 30px;
        font-weight: 300;
      }
      .gen-style-option__matrix {
        width: 34px;
        height: 34px;
        border: 4px solid currentcolor;
        background: repeating-conic-gradient(currentcolor 0 25%, transparent 0 50%) 0 0 / 8px 8px;
        box-shadow: inset 0 0 0 4px #fff;
      }
      .gen-style-option__preview.is-sunset {
        border-color: #e8a071;
        background: #fff8f1;
        color: #b85b37;
      }
      .gen-style-option__preview.is-botanical {
        border-color: #9dc6b2;
        background: #f7fbf7;
        color: #3f6b5b;
      }
      .gen-style-option__preview.is-badge {
        border: 2px solid #7c3aed;
        background: #fbf7ff;
        color: #7c3aed;
      }
      .gen-style-option__preview.is-mono {
        color: #111827;
      }
      .gen-style-option__preview.is-romance {
        border-color: #f9a8d4;
        background: #fff1f5;
        color: #be185d;
      }
      .gen-style-option__preview.is-celebration {
        border-color: #d8b4fe;
        background: #faf5ff;
        color: #7e22ce;
      }
      .gen-style-option small {
        max-width: 58px;
        overflow: hidden;
        font-size: 10.5px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .gen-qr.is-sunset {
        border-color: #e8a071;
        background: #fff8f1;
        box-shadow: inset 0 0 0 5px #fff;
      }
      .gen-qr.is-botanical {
        border-color: #9dc6b2;
        background: #f7fbf7;
        box-shadow: inset 0 0 0 5px #fff;
      }
      .gen-qr.is-badge {
        border: 2px solid #7c3aed;
        background: #fbf7ff;
        box-shadow: inset 0 0 0 5px #fff;
      }
      .gen-qr.is-romance {
        border-color: #f9a8d4;
        background: #fff1f5;
        box-shadow: inset 0 0 0 5px #fff;
      }
      .gen-qr.is-celebration {
        border-color: #d8b4fe;
        background: #faf5ff;
        box-shadow: inset 0 0 0 5px #fff;
      }
      .qrveo-user-plan-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        min-height: 43px;
        padding: 0 10px;
        border: 0;
        border-radius: 10px;
        background: #f3f6f2;
        color: #064e3b;
        font: 600 14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;
        text-align: left;
        cursor: pointer;
      }
      .merchant-readiness,
      .merchant-main-grid,
      .merchant-plan-shell {
        display: none !important;
      }
      .qrveo-cases-hero {
        min-height: 340px;
        background:
          linear-gradient(
            90deg,
            rgb(255 255 255 / 97%) 0%,
            rgb(255 255 255 / 93%) 42%,
            rgb(255 255 255 / 62%) 68%,
            rgb(255 255 255 / 18%) 100%
          ),
          url('/images/cases-industries-bg.jpg') 72% center / cover no-repeat
          !important;
      }
      .qrveo-cases-hero::after {
        display: none !important;
      }
      .qrveo-plans-hero {
        min-height: 340px;
        background:
          linear-gradient(
            90deg,
            rgb(255 255 255 / 97%) 0%,
            rgb(255 255 255 / 93%) 42%,
            rgb(255 255 255 / 62%) 68%,
            rgb(255 255 255 / 18%) 100%
          ),
          url('/images/plans-pricing-bg.jpg') 76% center / cover no-repeat
          !important;
      }
      .qrveo-plans-hero::after {
        display: none !important;
      }
      .qrveo-trial-hero {
        min-height: 340px;
        background:
          linear-gradient(
            90deg,
            rgb(255 255 255 / 97%) 0%,
            rgb(255 255 255 / 93%) 42%,
            rgb(255 255 255 / 62%) 68%,
            rgb(255 255 255 / 18%) 100%
          ),
          url('/images/trial-14-days-bg.jpg') 74% center / cover no-repeat
          !important;
      }
      .qrveo-trial-hero::after {
        display: none !important;
      }
      .qrveo-custom-page-refresh {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: 34px;
        padding: 0 13px;
        border: 1px solid #b9cec4;
        border-radius: 9px;
        background: #ffffff;
        color: #0f766e;
        font: 650 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;
        cursor: pointer;
      }
      .qrveo-custom-page-refresh:hover {
        border-color: #0f766e;
        background: #f3f8f6;
      }
      .qrveo-custom-page-refresh.is-loading {
        cursor: wait;
        opacity: .65;
      }
      .qrveo-empty-account {
        margin-bottom: 14px;
        padding: 11px 13px;
        border: 1px solid #cce3dc;
        border-radius: 10px;
        background: #f3f8f6;
        color: #334155;
        font: 12px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .qrveo-empty-account strong {
        color: #0f766e;
      }
      .qrveo-fallback-list {
        margin: 16px 0;
        overflow: hidden;
        border: 1px solid #cce3dc;
        border-radius: 14px;
        background: #ffffff;
      }
      .qrveo-fallback-list__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 14px 16px;
        border-bottom: 1px solid #e7f5f3;
        background: #f3f8f6;
      }
      .qrveo-fallback-list__head strong {
        color: #172554;
        font: 700 14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .qrveo-fallback-list__head button {
        border: 1px solid #b9cec4;
        border-radius: 8px;
        background: #ffffff;
        color: #0f766e;
        font: 650 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;
        padding: 8px 11px;
        cursor: pointer;
      }
      .qrveo-fallback-list__row {
        display: grid;
        grid-template-columns: minmax(180px, 1fr) 90px 155px 90px;
        align-items: center;
        gap: 16px;
        min-height: 62px;
        padding: 10px 16px;
        border-bottom: 1px solid #eef4f2;
        color: #475569;
        font: 12px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .qrveo-fallback-list__row:last-child {
        border-bottom: 0;
      }
      .qrveo-fallback-list__row a {
        color: #172554;
        font-size: 13px;
        font-weight: 650;
        text-decoration: none;
      }
      .qrveo-fallback-list__row a:hover {
        color: #0f766e;
        text-decoration: underline;
      }
      .qrveo-fallback-list__status {
        color: #0f766e;
        font-weight: 650;
      }
      .qrveo-fallback-list__edit {
        justify-self: end;
        padding: 6px 10px;
        border: 1px solid #b9cec4;
        border-radius: 8px;
      }
      .qrveo-fallback-active .empty-state,
      .qrveo-fallback-active .empty-tips-container {
        display: none !important;
      }
      @media (min-width: 900px) and (max-height: 900px) {
        .custom-page-page .page-workspace-hero {
          display: none !important;
        }
        .custom-page-page .page-section-header {
          margin-bottom: 12px !important;
        }
        .custom-page-page .filter-bar {
          margin-bottom: 12px !important;
        }
      }
      @media (max-width: 720px) {
        .qrveo-cases-hero {
          min-height: 0;
          background:
            linear-gradient(
              90deg,
              rgb(255 255 255 / 96%),
              rgb(255 255 255 / 84%)
            ),
            url('/images/cases-industries-bg.jpg') center / cover no-repeat
            !important;
        }
        .qrveo-plans-hero {
          min-height: 0;
          background:
            linear-gradient(
              90deg,
              rgb(255 255 255 / 96%),
              rgb(255 255 255 / 84%)
            ),
            url('/images/plans-pricing-bg.jpg') 72% center / cover no-repeat
            !important;
        }
        .qrveo-trial-hero {
          min-height: 0;
          background:
            linear-gradient(
              90deg,
              rgb(255 255 255 / 96%),
              rgb(255 255 255 / 84%)
            ),
            url('/images/trial-14-days-bg.jpg') 72% center / cover no-repeat
            !important;
        }
      }
      @media (max-width: 720px) {
        .qrveo-fallback-list__row {
          grid-template-columns: 1fr auto;
        }
        .qrveo-fallback-list__row > :nth-child(2),
        .qrveo-fallback-list__row > :nth-child(3) {
          display: none;
        }
      }
      .qrveo-user-plan-item:hover,
      .qrveo-user-plan-item:focus-visible {
        background: #e8eee9;
        color: #064e3b;
        outline: none;
      }
      .qrveo-user-plan-item span:last-child {
        opacity: 0;
        transform: translateX(-4px);
        transition: opacity 150ms ease, transform 150ms ease;
      }
      .qrveo-user-plan-item:hover span:last-child,
      .qrveo-user-plan-item:focus-visible span:last-child {
        opacity: 1;
        transform: translateX(0);
      }
      .plv-dropdown-menu .plv-dropdown-item {
        color: #202724 !important;
        font-family: inherit !important;
        font-size: 14px !important;
        font-weight: 500 !important;
        min-height: 43px;
      }
      html.qrveo-embed-site-a .app-header {
        display: none !important;
      }
      html.qrveo-embed-site-a .app-main__home-nav {
        display: none !important;
      }
      html.qrveo-embed-site-a .app-container {
        height: 100vh !important;
        background: #faf9f6 !important;
      }
      html.qrveo-embed-site-a .app-main {
        min-height: 100vh;
        padding-top: 22px;
        background: #faf9f6 !important;
      }
      html.qrveo-embed-site-a .app-main::before {
        display: none !important;
        content: none !important;
      }
      html.qrveo-embed-site-a .app-main > * {
        position: static;
        z-index: auto;
      }
      html.qrveo-embed-site-a body,
      html.qrveo-embed-site-a #app,
      html.qrveo-embed-site-a .solution-page,
      html.qrveo-embed-site-a .solution-view {
        background: #faf9f6 !important;
      }
      html.qrveo-embed-site-a .solution-hero {
        background:
          radial-gradient(circle at 88% 4%, rgb(15 118 110 / 15%), transparent 34%),
          radial-gradient(circle at 5% 100%, rgb(15 118 110 / 12%), transparent 32%),
          linear-gradient(145deg, #ffffff, #e7f5f3)
          !important;
        box-shadow: 0 24px 70px rgb(17 94 89 / 8%) !important;
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
      }
      html.qrveo-embed-site-a .qrveo-trial-floating {
        display: none !important;
      }
      .qrveo-trial-dialog {
        width: min(520px, calc(100vw - 28px));
        padding: 0;
        border: 0;
        border-radius: 18px;
        box-shadow: 0 28px 80px rgb(15 23 42 / 32%);
      }
      .qrveo-trial-dialog::backdrop {
        background: rgb(15 23 42 / 48%);
        backdrop-filter: blur(3px);
      }
      .qrveo-trial-dialog form {
        padding: 26px;
        color: #172554;
        font: 14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .qrveo-trial-dialog h2 {
        margin: 0 0 8px;
        font-size: 22px;
      }
      .qrveo-trial-dialog p {
        margin: 0 0 18px;
        color: #64748b;
      }
      .qrveo-trial-dialog label {
        display: block;
        margin: 12px 0 6px;
        color: #334155;
        font-weight: 600;
      }
      .qrveo-trial-dialog input {
        width: 100%;
        height: 44px;
        box-sizing: border-box;
        padding: 0 12px;
        border: 1px solid #dbe4eb;
        border-radius: 9px;
        outline: none;
      }
      .qrveo-trial-dialog input:focus {
        border-color: #14b8a6;
        box-shadow: 0 0 0 3px rgb(20 184 166 / 12%);
      }
      .qrveo-trial-dialog-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 20px;
      }
      .qrveo-trial-dialog-actions button {
        min-height: 42px;
        padding: 0 18px;
        border: 1px solid #dbe4eb;
        border-radius: 9px;
        background: #fff;
        color: #334155;
        font-weight: 600;
        cursor: pointer;
      }
      .qrveo-trial-dialog-actions button[type="submit"] {
        border-color: #0f766e;
        background: #0f766e;
        color: #fff;
      }
      .qrveo-trial-dialog-status {
        min-height: 20px;
        margin-top: 12px;
        color: #be123c;
      }
      @media (max-width: 640px) {
        .qrveo-trial-floating {
          right: 12px;
          bottom: 12px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function ensureTrialEntry() {
    if (currentPath() !== '/login' && currentPath() !== '/register') return;
    const loginMain =
      document.querySelector('.c-login__main') ||
      document.querySelector('.c-login');
    if (!loginMain) return;
    const copy = authCopy();
    const existing = document.querySelector('.qrveo-trial-entry');
    if (existing) {
      const button = existing.querySelector('button');
      const hint = existing.querySelector('p');
      if (button) button.textContent = copy.trial;
      if (hint) hint.textContent = copy.trialNote;
      const copyright = document.querySelector('.c-footer__info');
      const text = copyright?.firstChild;
      if (text?.nodeType === Node.TEXT_NODE) {
        text.nodeValue = `${copy.copyright} `;
      }
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'qrveo-trial-entry';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = copy.trial;
    button.addEventListener('click', () => startTrial(button));
    const hint = document.createElement('p');
    hint.textContent = copy.trialNote;
    wrap.append(button, hint);
    loginMain.appendChild(wrap);
    const copyright = document.querySelector('.c-footer__info');
    const text = copyright?.firstChild;
    if (text?.nodeType === Node.TEXT_NODE) {
      text.nodeValue = `${copy.copyright} `;
    }

    if (hasHashFlag('trial') && !autoStarted) {
      autoStarted = true;
      startTrial(button);
    }
  }

  function ensureOfficialBack() {
    const officialUrl = officialSiteUrl();
    const copy = authCopy();
    const makeLink = () => {
      const link = document.createElement('a');
      link.className = 'qrveo-official-back';
      link.href = officialUrl;
      link.textContent = copy.officialBack;
      link.setAttribute('aria-label', copy.officialBackLabel);
      return link;
    };

    const headerBrand = document.querySelector(
      '.app-header-nav > .brand-entry'
    );
    if (headerBrand) {
      const link = makeLink();
      link.classList.add('qrveo-official-back--header');
      headerBrand.replaceWith(link);
    } else {
      document.querySelectorAll('.qrveo-official-back').forEach((link) => {
        link.textContent = copy.officialBack;
        link.setAttribute('aria-label', copy.officialBackLabel);
      });
    }

    const loginBrand = document.querySelector('.c-header__logo');
    if (loginBrand && loginBrand.querySelector('img')) {
      loginBrand.replaceChildren(makeLink());
    }
  }

  function ensureNavigationMigration() {
    const planLabels = new Set([
      labelPlansText(),
      '套餐',
      '方案',
      'Plans',
      'Solutions',
      'Planes',
      'Soluciones',
      'プラン',
      'ソリューション',
      '요금제',
      '솔루션'
    ]);
    document
      .querySelectorAll(
        '.primary-nav a[href*="/solutions/cases"], .mobile-primary-nav a[href*="/solutions/cases"]'
      )
      .forEach((link) => {
        const item = link.closest('.nav-dropdown__item');
        if (item) item.remove();
      });

    document.querySelectorAll('.primary-nav > .nav-group').forEach((group) => {
      const label = group.querySelector('.nav-trigger__label');
      if (label && planLabels.has(label.textContent.trim())) {
        group.remove();
      }
    });

    document
      .querySelectorAll('.mobile-primary-nav .mobile-nav-group')
      .forEach((group) => {
        const label = group.querySelector(
          '.mobile-nav-group__label > span:first-child'
        );
        if (label && planLabels.has(label.textContent.trim())) {
          group.remove();
        }
      });
  }

  function ensureOverviewNavigation() {
    if (!window.localStorage.getItem(TOKEN_KEY)) return;
    document
      .querySelectorAll('.primary-nav a, .mobile-primary-nav a')
      .forEach((link) => {
        if (
          !String(link.getAttribute('href') || '').includes('/overview') ||
          link.dataset.qrveoOverviewBound === 'true'
        ) {
          return;
        }
        link.dataset.qrveoOverviewBound = 'true';
        link.addEventListener(
          'click',
          (event) => {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (currentPath() === '/secure/overview') {
              window.dispatchEvent(new CustomEvent('overview:refresh'));
            } else {
              window.location.hash = '#/secure/overview';
            }
          },
          true
        );
      });
  }

  function labelPlansText() {
    const language = (document.documentElement.lang || 'zh').toLowerCase();
    if (language.startsWith('en')) return 'Plans';
    if (language.startsWith('es')) return 'Planes';
    if (language.startsWith('ja')) return 'プラン';
    if (language.startsWith('ko')) return '요금제';
    return '套餐';
  }

  function ensureUserMenuPlans() {
    const menu = Array.from(
      document.querySelectorAll(
        '.dropdown-box--user .plv-dropdown-menu, .plv-dropdown-menu'
      )
    ).find((node) => getComputedStyle(node).display !== 'none');
    if (!menu || menu.querySelector('.qrveo-user-plan-item')) return;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'qrveo-user-plan-item';
    item.innerHTML = `<span>${labelPlansText()}</span><span aria-hidden="true">→</span>`;
    item.addEventListener('click', () => {
      window.location.hash = '#/solutions/plans';
    });
    menu.prepend(item);
  }

  function ensureUserMenuHover() {
    const group = document.querySelector('.dropdown-box--user');
    const trigger = group?.querySelector('.user-trigger');
    if (!group || !trigger || group.dataset.qrveoHoverBound === 'true') {
      return;
    }
    group.dataset.qrveoHoverBound = 'true';
    const isMenuOpen = () =>
      Array.from(document.querySelectorAll('.plv-dropdown-menu')).some(
        (menu) => menu.getClientRects().length > 0
      );
    let closeTimer = 0;
    group.addEventListener('mouseenter', () => {
      window.clearTimeout(closeTimer);
      if (!isMenuOpen()) trigger.click();
      window.setTimeout(ensureUserMenuPlans, 30);
    });
    group.addEventListener('mouseleave', () => {
      closeTimer = window.setTimeout(() => {
        const menuHovered = Array.from(
          document.querySelectorAll('.plv-dropdown-menu')
        ).some((menu) => menu.matches(':hover'));
        if (!group.matches(':hover') && !menuHovered && isMenuOpen()) {
          trigger.click();
        }
      }, 120);
    });
  }

  function recolorGeneratedQr() {
    const style =
      QR_STYLES.find((item) => item.id === qrStyleId) || QR_STYLES[0];
    document.querySelectorAll('.gen-qr').forEach((card) => {
      QR_STYLES.forEach((item) =>
        card.classList.toggle(`is-${item.id}`, item.id === qrStyleId)
      );
    });
    document.querySelectorAll('.gen-qr__host canvas').forEach((canvas) => {
      try {
        const context = canvas.getContext('2d');
        if (!context || !canvas.width || !canvas.height) return;
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = image.data;
        let changed = false;
        for (let index = 0; index < pixels.length; index += 4) {
          if (pixels[index + 3] === 0) continue;
          const red = pixels[index];
          const green = pixels[index + 1];
          const blue = pixels[index + 2];
          if (red > 244 && green > 244 && blue > 244) continue;
          const target = style.color;
          if (
            red !== target[0] ||
            green !== target[1] ||
            blue !== target[2]
          ) {
            pixels[index] = target[0];
            pixels[index + 1] = target[1];
            pixels[index + 2] = target[2];
            changed = true;
          }
        }
        if (changed) {
          context.putImageData(image, 0, 0);
        }
      } catch {
        // A tainted canvas must remain untouched so the QR stays scannable.
      }
    });
  }

  function ensureQrSizeOptions() {
    document
      .querySelectorAll('.gen-option select.gen-select')
      .forEach((select) => {
        select.querySelectorAll('option').forEach((option) => {
          if (option.value === 'S') {
            option.textContent = '240px';
          } else if (option.value === 'M') {
            option.textContent = '360px';
          } else if (option.value === 'L') {
            option.remove();
          }
        });
      });
  }

  function ensureQrStylePicker() {
    const options = document.querySelector('.gen-options');
    const inputPanel = document.querySelector('.gen-studio__input');
    if (!options || !inputPanel) return;
    let picker = inputPanel.querySelector('.gen-style-picker');
    if (!picker) {
      picker = document.createElement('div');
      picker.className = 'gen-style-picker';
      const copy = qrStyleCopy();
      picker.innerHTML = `
        <div class="gen-style-picker__head">
          <strong>${copy.title}</strong>
          <span></span>
        </div>
        <div class="gen-style-list" role="radiogroup" aria-label="${copy.groupLabel}"></div>
      `;
      const list = picker.querySelector('.gen-style-list');
      QR_STYLES.forEach((style) => {
        const copy = qrStyleCopy();
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'gen-style-option';
        button.dataset.qrStyleId = style.id;
        button.setAttribute('aria-label', copy.labels[style.id]);
        button.setAttribute('aria-pressed', 'false');
        const preview = document.createElement('span');
        preview.className = `gen-style-option__preview is-${style.id}`;
        preview.setAttribute('aria-hidden', 'true');
        if (style.id === 'classic') {
          preview.textContent = '×';
        } else {
          const matrix = document.createElement('span');
          matrix.className = 'gen-style-option__matrix';
          preview.appendChild(matrix);
        }
        const name = document.createElement('small');
        name.textContent = copy.labels[style.id];
        button.append(preview, name);
        button.addEventListener('click', () => selectQrStyle(style.id));
        list.appendChild(button);
      });
      options.insertAdjacentElement('afterend', picker);
    }
    syncQrStylePicker(picker);
  }

  function syncQrStylePicker(picker) {
    const copy = qrStyleCopy();
    const selected =
      QR_STYLES.find((style) => style.id === qrStyleId) || QR_STYLES[0];
    const title = picker.querySelector('.gen-style-picker__head strong');
    if (title) title.textContent = copy.title;
    const list = picker.querySelector('.gen-style-list');
    if (list) list.setAttribute('aria-label', copy.groupLabel);
    const label = picker.querySelector('.gen-style-picker__head span');
    if (label) label.textContent = copy.labels[selected.id];
    picker.querySelectorAll('[data-qr-style-id]').forEach((button) => {
      const active = button.dataset.qrStyleId === qrStyleId;
      const styleLabel = copy.labels[button.dataset.qrStyleId];
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', styleLabel);
      const name = button.querySelector('small');
      if (name) name.textContent = styleLabel;
    });
  }

  function selectQrStyle(id) {
    if (!QR_STYLES.some((style) => style.id === id)) return;
    qrStyleId = id;
    try {
      window.localStorage.setItem(QR_STYLE_KEY, id);
    } catch {
      // The visual selection still works when storage is unavailable.
    }
    const picker = document.querySelector('.gen-style-picker');
    if (picker) syncQrStylePicker(picker);
    recolorGeneratedQr();
  }

  function buildUpgradeDialog() {
    if (document.getElementById('qrveo-trial-upgrade-dialog')) return;
    const copy = authCopy();
    const dialog = document.createElement('dialog');
    dialog.id = 'qrveo-trial-upgrade-dialog';
    dialog.className = 'qrveo-trial-dialog';
    dialog.innerHTML = `
      <form>
        <h2>${copy.upgrade}</h2>
        <p>${copy.upgradeNote}</p>
        <label for="qrveo-trial-email">${copy.email}</label>
        <input id="qrveo-trial-email" type="email" required maxlength="50" autocomplete="email">
        <label for="qrveo-trial-name">${copy.name}</label>
        <input id="qrveo-trial-name" required maxlength="64" autocomplete="name">
        <label for="qrveo-trial-company">${copy.company}</label>
        <input id="qrveo-trial-company" maxlength="255" autocomplete="organization">
        <label for="qrveo-trial-password">${copy.password}</label>
        <input id="qrveo-trial-password" type="password" required minlength="8" maxlength="20" autocomplete="new-password" pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,20}">
        <label for="qrveo-trial-password-confirm">${copy.confirmPassword}</label>
        <input id="qrveo-trial-password-confirm" type="password" required minlength="8" maxlength="20" autocomplete="new-password">
        <p class="qrveo-trial-dialog-status" role="status"></p>
        <div class="qrveo-trial-dialog-actions">
          <button type="button" data-close>${copy.later}</button>
          <button type="submit">${copy.upgradeSubmit}</button>
        </div>
      </form>
    `;
    const status = dialog.querySelector('.qrveo-trial-dialog-status');
    dialog.querySelector('[data-close]').addEventListener('click', () => {
      dialog.close();
    });
    dialog.querySelector('form').addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      const email = dialog.querySelector('#qrveo-trial-email').value.trim();
      const name = dialog.querySelector('#qrveo-trial-name').value.trim();
      const company = dialog.querySelector('#qrveo-trial-company').value.trim();
      const password = dialog.querySelector('#qrveo-trial-password').value;
      const confirmPassword = dialog.querySelector(
        '#qrveo-trial-password-confirm'
      ).value;
      if (password !== confirmPassword) {
        status.textContent = authCopy().passwordMismatch;
        return;
      }
      busy = true;
      const submit = dialog.querySelector('button[type="submit"]');
      submit.disabled = true;
      submit.textContent = authCopy().upgrading;
      status.textContent = '';
      try {
        const data = await api('/auth/trial/upgrade', {
          method: 'POST',
          body: JSON.stringify({
            email,
            name,
            company,
            password,
            confirmPassword
          })
        });
        if (!data.token) {
          throw new Error(authCopy().sessionMissing);
        }
        window.localStorage.setItem(TOKEN_KEY, data.token);
        window.localStorage.removeItem(TRIAL_KEY);
        dialog.close();
        setNotice(authCopy().upgraded);
        window.setTimeout(() => window.location.reload(), 300);
      } catch (error) {
        status.textContent = error.message || authCopy().upgradeFailed;
        submit.disabled = false;
        submit.textContent = authCopy().upgradeSubmit;
      } finally {
        busy = false;
      }
    });
    document.body.appendChild(dialog);
  }

  function ensureUpgradeEntry() {
    const session = trialSession();
    const token = window.localStorage.getItem(TOKEN_KEY);
    const existing = document.querySelector('.qrveo-trial-floating');
    if (!session || !token || currentPath().startsWith('/login')) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    buildUpgradeDialog();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'qrveo-trial-floating';
    button.textContent = authCopy().upgrade;
    button.addEventListener('click', () => {
      const dialog = document.getElementById('qrveo-trial-upgrade-dialog');
      dialog.showModal();
    });
    document.body.appendChild(button);
  }

  function ensureTrialAccountAccess() {
    const token = window.localStorage.getItem(TOKEN_KEY) || '';
    const isTrial = Boolean(trialSession()) && tokenInfo(token).isTrial;
    document.documentElement.classList.toggle(
      'qrveo-trial-session-active',
      isTrial
    );
    if (!isTrial) return;
    document
      .querySelectorAll('.complete-information-form')
      .forEach((form) => {
        const dialog = form.closest('.plv-dialog');
        if (!dialog) return;
        dialog.style.display = 'none';
        dialog.setAttribute('aria-hidden', 'true');
      });
    document.body.style.overflow = '';
  }

  function localizedDynamicContentLabel(value) {
    const language =
      window.localStorage.getItem('cuplayer-admin-language') || 'es_ES';
    const source = String(value || '').trim();
    if (!source) return '';
    for (const group of Object.values(DYNAMIC_CONTENT_LABELS)) {
      if (Object.values(group).includes(source)) {
        return group[language] || group.en_US;
      }
    }
    return '';
  }

  function ensureDynamicContentLabelsLocalized() {
    const path = currentPath();
    if (
      ![
        '/secure/video',
        '/secure/category',
        '/secure/user-video-category',
        '/secure/user',
        '/secure/user-tags',
        '/secure/user-messages',
        '/secure/material'
      ].some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
    ) {
      return;
    }
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          const parent = node.parentElement;
          if (
            !parent ||
            parent.closest(
              'script,style,textarea,input,[contenteditable="true"]'
            )
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          return localizedDynamicContentLabel(node.nodeValue)
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT;
        }
      }
    );
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const source = String(node.nodeValue || '');
      const trimmed = source.trim();
      const translated = localizedDynamicContentLabel(trimmed);
      if (translated && trimmed !== translated) {
        node.nodeValue = source.replace(trimmed, translated);
      }
    });
    document
      .querySelectorAll('[title], [aria-label], [placeholder], [alt]')
      .forEach((element) => {
        for (const attribute of [
          'title',
          'aria-label',
          'placeholder',
          'alt'
        ]) {
          const value = element.getAttribute(attribute);
          const translated = localizedDynamicContentLabel(value);
          if (translated && translated !== value) {
            element.setAttribute(attribute, translated);
          }
        }
      });
  }

  function ensureOverviewHome() {
    if (
      currentPath() !== '/' ||
      !window.localStorage.getItem(TOKEN_KEY)
    ) {
      return;
    }
    const raw = window.location.hash.replace(/^#/, '');
    const queryIndex = raw.indexOf('?');
    const query = queryIndex >= 0 ? raw.slice(queryIndex) : '';
    window.location.replace(`#/secure/overview${query}`);
  }

  let lastCustomPageRefreshAt = 0;

  function refreshCustomPageList() {
    const root = document.querySelector('.custom-page-page');
    const setupState = root?.__vue__?._setupState;
    if (typeof setupState?.fetchList === 'function') {
      setupState.fetchList();
      lastCustomPageRefreshAt = Date.now();
      return true;
    }
    return false;
  }

  function ensureCustomPageListRefresh() {
    if (currentPath() !== '/secure/custom-page') return;
    const actions = document.querySelector('.filter-bar .right-actions');
    if (!actions || actions.querySelector('.qrveo-custom-page-refresh')) {
      return;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'qrveo-custom-page-refresh';
    button.textContent = '↻ 刷新列表';
    button.addEventListener('click', () => {
      if (refreshCustomPageList()) {
        button.classList.add('is-loading');
        button.disabled = true;
        window.setTimeout(() => {
          button.classList.remove('is-loading');
          button.disabled = false;
        }, 700);
        return;
      }
      window.location.reload();
    });
    actions.prepend(button);
  }

  function ensureCasesHeroBackground() {
    if (currentPath() !== '/solutions/cases') return;
    const hero =
      document.querySelector('.solution-page .solution-hero') ||
      document.querySelector('.solution-hero');
    if (!hero) return;
    hero.classList.add('qrveo-cases-hero');
    const mobile = window.innerWidth <= 720;
    const overlay = mobile
      ? 'linear-gradient(90deg, rgba(255,255,255,.96), rgba(255,255,255,.84))'
      : 'linear-gradient(90deg, rgba(255,255,255,.97) 0%, rgba(255,255,255,.93) 42%, rgba(255,255,255,.62) 68%, rgba(255,255,255,.18) 100%)';
    hero.style.setProperty(
      'background-image',
      `${overlay}, url("/images/cases-industries-bg.jpg")`,
      'important'
    );
    hero.style.setProperty('background-size', 'cover', 'important');
    hero.style.setProperty(
      'background-position',
      mobile ? 'center' : '72% center',
      'important'
    );
    hero.style.setProperty('background-repeat', 'no-repeat', 'important');
    hero.style.setProperty('min-height', mobile ? '0' : '340px', 'important');
  }

  function ensurePlansHeroBackground() {
    if (currentPath() !== '/solutions/plans') return;
    const hero =
      document.querySelector('.solution-page .solution-hero') ||
      document.querySelector('.solution-hero');
    if (!hero) return;
    hero.classList.add('qrveo-plans-hero');
    const mobile = window.innerWidth <= 720;
    const overlay = mobile
      ? 'linear-gradient(90deg, rgba(255,255,255,.96), rgba(255,255,255,.84))'
      : 'linear-gradient(90deg, rgba(255,255,255,.97) 0%, rgba(255,255,255,.93) 42%, rgba(255,255,255,.62) 68%, rgba(255,255,255,.18) 100%)';
    hero.style.setProperty(
      'background-image',
      `${overlay}, url("/images/plans-pricing-bg.jpg")`,
      'important'
    );
    hero.style.setProperty('background-size', 'cover', 'important');
    hero.style.setProperty(
      'background-position',
      mobile ? '72% center' : '76% center',
      'important'
    );
    hero.style.setProperty('background-repeat', 'no-repeat', 'important');
    hero.style.setProperty('min-height', mobile ? '0' : '340px', 'important');
  }

  function ensureTrialHeroBackground() {
    if (currentPath() !== '/solutions/trial') return;
    const hero =
      document.querySelector('.solution-page .solution-hero') ||
      document.querySelector('.solution-hero');
    if (!hero) return;
    hero.classList.add('qrveo-trial-hero');
    const mobile = window.innerWidth <= 720;
    const overlay = mobile
      ? 'linear-gradient(90deg, rgba(255,255,255,.96), rgba(255,255,255,.84))'
      : 'linear-gradient(90deg, rgba(255,255,255,.97) 0%, rgba(255,255,255,.93) 42%, rgba(255,255,255,.62) 68%, rgba(255,255,255,.18) 100%)';
    hero.style.setProperty(
      'background-image',
      `${overlay}, url("/images/trial-14-days-bg.jpg")`,
      'important'
    );
    hero.style.setProperty('background-size', 'cover', 'important');
    hero.style.setProperty(
      'background-position',
      mobile ? '72% center' : '74% center',
      'important'
    );
    hero.style.setProperty('background-repeat', 'no-repeat', 'important');
    hero.style.setProperty('min-height', mobile ? '0' : '340px', 'important');
  }

  function currentTokenEmail() {
    const token = window.localStorage.getItem(TOKEN_KEY) || '';
    const encodedPayload = token.split('.')[1];
    if (!encodedPayload) return '';
    try {
      const normalized = encodedPayload
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(encodedPayload.length / 4) * 4, '=');
      const payload = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(normalized), (char) => char.charCodeAt(0))
        )
      );
      return typeof payload?.email === 'string' ? payload.email : '';
    } catch {
      return '';
    }
  }

  function ensureCustomPageEmptyAccountHint() {
    if (currentPath() !== '/secure/custom-page') return;
    const tips = document.querySelector(
      '.empty-tips-container .empty-tips'
    );
    if (!tips || tips.querySelector('.qrveo-empty-account')) return;
    const account = currentTokenEmail();
    const box = document.createElement('div');
    box.className = 'qrveo-empty-account';
    box.append('当前账号：');
    const value = document.createElement('strong');
    value.textContent = account || '未识别账号';
    box.append(value, document.createElement('br'));
    box.append(
      '如果这里不是你创建页面时使用的账号，请从官网使用原账号登录后再查看。'
    );
    tips.prepend(box);
  }

  let fallbackListScope = '';

  async function renderCustomPageFallback(force = false) {
    if (currentPath() !== '/secure/custom-page') return;
    const token = window.localStorage.getItem(TOKEN_KEY) || '';
    const root = document.querySelector('.custom-page-page');
    const filterBar = root?.querySelector('.filter-bar');
    if (!token || !root || !filterBar) return;
    try {
      const response = await fetch(
        `${apiBase()}/custom-page/list?page=1&pageSize=50&keyword=`,
        {
          headers: {
            Accept: 'application/json',
            [TOKEN_KEY]: token
          },
          credentials: 'include',
          cache: 'no-store'
        }
      );
      const payload = await response.json().catch(() => null);
      if (
        !response.ok ||
        payload?.success !== true ||
        ![0, 200].includes(Number(payload.statusCode))
      ) {
        return;
      }
      const pages = payload.data?.list || [];
      const renderedNames = Array.from(
        root.querySelectorAll(
          '.custom-page-table .clickable-title'
        )
      ).map((node) => String(node.textContent || '').trim());
      const fullyRendered =
        pages.length > 0 &&
        pages.every((page) => renderedNames.includes(page.pageName));
      let fallback = root.querySelector('.qrveo-fallback-list');
      if (!pages.length || fullyRendered) {
        fallback?.remove();
        root.classList.remove('qrveo-fallback-active');
        return;
      }
      if (fallback && !force) return;
      if (!fallback) {
        fallback = document.createElement('section');
        fallback.className = 'qrveo-fallback-list';
        filterBar.insertAdjacentElement('afterend', fallback);
      }
      fallback.replaceChildren();
      const head = document.createElement('div');
      head.className = 'qrveo-fallback-list__head';
      const title = document.createElement('strong');
      title.textContent = `已发布与草稿聚合页（${pages.length}）`;
      const refresh = document.createElement('button');
      refresh.type = 'button';
      refresh.textContent = '刷新';
      refresh.addEventListener('click', () => {
        void renderCustomPageFallback(true);
      });
      head.append(title, refresh);
      fallback.appendChild(head);
      pages.forEach((page) => {
        const row = document.createElement('div');
        row.className = 'qrveo-fallback-list__row';
        const name = document.createElement('a');
        name.href = `#/secure/custom-page/edit/${encodeURIComponent(page.id)}`;
        name.textContent = page.pageName || '未命名页面';
        const status = document.createElement('span');
        status.className = 'qrveo-fallback-list__status';
        status.textContent =
          page.status === 'published' ? '已发布' : '未发布';
        const created = document.createElement('span');
        created.textContent = page.createdAt
          ? new Date(page.createdAt).toLocaleString()
          : '-';
        const edit = document.createElement('a');
        edit.className = 'qrveo-fallback-list__edit';
        edit.href = name.href;
        edit.textContent = '编辑';
        row.append(name, status, created, edit);
        fallback.appendChild(row);
      });
      const total = root.querySelector(
        '.page-workspace-hero__total strong'
      );
      if (total) total.textContent = String(pages.length);
      const summary = root.querySelectorAll('.page-summary strong');
      if (summary[0]) {
        summary[0].textContent = String(
          pages.filter((page) => page.status === 'published').length
        );
      }
      if (summary[1]) {
        summary[1].textContent = String(
          pages.filter((page) => page.status !== 'published').length
        );
      }
      root.classList.add('qrveo-fallback-active');
    } catch {
      // Keep the native list as the only surface when the compatibility fetch fails.
    }
  }

  function ensureCustomPageFallbackList() {
    if (currentPath() !== '/secure/custom-page') return;
    const token = window.localStorage.getItem(TOKEN_KEY) || '';
    const scope = `${window.location.hash}|${token}`;
    if (scope === fallbackListScope) return;
    fallbackListScope = scope;
    window.setTimeout(() => {
      void renderCustomPageFallback();
    }, 2200);
  }

  function refreshCustomPageAfterResume() {
    if (document.hidden || currentPath() !== '/secure/custom-page') return;
    if (Date.now() - lastCustomPageRefreshAt < 1500) return;
    window.setTimeout(refreshCustomPageList, 40);
  }

  function render() {
    syncAuthRouteState();
    syncEmbeddedLanguage();
    if (hasHashFlag('embed')) {
      document.documentElement.classList.add('qrveo-embed-site-a');
    }
    syncSharedSession();
    ensureOverviewHome();
    ensureStyles();
    ensureOfficialBack();
    ensureNavigationMigration();
    ensureOverviewNavigation();
    ensureUserMenuPlans();
    ensureUserMenuHover();
    ensureQrSizeOptions();
    ensureQrStylePicker();
    recolorGeneratedQr();
    ensureCasesHeroBackground();
    ensurePlansHeroBackground();
    ensureTrialHeroBackground();
    ensureCustomPageListRefresh();
    ensureCustomPageEmptyAccountHint();
    ensureCustomPageFallbackList();
    ensureTrialEntry();
    ensureUpgradeEntry();
    ensureTrialAccountAccess();
    ensureDynamicContentLabelsLocalized();
    finishEntryBootstrap();
  }

  window.addEventListener('hashchange', render);
  bindAuthRouteTransition();
  window.addEventListener('popstate', render);
  window.addEventListener('focus', refreshCustomPageAfterResume);
  document.addEventListener(
    'visibilitychange',
    refreshCustomPageAfterResume
  );
  document.addEventListener('DOMContentLoaded', render);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render, { once: true });
  } else {
    render();
  }
  window.setInterval(render, 1200);
})();
