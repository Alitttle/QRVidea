import { uploadMp4 } from '../src/cos';
import path from 'path';

const cosUrl = uploadMp4({
  id: '643116c071',
  sourceUrl: path.resolve(__dirname, './output.mp4'),
  callback: (error: null | string, progressData?: any) => {
    console.log(error, progressData);
  }
});

console.log(cosUrl);