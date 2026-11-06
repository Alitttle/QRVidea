import { Test, TestingModule } from '@nestjs/testing';
import { AliyunSmsService } from './aliyun-sms.service';
import * as $Dysmsapi20170525 from '@alicloud/dysmsapi20170525';

// Mock the Aliyun SMS client and utilities
jest.mock('@alicloud/dysmsapi20170525', () => {
  const mockSendSmsWithOptions = jest.fn();
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      sendSmsWithOptions: mockSendSmsWithOptions,
    })),
    SendSmsRequest: jest.fn().mockImplementation((config) => ({
      ...config,
    })),
  };
});

jest.mock('@alicloud/tea-util', () => {
  return {
    __esModule: true,
    RuntimeOptions: jest.fn().mockImplementation(() => ({})),
  };
});

jest.mock('@alicloud/openapi-client', () => {
  return {
    __esModule: true,
    Config: jest.fn().mockImplementation(() => ({
      endpoint: 'dysmsapi.aliyuncs.com',
    })),
  };
});

describe('AliyunSmsService', () => {
  let service: AliyunSmsService;
  let mockSendSmsWithOptions: jest.Mock;

  beforeEach(async () => {
    // Reset all mocks before each test
    jest.clearAllMocks();

    // Get the mock implementation
    mockSendSmsWithOptions = jest.fn();
    ($Dysmsapi20170525.default as jest.Mock).mockImplementation(() => ({
      sendSmsWithOptions: mockSendSmsWithOptions,
    }));

    const module: TestingModule = await Test.createTestingModule({
      providers: [AliyunSmsService],
    }).compile();

    service = module.get<AliyunSmsService>(AliyunSmsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendSingleSms', () => {
    it('should send SMS successfully', async () => {
      // Mock successful response
      const mockResponse = {
        body: {
          code: 'OK',
          message: 'Success',
        },
      };
      mockSendSmsWithOptions.mockResolvedValueOnce(mockResponse);

      const result = await service.sendSingleSms({
        phoneNumber: '13560001847',
        templateParam: JSON.stringify({ code: '123456' }),
      });

      expect(result.success).toBe(true);
      expect(mockSendSmsWithOptions).toHaveBeenCalledTimes(1);
      expect($Dysmsapi20170525.SendSmsRequest).toHaveBeenCalledWith({
        phoneNumbers: '13560001847',
        signName: expect.any(String),
        templateCode: expect.any(String),
        templateParam: JSON.stringify({ code: '123456' }),
      });
    });

    it('should handle SMS sending failure', async () => {
      // Mock failed response
      const mockResponse = {
        body: {
          code: 'FAILED',
          message: 'Invalid phone number',
        },
      };
      mockSendSmsWithOptions.mockResolvedValueOnce(mockResponse);

      const result = await service.sendSingleSms({
        phoneNumber: '13560001847',
        templateParam: JSON.stringify({ code: '123456' }),
      });

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid phone number');
      expect(result.status).toBe('error');
    });

    it('should handle missing response body', async () => {
      // Mock response without body
      const mockResponse = {
        body: undefined,
      };
      mockSendSmsWithOptions.mockResolvedValueOnce(mockResponse);

      const result = await service.sendSingleSms({
        phoneNumber: '13560001847',
        templateParam: JSON.stringify({ code: '123456' }),
      });

      expect(result.success).toBe(false);
      expect(result.message).toBe('No response body received from SMS service');
    });

    it('should handle client error', async () => {
      // Mock client error
      mockSendSmsWithOptions.mockRejectedValueOnce(new Error('Network error'));

      // Mock logger.error to suppress error logging in tests
      const loggerSpy = jest.spyOn(service['logger'], 'error').mockImplementation(() => {});

      const result = await service.sendSingleSms({
        phoneNumber: '13560001847',
        templateParam: JSON.stringify({ code: '123456' }),
      });

      expect(result.success).toBe(false);
      expect(result.message).toBe('Failed to send SMS');
      
      // Restore logger.error
      loggerSpy.mockRestore();
    });
  });
});
