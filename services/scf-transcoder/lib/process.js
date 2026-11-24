'use strict';
const { spawn } = require('node:child_process');

function run(binary, args, { timeout = 60000, onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    });
    let output = '',
      diagnostic = '',
      expired = false;
    const timer = setTimeout(() => {
      expired = true;
      child.kill('SIGKILL');
    }, timeout);
    child.stdout.on('data', (bytes) => {
      if (output.length < 2 * 1024 * 1024) output += bytes.toString();
      if (onProgress) onProgress(bytes.toString());
    });
    // Keep bounded diagnostics in memory, never send raw input metadata/paths to logs or callbacks.
    child.stderr.on('data', (bytes) => {
      diagnostic = (diagnostic + bytes).slice(-8192);
    });
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(
        Error(
          error.code === 'ENOENT'
            ? 'LAYER_BINARY_MISSING'
            : 'PROCESS_START_FAILED',
        ),
      );
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      if (expired) reject(Error('TRANSCODE_TIMEOUT'));
      else if (code !== 0) reject(Error('MEDIA_PROCESS_FAILED'));
      else resolve(output);
    });
  });
}
module.exports = { run };
