import * as fs from 'fs';
import * as path from 'path';

describe('Dockerfile.private installs ffmpeg/ffprobe', () => {
  const dockerfile = fs.readFileSync(
    path.join(__dirname, '../../Dockerfile.private'),
    'utf8',
  );

  it('runtime stage installs ffmpeg package', () => {
    const runtimeStage = dockerfile.split(/FROM[^\n]+\sAS runtime\b/i)[1];
    expect(runtimeStage).toBeDefined();
    expect(runtimeStage).toMatch(/apt-get\s+(?:-o\s+\S+\s+)*install\b[^\n]*\bffmpeg\b/);
    expect(runtimeStage).toMatch(/ffprobe -version/);
    expect(runtimeStage).toMatch(/ffmpeg -version/);
  });
});
