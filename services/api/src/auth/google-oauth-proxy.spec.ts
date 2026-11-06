import { createLocalHttpsProxyAgent } from './google-oauth-proxy';

const mockHttpsProxyAgent = jest.fn().mockImplementation((url: string) => ({
  proxyUrl: url,
}));

jest.mock('https-proxy-agent', () => ({
  HttpsProxyAgent: mockHttpsProxyAgent,
}));

describe('createLocalHttpsProxyAgent', () => {
  beforeEach(() => {
    mockHttpsProxyAgent.mockClear();
  });

  it('returns null for non-local env without loading the module', async () => {
    const agent = await createLocalHttpsProxyAgent(
      'test',
      'http://127.0.0.1:1087',
    );

    expect(agent).toBeNull();
    expect(mockHttpsProxyAgent).not.toHaveBeenCalled();
  });

  it('returns null for local env when proxy URL is missing', async () => {
    const agent = await createLocalHttpsProxyAgent('local', undefined);

    expect(agent).toBeNull();
    expect(mockHttpsProxyAgent).not.toHaveBeenCalled();
  });

  it('creates HttpsProxyAgent only for local env with proxy URL', async () => {
    const agent = await createLocalHttpsProxyAgent(
      'local',
      'http://127.0.0.1:1087',
    );

    expect(mockHttpsProxyAgent).toHaveBeenCalledWith('http://127.0.0.1:1087');
    expect(agent).toEqual({ proxyUrl: 'http://127.0.0.1:1087' });
  });
});
