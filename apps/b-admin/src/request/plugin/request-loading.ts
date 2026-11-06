import { RequestOptions, RequestResult } from '@polyv/request-core';
import { RequestPlugin } from '@polyv/request-core/plugins';
import { Loading } from '@polyv/polyv-ui/lib-admin';

export class RequestLoadingPlugin implements RequestPlugin {
  loading: any;
  interceptRequest(options: RequestOptions): RequestOptions {
    this.loading = Loading.loading();
    return options;
  }

  interceptResponse(result: RequestResult): RequestResult {
    if (this.loading) {
      this.loading.close();
    }
    this.loading = null;
    return result;
  }
}
