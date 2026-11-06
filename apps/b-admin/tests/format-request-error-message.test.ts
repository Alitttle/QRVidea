import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRequestErrorMessage } from '../src/request/plugin/format-request-error-message.ts';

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
  assert.equal(formatRequestErrorMessage({ message: [] }), '请求失败');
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
