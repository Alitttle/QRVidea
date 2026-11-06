/**
 * WS5 验收点 8 —— `GET /notification/applet-config`（D12：templateId 走配置，小程序不得硬编码）
 *
 * 契约：
 *   - 返回 Apollo `notification.applet.templateId`；
 *   - 模板未配置（阻塞项：运营还没核实「账户余额提醒」是否可用）→ enabled=false + templateIds=[]，
 *     小程序据此**不调** wx.requestSubscribeMessage（否则会吃 20002/20003 报错）；
 *   - 接口挂管理端 token 鉴权（手机版所有接口都走 x-auth-token + ManageAuthGuard，T6）；
 *   - 不返回「剩余条数」（微信没有查询配额的接口，D12：不做额度记账）。
 */
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { RequestMethod } from '@nestjs/common';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { ManageAuthGuard } from '../auth/guards/manage.guard';

const PATH_METADATA = 'path';
const METHOD_METADATA = 'method';
const GUARDS_METADATA = '__guards__';

describe('NotificationController applet-config（WS5 验收点 8）', () => {
  let controller: NotificationController;
  let serviceMock: { getAppletConfig: jest.Mock };

  beforeEach(async () => {
    serviceMock = { getAppletConfig: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationController],
      providers: [{ provide: NotificationService, useValue: serviceMock }],
    }).compile();

    controller = module.get(NotificationController);
  });

  it('注册为 GET notification/applet-config', () => {
    const handler = NotificationController.prototype.getAppletConfig;

    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('applet-config');
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.GET);
    expect(Reflect.getMetadata(PATH_METADATA, NotificationController)).toBe('notification');
  });

  it('挂 ManageAuthGuard（手机版接口统一 x-auth-token）', () => {
    const handler = NotificationController.prototype.getAppletConfig;
    const guards = [
      ...(Reflect.getMetadata(GUARDS_METADATA, NotificationController) || []),
      ...(Reflect.getMetadata(GUARDS_METADATA, handler) || []),
    ] as unknown[];

    expect(guards).toContain(ManageAuthGuard);
  });

  it('模板已配置 → 返回 templateIds 与落地页', async () => {
    serviceMock.getAppletConfig.mockReturnValue({
      enabled: true,
      templateIds: ['TMPL-account-balance'],
      tip: '每次查询套餐可补充一次提醒额度',
      page: 'pages/index/index',
    });

    const result = await controller.getAppletConfig();

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      enabled: true,
      templateIds: ['TMPL-account-balance'],
      tip: '每次查询套餐可补充一次提醒额度',
      page: 'pages/index/index',
    });
  });

  it('模板未配置 → enabled=false + 空 templateIds（小程序不调 requestSubscribeMessage）', async () => {
    serviceMock.getAppletConfig.mockReturnValue({
      enabled: false,
      templateIds: [],
      tip: '每次查询套餐可补充一次提醒额度',
      page: 'pages/index/index',
    });

    const result = await controller.getAppletConfig();

    expect(result.success).toBe(true);
    expect((result.data as { enabled: boolean }).enabled).toBe(false);
    expect((result.data as { templateIds: string[] }).templateIds).toEqual([]);
  });

  it('不返回「剩余条数」之类的额度字段（微信查不到配额，D12 不做额度记账）', async () => {
    serviceMock.getAppletConfig.mockReturnValue({
      enabled: true,
      templateIds: ['TMPL-x'],
      tip: '每次查询套餐可补充一次提醒额度',
      page: 'pages/index/index',
    });

    const result = await controller.getAppletConfig();
    const data = result.data as Record<string, unknown>;

    for (const forbidden of ['quota', 'remaining', 'remainingCount', 'leftCount']) {
      expect(Object.keys(data)).not.toContain(forbidden);
    }
  });
});
