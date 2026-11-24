import {
  ForbiddenException,
  Injectable,
  BadGatewayException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import config from '../config';
import { Material } from '../material/entity/material.entity';
import {
  CustomPage,
  CustomPageStatus,
} from '../custom-page/entity/custom-page.entity';
import { Album } from '../album/entity/album.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { TrialService } from '../trial/trial.service';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import { RustfsProvider } from '../storage/rustfs.provider';
import {
  canonicalMediaPath,
  mediaPasswordHash,
  mediaTicketAllows,
  readMediaTicket,
  signMediaTicket,
  MediaTicket,
} from './media-ticket';

export type GrantContext = {
  kind: MediaTicket['kind'];
  owner: string;
  id: string;
  password?: string;
};

@Injectable()
export class MediaAccessService {
  constructor(
    @InjectRepository(Material, 'polyv')
    private readonly materials: Repository<Material>,
    private readonly trial: TrialService,
    private readonly storage: StorageProviderFactory,
    @InjectRepository(CustomPage, 'polyv')
    private readonly pages: Repository<CustomPage>,
    @InjectRepository(Album, 'polyv')
    private readonly albums: Repository<Album>,
    @InjectRepository(VideoColumn, 'default')
    private readonly columns: Repository<VideoColumn>,
  ) {}

  private objectPath(raw: string): string | null {
    const bases = [
      config.rustfsConfig?.publicEndpoint,
      config.rustfsConfig?.internalEndpoint,
      config.vodHlsDomain,
      config.vodHlsInternalDomain,
    ].filter((x): x is string => Boolean(x));
    const url = new URL(raw);
    const base = bases
      .map((x) => new URL(x))
      .find(
        (x) =>
          x.origin === url.origin &&
          url.pathname.startsWith(x.pathname.replace(/\/$/, '') + '/'),
      );
    const legacy =
      ['localhost', '127.0.0.1'].includes(url.hostname) &&
      ['30900', '30090', '9000'].includes(url.port);
    if (!base && !legacy) return null;
    return canonicalMediaPath(
      base
        ? url.pathname.slice(base.pathname.replace(/\/$/, '').length)
        : url.pathname,
    );
  }

  protectUrl(raw: string, context: GrantContext): string {
    if (!raw || config.deployMode !== 'private') return raw;
    let path: string | null;
    try {
      const parsed = new URL(raw);
      const existing = parsed.pathname.match(
        /^\/backend-api\/media\/stream\/([^/]+)(\/.*)$/,
      );
      if (existing) {
        const previous = readMediaTicket(existing[1], config.jwtConfig.secret);
        if (
          previous.owner !== context.owner ||
          !mediaTicketAllows(previous, existing[2])
        )
          return '';
        if (['asset-preview', 'preview'].includes(context.kind)) return raw;
        raw =
          config.rustfsConfig!.publicEndpoint.replace(/\/$/, '') + existing[2];
      }
      path = this.objectPath(raw);
    } catch {
      return '';
    }
    if (!path) return raw; // Customer-hosted URLs are not fetched by this proxy.
    const buckets = config.rustfsConfig?.buckets;
    if (!buckets) return '';
    const parts = path.slice(1).split('/').map(decodeURIComponent),
      bucket = parts.shift()!,
      key = parts.join('/');
    let hls = false,
      staticHls = false,
      resourceId = context.id;
    if (bucket === buckets.material) {
      if (!key.startsWith(context.owner + '/')) return '';
    } else if (bucket === buckets.mp4) {
      if (!key.startsWith(context.owner + '/')) return '';
      if (
        context.kind === 'video' &&
        !key.startsWith(`${context.owner}/${context.id}/`)
      )
        return '';
      const derivative = path.match(/^(.*\.mp4)(\/[^/]+)?$/);
      if (!derivative) return '';
      hls = Boolean(derivative[2]);
      staticHls = hls && /\/scf\/[\w-]+\/[\w-]+\/\d+_\d+_0\.mp4$/.test(derivative[1]);
      if (!['video', 'asset-preview'].includes(context.kind)) {
        // Album/column covers must not turn into an authorization for a password-protected video.
        if (!derivative[2]?.endsWith('.jpg')) return '';
      } else path = derivative[1];
    } else if (
      bucket === buckets.video &&
      ['video', 'asset-preview'].includes(context.kind)
    ) {
      const name = key.split('/').at(-1) || '';
      if (context.kind === 'asset-preview')
        resourceId = name.slice(0, name.lastIndexOf('.'));
      if (!resourceId || !name.startsWith(resourceId + '.')) return '';
    } else return '';
    const token = signMediaTicket(
      {
        v: 1,
        owner: context.owner,
        kind: context.kind,
        id: resourceId,
        path,
        hls,
        ...(staticHls ? { staticHls: true } : {}),
        ...(context.kind === 'video'
          ? {
              passwordHash: mediaPasswordHash(
                context.password || '',
                config.jwtConfig.secret,
              ),
            }
          : {}),
        exp:
          Math.floor(Date.now() / 1000) +
          (['preview', 'asset-preview'].includes(context.kind) ? 900 : 86400),
      },
      config.jwtConfig.secret,
    );
    const origin = new URL(config.watchDomain || config.frontEndUrl).origin;
    // Keep the MP4 derivative suffix in the URL so relative HLS segments retain the grant.
    const original = this.objectPath(raw)!;
    return `${origin}/backend-api/media/stream/${token}${original}`;
  }

  async authorize(token: string, path: string): Promise<MediaTicket> {
    let ticket: MediaTicket;
    try {
      ticket = readMediaTicket(token, config.jwtConfig.secret);
      if (!mediaTicketAllows(ticket, path)) throw Error('Scope mismatch');
    } catch {
      throw new ForbiddenException('Acceso al archivo no autorizado.');
    }
    if (ticket.kind === 'video') {
      const pool = await VideoPoolEntityFactory.getRepository(
        ticket.id,
      ).findOne({ where: { video_pool_id: ticket.id } });
      let password = '';
      try {
        password = JSON.parse(pool?.ext || '{}').password || '';
      } catch {
        throw new ForbiddenException('Este vídeo ya no está disponible.');
      }
      if (
        !pool ||
        pool.userid !== ticket.owner ||
        ![60, 61].includes(Number(pool.status)) ||
        mediaPasswordHash(String(password), config.jwtConfig.secret) !==
          ticket.passwordHash
      )
        throw new ForbiddenException('Este vídeo ya no está disponible.');
      await this.trial.assertPublic(ticket.owner);
    } else if (ticket.kind === 'material' || ticket.kind === 'preview') {
      const material = await this.materials.findOne({
        where: {
          materialId: ticket.id,
          userid: ticket.owner,
          status: 'success',
        },
      });
      let current: string | null = null;
      try {
        current = material && this.objectPath(material.fileUrl || '');
      } catch {
        /* deny malformed stored references */
      }
      if (!material || current !== ticket.path)
        throw new ForbiddenException('Este archivo ya no está disponible.');
      if (ticket.kind === 'material')
        await this.trial.assertPublic(ticket.owner);
    } else if (['album', 'page', 'column'].includes(ticket.kind)) {
      const parent = await this.publicContext(
        ticket.kind as 'album' | 'page' | 'column',
        ticket.id,
      );
      if (parent.owner !== ticket.owner)
        throw new ForbiddenException('Archivo no disponible.');
    } else if (ticket.kind === 'asset-preview') {
      const parts = ticket.path.slice(1).split('/').map(decodeURIComponent);
      if (parts[0] === config.rustfsConfig?.buckets.video) {
        const pool = await VideoPoolEntityFactory.getRepository(
          ticket.id,
        ).findOne({
          where: { video_pool_id: ticket.id, userid: ticket.owner },
        });
        if (!pool || Number(pool.status) < 0)
          throw new ForbiddenException('Archivo no disponible.');
      } else if (parts[1] !== ticket.owner)
        throw new ForbiddenException('Archivo no disponible.');
    }
    return ticket;
  }

  async publicContext(
    kind: 'album' | 'page' | 'column',
    id: string,
  ): Promise<GrantContext> {
    let owner = '';
    if (kind === 'page') {
      owner =
        (
          await this.pages.findOne({
            where: { id, status: CustomPageStatus.PUBLISHED },
          })
        )?.userid || '';
    } else if (kind === 'album') {
      owner =
        (await this.albums.findOne({ where: { albumId: id, status: 'Y' } }))
          ?.userId || '';
    } else {
      const where = /^\d+$/.test(id)
        ? [{ rid: id }, { columnId: Number(id) }]
        : { rid: id };
      const column = await this.columns.findOne({
        where,
        relations: ['classify', 'classify.user'],
      });
      if (
        column &&
        (Number(column.shelfStatus) === 1 ||
          (Number(column.shelfStatus) === 2 &&
            column.shelfAt &&
            column.shelfAt.getTime() <= Date.now()))
      )
        owner = column.classify?.user?.userId || '';
    }
    if (!owner)
      throw new ForbiddenException('Este contenido no está publicado.');
    await this.trial.assertPublic(owner);
    return { kind, owner, id };
  }

  async customPageUrl(id: string, requestedPath: string): Promise<string> {
    const context = await this.publicContext('page', id);
    const page = await this.pages.findOne({
      where: { id, userid: context.owner, status: CustomPageStatus.PUBLISHED },
    });
    let stored: string | null = null;
    try {
      stored = this.objectPath(page?.fullHtmlUrl || '');
    } catch {
      /* deny */
    }
    const bucket = config.rustfsConfig?.buckets.material;
    let candidate: string;
    try {
      candidate = canonicalMediaPath(`/${bucket}/${requestedPath}`);
    } catch {
      throw new ForbiddenException('Página no disponible.');
    }
    if (
      !stored ||
      !candidate.startsWith(stored.slice(0, stored.lastIndexOf('/') + 1))
    )
      throw new ForbiddenException('Página no disponible.');
    return this.protectUrl(
      config.rustfsConfig!.publicEndpoint.replace(/\/$/, '') + candidate,
      context,
    );
  }

  protectData<T>(data: T, context: GrantContext): T {
    if (typeof data === 'string') {
      return data.replace(/https?:\/\/[^\s"'<>\)]+/g, (raw) => {
        const buckets = Object.values(config.rustfsConfig?.buckets || {});
        return buckets.some((bucket) => raw.includes('/' + bucket + '/'))
          ? this.protectUrl(raw, context)
          : raw;
      }) as T;
    }
    if (Array.isArray(data))
      return data.map((item) => this.protectData(item, context)) as T;
    if (
      data &&
      typeof data === 'object' &&
      Object.getPrototypeOf(data) === Object.prototype
    )
      return Object.fromEntries(
        Object.entries(data).map(([key, value]) => [
          key,
          this.protectData(value, context),
        ]),
      ) as T;
    return data;
  }

  restoreStoredUrls<T>(data: T, owners: string[]): T {
    if (typeof data === 'string')
      return data.replace(/https?:\/\/[^\s"'<>\)]+/g, (raw) => {
        let match: RegExpMatchArray | null;
        try {
          match = new URL(raw).pathname.match(
            /^\/backend-api\/media\/stream\/([^/]+)(\/.*)$/,
          );
        } catch {
          return raw;
        }
        if (!match) return raw;
        let ticket: MediaTicket;
        try {
          ticket = readMediaTicket(match[1], config.jwtConfig.secret);
          if (
            !owners.includes(ticket.owner) ||
            !mediaTicketAllows(ticket, match[2])
          )
            throw Error('Wrong owner');
        } catch {
          throw new ForbiddenException(
            'La autorización del archivo ha caducado. Actualiza la página.',
          );
        }
        const hls = ticket.hls && !ticket.staticHls
          ? config.vodHlsDomain
          : config.rustfsConfig!.publicEndpoint;
        return hls!.replace(/\/$/, '') + canonicalMediaPath(match[2]);
      }) as T;
    if (Array.isArray(data))
      return data.map((item) => this.restoreStoredUrls(item, owners)) as T;
    if (
      data &&
      typeof data === 'object' &&
      Object.getPrototypeOf(data) === Object.prototype
    )
      return Object.fromEntries(
        Object.entries(data).map(([key, value]) => [
          key,
          this.restoreStoredUrls(value, owners),
        ]),
      ) as T;
    return data;
  }

  rewritePageText(text: string, ticket: MediaTicket, path: string): string {
    const base =
      config.rustfsConfig!.publicEndpoint.replace(/\/$/, '') +
      canonicalMediaPath(path);
    const context: GrantContext = {
      kind: ticket.kind === 'asset-preview' ? 'asset-preview' : 'page',
      owner: ticket.owner,
      id: ticket.id,
    };
    const protect = (reference: string) => {
      if (
        !reference ||
        /^(?:data:|blob:|#|javascript:|mailto:)/i.test(reference)
      )
        return reference;
      let url: URL;
      try {
        url = new URL(reference, base);
      } catch {
        return reference;
      }
      // Keep site navigation intact; only storage objects need a media grant.
      const buckets = Object.values(config.rustfsConfig?.buckets || {});
      if (!buckets.some((bucket) => url.pathname.includes('/' + bucket + '/')))
        return reference;
      return this.protectUrl(url.toString(), context);
    };
    return this.protectData(text, context)
      .replace(
        /\b(src|href|poster)\s*=\s*(['"])(.*?)\2/gi,
        (_, attribute: string, quote: string, value: string) =>
          `${attribute}=${quote}${protect(value)}${quote}`,
      )
      .replace(
        /url\(\s*(['"]?)([^'"\)]+)\1\s*\)/gi,
        (_, quote: string, value: string) =>
          `url(${quote}${protect(value.trim())}${quote})`,
      );
  }

  async upstream(ticket: MediaTicket, path: string): Promise<string> {
    const canonical = canonicalMediaPath(path);
    if (ticket.hls && !ticket.staticHls) {
      if (
        !/^[\w-]{32,128}$/.test(config.mediaInternalToken || '') ||
        config.mediaInternalToken?.startsWith('CHANGE_ME')
      )
        throw new BadGatewayException('Autorización interna no configurada.');
      return `${(config.vodHlsInternalDomain || '').replace(/\/$/, '')}${canonical}`;
    }
    const [bucket, ...key] = canonical
      .slice(1)
      .split('/')
      .map(decodeURIComponent);
    const names = config.rustfsConfig!.buckets;
    const kind = (Object.keys(names) as Array<keyof typeof names>).find(
      (x) => names[x] === bucket,
    );
    const provider = this.storage.getProvider();
    if (!kind || !(provider instanceof RustfsProvider))
      throw new BadGatewayException('Almacenamiento no disponible.');
    return provider.presignGet({
      bucket: kind,
      key: key.join('/'),
      expiresIn: 60,
    });
  }

  rewriteManifest(
    text: string,
    upstream: string,
    token: string,
    ticket: MediaTicket,
  ): string {
    const origin = new URL(config.watchDomain || config.frontEndUrl).origin;
    const rewrite = (reference: string) => {
      const url = new URL(reference, upstream);
      const prefix = new URL(
        config.vodHlsInternalDomain || upstream,
      ).pathname.replace(/\/$/, '');
      const path =
        prefix && url.pathname.startsWith(prefix + '/')
          ? url.pathname.slice(prefix.length)
          : url.pathname;
      if (
        url.origin !== new URL(upstream).origin ||
        url.search ||
        url.hash ||
        !mediaTicketAllows(ticket, path)
      )
        throw new BadGatewayException('Lista de reproducción no válida.');
      return `${origin}/backend-api/media/stream/${token}${canonicalMediaPath(path)}`;
    };
    return text
      .split(/\r?\n/)
      .map((line) =>
        !line || line.startsWith('#')
          ? line.replace(
              /URI="([^"]+)"/g,
              (_, uri: string) => `URI="${rewrite(uri)}"`,
            )
          : rewrite(line.trim()),
      )
      .join('\n');
  }
}
