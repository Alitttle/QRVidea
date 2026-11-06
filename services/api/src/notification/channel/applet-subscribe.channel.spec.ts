/**
 * 墨西哥不调用 Polyv 直播 / AI 代发。渠道始终关闭，send 不发网络请求。
 */
import { AppletSubscribeChannel } from './applet-subscribe.channel';
import { LOCAL_ERRCODE } from './notification-channel';

jest.mock('../../config/runtime-settings', () => ({
  getNotificationSetting: jest.fn(),
  getWxSetting: jest.fn().mockReturnValue({
    appId: '',
    appSecret: '',
  }),
}));

const apolloMock = jest.requireMock('../../config/runtime-settings') as {
  getNotificationSetting: jest.Mock;
};

const givenApolloNotification = (setting: {
  templateId?: string;
  keywordMap?: Record<string, string>;
}) => {
  apolloMock.getNotificationSetting.mockReturnValue({
    templateId: setting.templateId ?? '',
    keywordMap: setting.keywordMap ?? {},
  });
};

describe('AppletSubscribeChannel', () => {
  let channel: AppletSubscribeChannel;

  beforeEach(() => {
    channel = new AppletSubscribeChannel();
    givenApolloNotification({});
    global.fetch = jest.fn();
  });

  it('isEnabled 始终为 false', () => {
    givenApolloNotification({ templateId: 'TMPL-x' });

    expect(channel.isEnabled()).toBe(false);
    expect(channel.name).toBe('applet_subscribe');
  });

  it('send 不发请求，并返回渠道关闭', async () => {
    givenApolloNotification({ templateId: 'TMPL-x' });

    await expect(
      channel.send({
        openId: 'openid',
        page: 'pages/index/index',
        fields: { packageName: '专业版' },
      }),
    ).resolves.toEqual({
      ok: false,
      errcode: LOCAL_ERRCODE.TEMPLATE_NOT_CONFIGURED,
      errmsg: 'applet subscribe channel is disabled',
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('keyword 值超过 20 字符时截断', () => {
    const data = channel.buildTemplateData(
      { thing1: 'packageName' },
      { packageName: '一二三四五六七八九十一二三四五六七八九十一二三' },
    );

    expect(data.thing1.value).toHaveLength(20);
  });
});
