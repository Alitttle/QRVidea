import * as fs from 'fs';
import * as path from 'path';

describe('Dockerfile.private installs ffmpeg/ffprobe', () => {
  const dockerfile = fs.readFileSync(
    path.join(__dirname, '../../Dockerfile.private'),
    'utf8',
  );

  it('runtime stage installs ffmpeg package', () => {
    expect(dockerfile).toMatch(/apt-get install[\s\S]*ffmpeg/);
    expect(dockerfile).toMatch(/ffprobe -version/);
  });
});
