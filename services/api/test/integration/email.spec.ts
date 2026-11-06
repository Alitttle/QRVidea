import { sendMsgToEmail } from '../../src/common/email';

describe('Email Integration Tests', () => {
  it('should send HTML email to real address', async () => {
    const testOptions = {
      email: '729563536@qq.com',
      subject: 'Test HTML Email',
      html: '<h1>Test Email</h1><p>This is a test email sent at: ' + new Date().toLocaleString() + '</p>',
      type: 'html' as const,
    };

    const result = await sendMsgToEmail(testOptions);

    expect(result).toBeDefined();
    expect(result.messageId).toBeDefined();
    expect(result.accepted).toContain(testOptions.email);
    expect(result.rejected).toHaveLength(0);
  }, 1000000);

  it('should send text email to real address', async () => {
    const testOptions = {
      email: '729563536@qq.com',
      subject: 'Test Text Email',
      html: 'This is a test email in plain text. Sent at: ' + new Date().toLocaleString(),
      type: 'text' as const,
    };

    const result = await sendMsgToEmail(testOptions);

    expect(result).toBeDefined();
    expect(result.messageId).toBeDefined();
    expect(result.accepted).toContain(testOptions.email);
    expect(result.rejected).toHaveLength(0);
  }, 1000000);

  it('should send reset password email with proper format', async () => {
    const result = await sendMsgToEmail({
      "email": "729563536@qq.com",
      "subject": "请重置您管理账户的登录密码",
      "html": "\n          <div style=\"background-color:#f5f5f5;margin:0 auto;width:700px;\">\n            <div style=\"padding:22px 40px 10px;\">\n              酷播管理系统\n            </div>\n            <div style=\"background-color:#fff;margin:0 15px;padding:30px 25px;\">\n              <p style=\"font-size:14px;margin:0 0 15px 0;font-weight:bold;\">亲爱的yang，</p>\n              <p style=\"font-size:14px;margin:15px 0 20px 0;font-weight:bold;\">\n                欢迎使用酷播管理系统重置密码功能。\n                <span style=\"color:#ff6600;\">请点击以下链接重置您的密码（链接24小时内有效）：</span>\n              </p>\n              <div>\n                <a href=\"http://172.18.144.54:3010/resetPassword?user=729563536@qq.com&lip=3818ce42eecee26eaa25160dafb5432e&ts=1749700324048\" style=\"line-height:180%;padding:6px 20px;font-size:14px;background:#f09512;border-radius:2px;color:#fff;text-decoration:none;font-weight: bold;\">\n                  http://172.18.144.54:3010/resetPassword?user=729563536@qq.com&lip=3818ce42eecee26eaa25160dafb5432e&ts=1749700324048\n                </a>\n              </div>\n              <p style=\"margin:30px 0 3px 0;font-size:12px;\">如果点击无效，请复制下方网页地址到浏览器地址栏中打开：</p>\n              <p style=\"color:#808080;margin:3px 0 0 0;font-size:12px;\">http://172.18.144.54:3010/resetPassword?user=729563536@qq.com&lip=3818ce42eecee26eaa25160dafb5432e&ts=1749700324048</p>\n            </div>\n            <div style=\"padding:20px 40px;\">\n              <p style=\"color:#666;font-weight:bold;margin:0 0 10px 0;font-size:12px;\">为什么我会收到这封邮件？</p>\n              <p style=\"color:#666;margin:0 0 3px 0;font-size:12px;\">\n                您登录酷播系统时，忘记了密码，请求通过此电子邮箱进行密码重置，我们发送这封邮件，以确认您的确是发过请求。\n              </p>\n              <p style=\"color:#666;margin:3px 0 0 0;font-size:12px;\">\n                如果您并没有发过此请求，则可能是因为其他用户在尝试重置密码时误输入了您的电子邮箱而使您收到这封邮件，那么您可以放心的忽略此邮件，无需进一步采取任何操作。\n              </p>\n            </div>\n            <div style=\"padding:33px 0 20px 40px;margin:0;color:#999;\">\n              <p style=\"margin:0;font-size:12px;\">\n                此为系统邮件，请勿回复&nbsp;&nbsp;Copyright&nbsp;酷播管理系统&nbsp;&nbsp;All&nbsp;Right&nbsp;Reserved\n              </p>\n            </div>\n          </div>\n        ",
      "type": "html"
    });

    expect(result).toBeDefined();
    expect(result.messageId).toBeDefined();
    expect(result.accepted).toContain('729563536@qq.com');
    expect(result.rejected).toHaveLength(0);
  }, 1000000);
}); 