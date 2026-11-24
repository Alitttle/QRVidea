import { formatTemplate } from '../common/utils';
import {
  normalizeResetPasswordEmailLocale,
  RESET_PASSWORD_BRAND_NAME,
  type ResetPasswordEmailLocale,
} from './reset-password-email';

type RegisterVerificationEmailCopy = {
  subject: string;
  greeting: string;
  intro: string;
  codeLabel: string;
  footer: string;
};

const COPY: Record<ResetPasswordEmailLocale, RegisterVerificationEmailCopy> = {
  zh_CN: {
    subject: 'QRVidea 注册验证码',
    greeting: '您好，',
    intro: '您正在注册 QRVidea 账号，请使用以下验证码完成注册（3 分钟内有效）：',
    codeLabel: '验证码',
    footer:
      '此为系统邮件，请勿回复。如非本人操作，请忽略此邮件。Copyright QRVidea All Rights Reserved',
  },
  zh_TW: {
    subject: 'QRVidea 註冊驗證碼',
    greeting: '您好，',
    intro: '您正在註冊 QRVidea 帳號，請使用以下驗證碼完成註冊（3 分鐘內有效）：',
    codeLabel: '驗證碼',
    footer:
      '此為系統郵件，請勿回覆。如非本人操作，請忽略此郵件。Copyright QRVidea All Rights Reserved',
  },
  en_US: {
    subject: 'Your QRVidea registration code',
    greeting: 'Hello,',
    intro:
      'You are registering a QRVidea account. Use the code below to complete registration (valid for 3 minutes):',
    codeLabel: 'Verification code',
    footer:
      'This is an automated message. Please do not reply. If you did not request this, you can ignore this email. Copyright QRVidea All Rights Reserved',
  },
  es_ES: {
    subject: 'Código de verificación de registro QRVidea',
    greeting: 'Hola,',
    intro:
      'Estás registrando una cuenta QRVidea. Usa el siguiente código para completar el registro (válido durante 3 minutos):',
    codeLabel: 'Código de verificación',
    footer:
      'Este es un mensaje automático. No respondas. Si no solicitaste esto, ignora este correo. © QRVidea. Todos los derechos reservados.',
  },
  ko_KR: {
    subject: 'QRVidea 회원가입 인증 코드',
    greeting: '안녕하세요,',
    intro:
      'QRVidea 계정을 등록 중입니다. 아래 인증 코드로 가입을 완료하세요(3분간 유효):',
    codeLabel: '인증 코드',
    footer:
      '시스템 메일입니다. 회신하지 마세요. 본인이 요청하지 않았다면 무시하셔도 됩니다. Copyright QRVidea All Rights Reserved',
  },
  ja_JP: {
    subject: 'QRVidea 登録確認コード',
    greeting: 'こんにちは、',
    intro:
      'QRVidea アカウントの登録手続き中です。以下の確認コードで登録を完了してください（3分間有効）：',
    codeLabel: '確認コード',
    footer:
      'システムメールのため返信しないでください。心当たりがない場合は無視してください。Copyright QRVidea All Rights Reserved',
  },
};

export function buildRegisterVerificationEmail(options: {
  code: string;
  locale?: string;
}): { subject: string; html: string; locale: ResetPasswordEmailLocale } {
  const locale = normalizeResetPasswordEmailLocale(options.locale);
  const copy = COPY[locale];
  const params = { brand: RESET_PASSWORD_BRAND_NAME };

  const html = `
    <div style="background-color:#f5f5f5;margin:0 auto;width:700px;">
      <div style="padding:22px 40px 10px;">
        ${RESET_PASSWORD_BRAND_NAME}
      </div>
      <div style="background-color:#fff;margin:0 15px;padding:30px 25px;">
        <p style="font-size:14px;margin:0 0 15px 0;">${copy.greeting}</p>
        <p style="font-size:14px;margin:15px 0 20px 0;">${formatTemplate(copy.intro, params)}</p>
        <p style="font-size:14px;margin:0 0 8px 0;font-weight:bold;">${copy.codeLabel}</p>
        <p style="font-size:28px;margin:0 0 20px 0;font-weight:bold;letter-spacing:4px;">${options.code}</p>
      </div>
      <div style="padding:20px 40px;color:#999;">
        <p style="margin:0;font-size:12px;">${formatTemplate(copy.footer, params)}</p>
      </div>
    </div>
  `;

  return {
    subject: formatTemplate(copy.subject, params),
    html,
    locale,
  };
}
