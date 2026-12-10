import {
  BadGatewayException,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Redirect,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import axios from 'axios';
import { pipeline } from 'node:stream/promises';
import { ContentService } from './content.service';

@Controller('media/content')
export class ContentPublicController {
  constructor(private readonly shares: ContentService) {}

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  describe(@Param('id') id: string) {
    return this.shares.describe(id);
  }

  @Get(':id/open')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Redirect()
  async open(@Param('id') id: string) {
    const { type, url } = await this.shares.describe(id);
    if (type !== 'link' || !url || !/^https?:\/\//i.test(url)) {
      throw new NotFoundException();
    }
    return { url };
  }

  @Get(':id/source')
  async stream(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const { mime, url } = await this.shares.source(id);
    const abort = new AbortController();
    const disconnect = () => abort.abort();
    res.on('close', disconnect);
    try {
      const upstream = await axios.get(url, {
        responseType: 'stream',
        signal: abort.signal,
        maxRedirects: 0,
        timeout: 30000,
        validateStatus: () => true,
        headers: req.headers.range ? { Range: req.headers.range } : undefined,
      });
      if (![200, 206, 416].includes(upstream.status)) {
        upstream.data.destroy();
        if (upstream.status === 404) throw new NotFoundException();
        throw new BadGatewayException();
      }
      res.status(upstream.status).set({
        'Content-Type': mime,
        'Content-Disposition': /^(video|image|audio)\//.test(mime)
          ? 'inline'
          : 'attachment',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'",
        'Referrer-Policy': 'no-referrer',
      });
      for (const header of [
        'content-length',
        'content-range',
        'accept-ranges',
      ]) {
        if (upstream.headers[header])
          res.setHeader(header, upstream.headers[header]);
      }
      if (req.method === 'HEAD') {
        upstream.data.destroy();
        res.end();
      } else await pipeline(upstream.data, res);
    } catch (error) {
      if (res.headersSent) res.destroy();
      else if (!abort.signal.aborted) {
        if (error instanceof NotFoundException) throw error;
        throw new BadGatewayException();
      }
    } finally {
      res.off('close', disconnect);
    }
  }
}
