import { Injectable } from '@nestjs/common';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { Redis } from 'ioredis';

@Injectable()
export class RedisScriptManager {
  private initialized = false;

  loadScripts(redis: Redis) {
    if (this.initialized) {
      return;
    }

    const luaDir = join(__dirname, 'lua');
    const luaFiles = readdirSync(luaDir).filter((file) =>
      file.endsWith('.lua'),
    );

    for (const file of luaFiles) {
      const scriptPath = join(luaDir, file);
      const script = readFileSync(scriptPath, 'utf8');
      const commandName = file.replace('.lua', '');

      // 定义自定义命令，使用文件名作为命令名
      redis.defineCommand(commandName, {
        numberOfKeys: 1,
        lua: script,
      });
    }

    this.initialized = true;
  }
}
