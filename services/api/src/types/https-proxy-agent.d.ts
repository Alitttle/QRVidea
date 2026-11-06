declare module 'https-proxy-agent' {
  import type { Agent } from 'http';

  export class HttpsProxyAgent extends Agent {
    constructor(proxy: string | URL);
  }
}
