import axios from 'axios';
import { EoClientService } from './eo-client.service';
import { EoConfigService } from './eo-config.service';

jest.mock('axios');
const mockedAxiosPost = axios.post as jest.MockedFunction<typeof axios.post>;

describe('EoClientService', () => {
  const eoConfigService = {
    getConfig: jest.fn().mockReturnValue({
      zoneId: 'zone-test',
      secretId: 'test-secret-id',
      secretKey: 'test-secret-key',
    }),
  } as unknown as EoConfigService;
  const service = new EoClientService(eoConfigService);

  beforeEach(() => {
    jest.clearAllMocks();
    mockedAxiosPost.mockResolvedValue({
      data: {
        Response: {
          DetailHosts: [],
          TotalNumber: 0,
        },
      },
    });
  });

  it('modifyHostsCertificate submits eofreecert payload', async () => {
    await service.modifyHostsCertificate({
      zoneId: 'zone-test',
      hosts: ['video.example.com'],
      mode: 'eofreecert',
    });

    expect(mockedAxiosPost).toHaveBeenCalledTimes(1);
    const [, payload, options] = mockedAxiosPost.mock.calls[0];
    expect(JSON.parse(payload as string)).toEqual({
      ZoneId: 'zone-test',
      Hosts: ['video.example.com'],
      Mode: 'eofreecert',
    });
    expect(options?.headers?.['X-TC-Action']).toBe('ModifyHostsCertificate');
  });

  it('modifyHostsCertificate submits sslcert payload with CertId', async () => {
    await service.modifyHostsCertificate({
      zoneId: 'zone-test',
      hosts: ['video.example.com'],
      mode: 'sslcert',
      certId: 'J2JqATrt',
    });

    const [, payload, options] = mockedAxiosPost.mock.calls[0];
    expect(JSON.parse(payload as string)).toEqual({
      ZoneId: 'zone-test',
      Hosts: ['video.example.com'],
      Mode: 'sslcert',
      ServerCertInfo: [{ CertId: 'J2JqATrt' }],
    });
    expect(options?.headers?.['X-TC-Action']).toBe('ModifyHostsCertificate');
  });

  it('describeCertificate queries SSL certificate detail', async () => {
    await service.describeCertificate({
      certificateId: 'YTgZuadS',
    });

    expect(mockedAxiosPost).toHaveBeenCalledTimes(1);
    const [, payload, options] = mockedAxiosPost.mock.calls[0];
    expect(JSON.parse(payload as string)).toEqual({
      CertificateId: 'YTgZuadS',
    });
    expect(options?.headers?.['X-TC-Action']).toBe('DescribeCertificate');
    expect(options?.headers?.Host).toBe('ssl.tencentcloudapi.com');
  });

  it('createPurgeTask submits CreatePurgeTask payload', async () => {
    mockedAxiosPost.mockResolvedValueOnce({
      data: {
        Response: {
          JobId: 'job-1',
          FailedList: [],
        },
      },
    });

    const result = await service.createPurgeTask({
      zoneId: 'zone-test',
      type: 'purge_prefix',
      method: 'delete',
      targets: ['https://video.example.com/column/abcd1234/'],
    });

    expect(result.JobId).toBe('job-1');
    const [, payload, options] = mockedAxiosPost.mock.calls[0];
    expect(JSON.parse(payload as string)).toEqual({
      ZoneId: 'zone-test',
      Type: 'purge_prefix',
      Method: 'delete',
      Targets: ['https://video.example.com/column/abcd1234/'],
    });
    expect(options?.headers?.['X-TC-Action']).toBe('CreatePurgeTask');
  });
});
