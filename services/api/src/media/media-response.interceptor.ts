import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { mergeMap } from 'rxjs/operators';
import config from '../config';
import { RequestWithUser } from '../types/request';
import { MediaAccessService, GrantContext } from './media-access.service';

@Injectable()
export class MediaResponseInterceptor implements NestInterceptor {
  constructor(private readonly media: MediaAccessService) {}
  intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    if (
      config.deployMode === 'private' &&
      req.user?.userid &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method)
    ) {
      req.body = this.media.restoreStoredUrls(
        req.body,
        [req.user.userid, req.user.ccUserId].filter((id): id is string =>
          Boolean(id),
        ),
      );
    }
    if (
      config.deployMode !== 'private' ||
      req.method !== 'GET' ||
      /\/(?:cos|auth|media|super-manager)\//.test(req.path)
    )
      return next.handle();
    return next.handle().pipe(
      mergeMap(async (data) => {
        if (data?.success === false) return data;
        let grant: GrantContext | undefined;
        if (req.user?.userid) {
          const owner = req.user.ccUserId || req.user.userid;
          grant = { kind: 'asset-preview', owner, id: owner };
        } else if (/\/album\/share\//.test(req.path))
          grant = await this.media.publicContext('album', req.params.albumId);
        else if (
          /\/video-column\//.test(req.path) &&
          (req.params.rid || req.params.id)
        )
          grant = await this.media.publicContext(
            'column',
            req.params.rid || req.params.id,
          );
        // Public video and material DTOs already carry grants tied to their own resource.
        if (!grant) return data;
        context
          .switchToHttp()
          .getResponse()
          .setHeader('Cache-Control', 'private, no-store');
        return this.media.protectData(data, grant);
      }),
    );
  }
}
