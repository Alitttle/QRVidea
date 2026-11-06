import assert from 'node:assert/strict'
import test from 'node:test'
import { viewerFormSubmitErrorMessage } from './viewerFormSubmitErrorMessage.ts'

test('viewerFormSubmitErrorMessage maps code + params (en-US)', () => {
  const msg = viewerFormSubmitErrorMessage(
    {
      data: {
        statusCode: 400,
        code: 'VIEWER_FORM_FIELD_REQUIRED',
        params: { fieldKey: 'x', fieldLabel: 'Name' },
        message: '字段"Name"为必填项',
      },
    },
    'en-US',
  )
  assert.equal(msg, '"Name" is required')
})

test('viewerFormSubmitErrorMessage uses maxLength (ja-JP)', () => {
  const msg = viewerFormSubmitErrorMessage(
    {
      data: {
        code: 'VIEWER_FORM_TEXT_MAX_LENGTH',
        params: { fieldKey: 'bio', fieldLabel: '自己紹介', maxLength: 10 },
        message: '兜底',
      },
    },
    'ja-JP',
  )
  assert.match(msg, /10/)
  assert.match(msg, /自己紹介/)
})

test('viewerFormSubmitErrorMessage falls back to message when no code', () => {
  assert.equal(
    viewerFormSubmitErrorMessage({ data: { message: '仅中文' } }, 'en-US'),
    '仅中文',
  )
})

test('viewerFormSubmitErrorMessage generic when empty', () => {
  const msg = viewerFormSubmitErrorMessage({}, 'en-US')
  assert.equal(msg, 'Submission failed. Please try again.')
})
