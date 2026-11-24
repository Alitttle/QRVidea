import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Header,
  Param,
  Query,
  Req,
  Res,
  BadGatewayException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import axios from 'axios';
import { pipeline } from 'node:stream/promises';
import { MediaAccessService } from './media-access.service';
import config from '../config';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { portResult } from '../common/common';

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaAccessService) {}

  @Post('restore-urls')
  @UseGuards(ManageAuthGuard)
  @Header('Cache-Control', 'private, no-store')
  restoreUrls(@Body() body: { text: string }, @Req() req: RequestWithUser) {
    return portResult.success('', {
      text: this.media.restoreStoredUrls(
        body.text,
        [req.user.userid, req.user.ccUserId].filter((id): id is string =>
          Boolean(id),
        ),
      ),
    });
  }

  @Get('custom-page/:id')
  @Header('Cache-Control', 'private, no-store')
  async customPage(@Param('id') id: string, @Query('path') path: string) {
    return { url: await this.media.customPageUrl(id, path || '') };
  }

  @Get('stream/:ticket/*path')
  @Header('Cache-Control', 'private, no-store')
  async stream(
    @Param('ticket') token: string,
    @Param('path') segments: string[] | string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    // Express has decoded wildcard segments; restore URL encoding before canonical checks.
    const path = (Array.isArray(segments) ? segments : segments.split('/'))
      .map(encodeURIComponent)
      .join('/');
    const ticket = await this.media.authorize(token, '/' + path);
    const url = await this.media.upstream(ticket, '/' + path);
    const abort = new AbortController();
    const disconnect = () => abort.abort();
    res.on('close', disconnect);
    try {
      const manifest = /\.m3u8$/.test(path);
      // S3 GET signatures are method-bound. For client HEAD, stop this GET after headers.
      const upstream = await axios.request({
        url,
        method: 'GET',
        responseType: 'stream',
        maxRedirects: 0,
        timeout: 30000,
        signal: abort.signal,
        validateStatus: () => true,
        headers: {
          ...(req.headers.range && !manifest
            ? { Range: req.headers.range }
            : {}),
          ...(ticket.hls && !ticket.staticHls
            ? { 'X-QRVeo-Media-Internal': config.mediaInternalToken }
            : {}),
          'Accept-Encoding': 'identity',
        },
      });
      if (![200, 206, 416].includes(upstream.status)) {
        upstream.data.destroy();
        throw new BadGatewayException('No se pudo leer el archivo.');
      }
      res.status(upstream.status).set({
        'Cache-Control': 'private, no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "sandbox; default-src 'none'; style-src 'unsafe-inline'",
        'Access-Control-Allow-Origin': '*',
      });
      for (const header of ['content-type', 'content-range', 'accept-ranges'])
        if (upstream.headers[header])
          res.setHeader(header, upstream.headers[header]);
      const pageText =
        ['page', 'asset-preview'].includes(ticket.kind) &&
        /\.(?:html?|css|json)$/.test(path);
      if ((manifest || pageText) && req.method !== 'HEAD') {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of upstream.data) {
          size += chunk.length;
          if (size > 2 * 1024 * 1024) {
            upstream.data.destroy();
            throw new BadGatewayException(
              'Lista de reproducción demasiado grande.',
            );
          }
          chunks.push(chunk);
        }
        const text = Buffer.concat(chunks).toString('utf8');
        if (manifest)
          res
            .type('application/vnd.apple.mpegurl')
            .send(this.media.rewriteManifest(text, url, token, ticket));
        else {
          res.setHeader(
            'Content-Security-Policy',
            'sandbox allow-scripts allow-forms allow-popups',
          );
          res
            .type(
              /\.css$/.test(path)
                ? 'text/css'
                : /\.json$/.test(path)
                  ? 'application/json'
                  : 'text/html',
            )
            .send(this.media.rewritePageText(text, ticket, path));
        }
      } else {
        if (upstream.headers['content-length'])
          res.setHeader('content-length', upstream.headers['content-length']);
        if (req.method === 'HEAD') {
          upstream.data.destroy();
          res.end();
        } else await pipeline(upstream.data, res);
      }
    } catch (error) {
      if (res.headersSent) res.destroy();
      else if (!abort.signal.aborted)
        throw new BadGatewayException('No se pudo leer el archivo.');
    } finally {
      res.off('close', disconnect);
    }
  }
}
