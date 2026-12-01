import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRequestErrorMessage } from '../src/request/plugin/format-request-error-message.ts';

test('captcha codes override backend copy in every locale and nested HTTP errors', () => {
  const error = { response: { data: { code: 'CAPTCHA_EXPIRED', message: '验证码已过期' } } };
  assert.equal(formatRequestErrorMessage(error, undefined, 'es_ES'), 'El código de verificación ha caducado.');
  assert.equal(formatRequestErrorMessage(error, undefined, 'en_US'), 'The verification code has expired.');
  for (const locale of ['es_ES', 'en_US', 'zh_CN', 'zh_TW', 'ja_JP', 'ko_KR']) {
    assert.ok(formatRequestErrorMessage(error, undefined, locale).length > 0);
  }
});

test(
  'Nest validation 400 with message array is shown as text, not empty toast',
  { timeout: 5000 },
  () => {
    const nestBody = {
      message: ['contactName should not be empty'],
      error: 'Bad Request',
      statusCode: 400
    };
    assert.equal(
      formatRequestErrorMessage(nestBody),
      'contactName should not be empty'
    );
  }
);

test('joins multiple Nest validation messages', { timeout: 5000 }, () => {
  assert.equal(
    formatRequestErrorMessage({
      message: [
        'orgName should not be empty',
        'contactName should not be empty'
      ]
    }),
    'orgName should not be empty；contactName should not be empty'
  );
});

test('uses string message from business fail body', { timeout: 5000 }, () => {
  assert.equal(
    formatRequestErrorMessage({ statusCode: 400, message: '用户不存在' }),
    '用户不存在'
  );
});

test('falls back when message is empty array', { timeout: 5000 }, () => {
  assert.equal(formatRequestErrorMessage({ message: [] }), 'Could not complete the request.');
});

test('generic failures follow the selected language, with English for unknown locales', () => {
  const expected = {
    es_ES: 'No se pudo completar la solicitud.',
    en_US: 'Could not complete the request.',
    zh_CN: '请求未能完成，请重试。',
    zh_TW: '請求未能完成，請重試。',
    ja_JP: 'リクエストを完了できませんでした。もう一度お試しください。',
    ko_KR: '요청을 완료하지 못했습니다. 다시 시도하세요.'
  };
  for (const [locale, message] of Object.entries(expected)) {
    assert.equal(formatRequestErrorMessage(null, undefined, locale), message);
    assert.equal(formatRequestErrorMessage(new Error('Network Error'), undefined, locale), message);
    assert.equal(formatRequestErrorMessage({ message: [] }, undefined, locale), message);
  }
  for (const locale of ['unknown', 'constructor', '__proto__']) {
    assert.equal(formatRequestErrorMessage(null, undefined, locale), expected.en_US);
    assert.equal(formatRequestErrorMessage({ code: 'CAPTCHA_INVALID' }, undefined, locale), 'Incorrect verification code.');
  }
});

test('upload and QR limits display in the selected language instead of the Spanish API text', () => {
  const error = { response: { data: {
    code: 'TRIAL_DURATION_LIMIT',
    message: 'Este espacio de invitado admite videos de hasta 3 minutos.'
  } } };
  assert.equal(formatRequestErrorMessage(error, undefined, 'zh_CN'), '访客工作区支持时长不超过 3 分钟的视频。');
  assert.equal(formatRequestErrorMessage(error, undefined, 'es-MX'), error.response.data.message);
  assert.equal(formatRequestErrorMessage(error, undefined, 'en_US'), 'A guest workspace supports videos up to 3 minutes long.');
  assert.equal(formatRequestErrorMessage({ data: { code: 'TRIAL_QR_LIMIT' } }, undefined, 'zh-CN'), '访客工作区最多可生成 3 个二维码。');
  assert.equal(formatRequestErrorMessage({ code: 'TRIAL_UNKNOWN', message: 'Texto del servidor.' }, undefined, 'zh_CN'), '请求未能完成，请重试。');
});

test('shows server business details ahead of the HTTP error wrapper', () => {
  assert.equal(formatRequestErrorMessage({
    message: 'Request failed with status code 400',
    response: { data: { message: 'El archivo supera el tamaño permitido.' } }
  }), 'El archivo supera el tamaño permitido.');
  assert.equal(formatRequestErrorMessage({
    message: 'Network Error',
    data: { message: ['El nombre es obligatorio.', 'El correo no es válido.'] }
  }), 'El nombre es obligatorio.；El correo no es válido.');
});

test('empty HTTP failures use localized or explicit fallback without exposing transport errors', () => {
  const error = new Error('Request failed with status code 503');
  assert.equal(formatRequestErrorMessage(error, undefined, 'en_US'), 'Could not complete the request.');
  assert.equal(formatRequestErrorMessage(error, 'Vuelve a intentar la carga.'), 'Vuelve a intentar la carga.');
});

test('hides low-level request plugin errors behind UI copy', { timeout: 5000 }, () => {
  assert.equal(
    formatRequestErrorMessage(
      new Error('status-code-plugin error: result.data is undefined'),
      '获取验证码失败'
    ),
    '获取验证码失败'
  );
});
