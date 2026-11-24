import { formatTemplate } from '../common/utils';

export const RESET_PASSWORD_BRAND_NAME = 'QRVidea';

export const RESET_PASSWORD_EMAIL_LOCALES = [
  'zh_CN',
  'zh_TW',
  'en_US',
  'es_ES',
  'ko_KR',
  'ja_JP',
] as const;

export type ResetPasswordEmailLocale =
  (typeof RESET_PASSWORD_EMAIL_LOCALES)[number];

export const DEFAULT_RESET_PASSWORD_EMAIL_LOCALE: ResetPasswordEmailLocale =
  'es_ES';

type ResetPasswordEmailCopy = {
  subject: string;
  header: string;
  greeting: string;
  intro: string;
  linkHint: string;
  whyTitle: string;
  whyBody1: string;
  whyBody2: string;
  footer: string;
};

const COPY: Record<ResetPasswordEmailLocale, ResetPasswordEmailCopy> = {
  zh_CN: {
    subject: '请重置您 QRVidea 管理账户的登录密码',
    header: 'QRVidea',
    greeting: '亲爱的{name}，',
    intro:
      '欢迎使用 QRVidea 重置密码功能。请点击以下链接重置您的密码（链接 24 小时内有效）：',
    linkHint: '如果点击无效，请复制下方网页地址到浏览器地址栏中打开：',
    whyTitle: '为什么我会收到这封邮件？',
    whyBody1:
      '您登录 QRVidea 时忘记了密码，请求通过此电子邮箱进行密码重置，我们发送这封邮件，以确认您的确是发过请求。',
    whyBody2:
      '如果您并没有发过此请求，则可能是因为其他用户在尝试重置密码时误输入了您的电子邮箱而使您收到这封邮件，那么您可以放心地忽略此邮件，无需进一步采取任何操作。',
    footer:
      '此为系统邮件，请勿回复&nbsp;&nbsp;Copyright&nbsp;QRVidea&nbsp;&nbsp;All&nbsp;Right&nbsp;Reserved',
  },
  zh_TW: {
    subject: '請重設您 QRVidea 管理帳戶的登入密碼',
    header: 'QRVidea',
    greeting: '親愛的{name}，',
    intro:
      '歡迎使用 QRVidea 重設密碼功能。請點擊以下連結重設您的密碼（連結 24 小時內有效）：',
    linkHint: '如果點擊無效，請複製下方網頁地址到瀏覽器網址列中開啟：',
    whyTitle: '為什麼我會收到這封郵件？',
    whyBody1:
      '您登入 QRVidea 時忘記了密碼，請求透過此電子郵件進行密碼重設，我們發送這封郵件，以確認您的確是發過請求。',
    whyBody2:
      '如果您並沒有發過此請求，則可能是因為其他使用者在嘗試重設密碼時誤輸入了您的電子郵件而使您收到這封郵件，那麼您可以放心地忽略此郵件，無需進一步採取任何操作。',
    footer:
      '此為系統郵件，請勿回覆&nbsp;&nbsp;Copyright&nbsp;QRVidea&nbsp;&nbsp;All&nbsp;Right&nbsp;Reserved',
  },
  en_US: {
    subject: 'Reset your QRVidea admin account password',
    header: 'QRVidea',
    greeting: 'Dear {name},',
    intro:
      'You requested a password reset for your QRVidea account. Click the link below to reset your password (valid for 24 hours):',
    linkHint:
      'If the button does not work, copy and paste this URL into your browser:',
    whyTitle: 'Why did I receive this email?',
    whyBody1:
      'Someone requested a password reset for a QRVidea account using this email address. We sent this message to confirm the request came from you.',
    whyBody2:
      'If you did not make this request, another user may have entered your email by mistake. You can safely ignore this email.',
    footer:
      'This is an automated message. Please do not reply.&nbsp;&nbsp;Copyright&nbsp;QRVidea&nbsp;&nbsp;All&nbsp;Rights&nbsp;Reserved',
  },
  es_ES: {
    subject: 'Restablece la contraseña de tu cuenta QRVidea',
    header: 'QRVidea',
    greeting: 'Hola {name},',
    intro:
      'Solicitaste restablecer la contraseña de tu cuenta QRVidea. Haz clic en el siguiente enlace (válido durante 24 horas):',
    linkHint:
      'Si el enlace no funciona, copia y pega esta URL en tu navegador:',
    whyTitle: '¿Por qué recibí este correo?',
    whyBody1:
      'Alguien solicitó restablecer la contraseña de una cuenta QRVidea con esta dirección de correo. Te enviamos este mensaje para confirmar la solicitud.',
    whyBody2:
      'Si no realizaste esta solicitud, otro usuario pudo haber escrito tu correo por error. Puedes ignorar este mensaje con tranquilidad.',
    footer:
      'Este es un mensaje automático. No respondas.&nbsp;&nbsp;Copyright&nbsp;QRVidea&nbsp;&nbsp;All&nbsp;Rights&nbsp;Reserved',
  },
  ko_KR: {
    subject: 'QRVidea 관리 계정 비밀번호 재설정',
    header: 'QRVidea',
    greeting: '{name}님, 안녕하세요.',
    intro:
      'QRVidea 계정 비밀번호 재설정을 요청하셨습니다. 아래 링크를 클릭하세요(24시간 유효):',
    linkHint: '링크가 작동하지 않으면 아래 주소를 브라우저에 붙여넣으세요:',
    whyTitle: '이 메일을 받은 이유는 무엇인가요?',
    whyBody1:
      '이 이메일 주소로 QRVidea 계정 비밀번호 재설정이 요청되었습니다. 요청 확인을 위해 보내드린 메일입니다.',
    whyBody2:
      '요청하지 않으셨다면 다른 사용자가 이메일을 잘못 입력했을 수 있습니다. 이 메일은 무시하셔도 됩니다.',
    footer:
      '시스템 메일입니다. 회신하지 마세요.&nbsp;&nbsp;Copyright&nbsp;QRVidea&nbsp;&nbsp;All&nbsp;Rights&nbsp;Reserved',
  },
  ja_JP: {
    subject: 'QRVidea 管理アカウントのパスワード再設定',
    header: 'QRVidea',
    greeting: '{name} 様',
    intro:
      'QRVidea アカウントのパスワード再設定がリクエストされました。以下のリンクをクリックしてください（24時間有効）：',
    linkHint:
      'リンクが開かない場合は、下記の URL をブラウザに貼り付けてください：',
    whyTitle: 'このメールが届いた理由',
    whyBody1:
      'このメールアドレスで QRVidea アカウントのパスワード再設定がリクエストされました。ご本人確認のためお送りしています。',
    whyBody2:
      '心当たりがない場合は、他の方がメールアドレスを誤入力した可能性があります。このメールは無視して問題ありません。',
    footer:
      'システムメールのため返信しないでください。&nbsp;&nbsp;Copyright&nbsp;QRVidea&nbsp;&nbsp;All&nbsp;Rights&nbsp;Reserved',
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeResetPasswordEmailLocale(
  locale?: string,
): ResetPasswordEmailLocale {
  if (!locale?.trim()) {
    return DEFAULT_RESET_PASSWORD_EMAIL_LOCALE;
  }

  const normalized = locale.trim().replace(/-/g, '_');
  if (
    RESET_PASSWORD_EMAIL_LOCALES.includes(
      normalized as ResetPasswordEmailLocale,
    )
  ) {
    return normalized as ResetPasswordEmailLocale;
  }

  const lower = normalized.toLowerCase();
  if (lower.startsWith('zh')) {
    return lower.includes('tw') || lower.includes('hk') ? 'zh_TW' : 'zh_CN';
  }
  if (lower.startsWith('es')) return 'es_ES';
  if (lower.startsWith('ko')) return 'ko_KR';
  if (lower.startsWith('ja')) return 'ja_JP';
  if (lower.startsWith('en')) return 'en_US';

  return DEFAULT_RESET_PASSWORD_EMAIL_LOCALE;
}

export function buildResetPasswordEmail(options: {
  name: string;
  url: string;
  locale?: string;
}): { subject: string; html: string; locale: ResetPasswordEmailLocale } {
  const locale = normalizeResetPasswordEmailLocale(options.locale);
  const copy = COPY[locale];
  const safeName = escapeHtml(options.name || '');
  const safeUrl = escapeHtml(options.url);
  const params = { name: safeName, brand: RESET_PASSWORD_BRAND_NAME };

  const html = `
          <div style="background-color:#f5f5f5;margin:0 auto;width:700px;">
            <div style="padding:22px 40px 10px;">
              ${formatTemplate(copy.header, params)}
            </div>
            <div style="background-color:#fff;margin:0 15px;padding:30px 25px;">
              <p style="font-size:14px;margin:0 0 15px 0;font-weight:bold;">${formatTemplate(copy.greeting, params)}</p>
              <p style="font-size:14px;margin:15px 0 20px 0;font-weight:bold;">
                ${formatTemplate(copy.intro, params)}
              </p>
              <div>
                <a href="${options.url}" style="line-height:180%;padding:6px 20px;font-size:14px;background:#f09512;border-radius:2px;color:#fff;text-decoration:none;font-weight: bold;">
                  ${safeUrl}
                </a>
              </div>
              <p style="margin:30px 0 3px 0;font-size:12px;">${formatTemplate(copy.linkHint, params)}</p>
              <p style="color:#808080;margin:3px 0 0 0;font-size:12px;">${safeUrl}</p>
            </div>
            <div style="padding:20px 40px;">
              <p style="color:#666;font-weight:bold;margin:0 0 10px 0;font-size:12px;">${formatTemplate(copy.whyTitle, params)}</p>
              <p style="color:#666;margin:0 0 3px 0;font-size:12px;">
                ${formatTemplate(copy.whyBody1, params)}
              </p>
              <p style="color:#666;margin:3px 0 0 0;font-size:12px;">
                ${formatTemplate(copy.whyBody2, params)}
              </p>
            </div>
            <div style="padding:33px 0 20px 40px;margin:0;color:#999;">
              <p style="margin:0;font-size:12px;">
                ${formatTemplate(copy.footer, params)}
              </p>
            </div>
          </div>
        `;

  return {
    subject: formatTemplate(copy.subject, params),
    html,
    locale,
  };
}
