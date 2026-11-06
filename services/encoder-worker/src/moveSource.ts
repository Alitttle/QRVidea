import fs from 'fs/promises';
import path from 'path';

(async () => {
  try {
    await fs.stat(path.resolve(__dirname, './source'));
  } catch(error) {
    await fs.mkdir(path.resolve(__dirname, './source'), {});
  }
  await fs.copyFile(
    path.resolve(__dirname, '../src/source/test.mp4'),
    path.resolve(__dirname, './source/test.mp4'),
  );
})();
