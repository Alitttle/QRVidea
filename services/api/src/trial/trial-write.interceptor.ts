import { CallHandler, ExecutionContext, Injectable, NestInterceptor, ForbiddenException } from '@nestjs/common';
import { TrialService } from './trial.service';
import { RequestWithUser } from '../types/request';
import { mergeMap } from 'rxjs/operators';
import { WatchResolverService } from '../custom-domain/watch-resolver.service';
import { qrResource } from './qr-resource';

@Injectable()
export class TrialWriteInterceptor implements NestInterceptor {
  constructor(private readonly trial: TrialService, private readonly resolver: WatchResolverService) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const accountId = req.user?.ccUserId || req.user?.userid;
    if (accountId && /\/video\/barcode$/.test(req.path) && await this.trial.isTrial(accountId)) {
      const resource = qrResource(String(req.query.url || ''));
      const owner = resource && await this.resolver.resolveOwnerUserId(resource.pageType as 'video', resource.resourceId);
      if (!owner || ![req.user.userid, req.user.ccUserId].includes(owner)) throw new ForbiddenException('Código QR no válido');
      await this.trial.registerQr(owner, `${resource!.pageType}:${resource!.resourceId}`);
    }
    // Guards have already authenticated the request. Upgrade and logout stay available after expiry.
    if (accountId && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
        !/\/(?:auth\/(?:trial\/upgrade|logout|change-password|complete-information)|billing\/(?:checkout|payments\/reconcile))\/?$/.test(req.path)) {
      await this.trial.assertWritable(accountId);
    }
    if (accountId && /\/cos\//.test(req.path)) await this.trial.assertWritable(accountId);
    const publicType = /\/vod\/video(?:-no-cache)?\//.test(req.path) ? 'video' :
      /\/album\/share\//.test(req.path) ? 'album' : /\/material\/preview\//.test(req.path) ? 'material' : null;
    if (publicType) {
      const id = req.params.videoId || req.params.albumId || req.params.materialId || req.body?.videoId;
      const owner = id && await this.resolver.resolveOwnerUserId(publicType, id);
      if (owner) await this.trial.assertPublic(owner);
    }
    if (accountId && /\/(video|material)\/upload$/.test(req.path)) {
      const items = req.body.videos || req.body.materials || [];
      if (await this.trial.isTrial(accountId)) {
        // Reserve a batch before returning IDs. Failed registrations cannot obtain media access.
        return next.handle().pipe(mergeMap(async result => {
          if (!result?.success || !Array.isArray(result.data)) return result;
          await this.trial.reserveUploads(accountId,
            result.data.flatMap((id: string, i: number) => id ? [{ id, bytes: items[i]?.size }] : []));
          return result;
        }));
      }
    }
    return next.handle();
  }
}
