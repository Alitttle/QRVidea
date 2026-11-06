import { Options } from 'qr-code-styling';

export type MyQRStyle = {
  /** 名称 */
  name: string;
  /** 预览图 */
  url: string;
  /** 获取二维码配置 */
  getOptions(): Options;
};

export const defaultQRStyles: MyQRStyle[] = [
  // 1
  {
    name: '标准二维码',
    url: './images/qr-code/qr-code-1.png',
    getOptions() {
      return {
        type: 'canvas',
        shape: 'square',
        width: 100,
        height: 100,
        data: 'https://qr-code-styling.com',
        margin: 0,
        qrOptions: {
          typeNumber: 0,
          mode: 'Byte',
          errorCorrectionLevel: 'M'
        },
        imageOptions: {
          saveAsBlob: true,
          hideBackgroundDots: true,
          imageSize: 0,
          margin: 0
        },
        dotsOptions: {
          type: 'square',
          roundSize: true
        },
        backgroundOptions: { round: 0, color: '#ffffff' },
        cornersSquareOptions: {
          type: 'square',
          color: '#000000'
        },
        cornersDotOptions: {
          type: 'square',
          color: '#000000'
        }
      };
    }
  },
  // 2
  {
    name: '方形码眼+椭圆形内框+椭圆形码点',
    url: './images/qr-code/qr-code-2.png',
    getOptions() {
      return {
        type: 'canvas',
        shape: 'square',
        width: 100,
        height: 100,
        data: 'https://qr-code-styling.com',
        margin: 0,
        qrOptions: {
          typeNumber: 0,
          mode: 'Byte',
          errorCorrectionLevel: 'M'
        },
        imageOptions: {
          saveAsBlob: true,
          hideBackgroundDots: true,
          imageSize: 0,
          margin: 0
        },
        dotsOptions: {
          type: 'classy-rounded',
          color: '#000000',
          roundSize: true
        },
        backgroundOptions: { round: 0, color: '#ffffff' },
        cornersSquareOptions: {
          type: undefined,
          color: '#000000'
        },
        cornersDotOptions: {
          type: undefined,
          color: '#000000'
        }
      };
    }
  },
  // 3
  {
    name: '圆角码眼+椭圆形内框+椭圆形码点',
    url: './images/qr-code/qr-code-3.png',
    getOptions() {
      return {
        type: 'canvas',
        shape: 'square',
        width: 100,
        height: 100,
        data: 'https://qr-code-styling.com',
        margin: 0,
        qrOptions: {
          typeNumber: 0,
          mode: 'Byte',
          errorCorrectionLevel: 'M'
        },
        imageOptions: {
          saveAsBlob: true,
          hideBackgroundDots: true,
          imageSize: 0,
          margin: 0
        },
        dotsOptions: {
          type: 'classy-rounded',
          color: '#000000',
          roundSize: true
        },
        backgroundOptions: { round: 0, color: '#ffffff' },
        cornersSquareOptions: {
          type: 'extra-rounded',
          color: '#000000'
        },
        cornersDotOptions: {
          type: undefined,
          color: '#000000'
        }
      };
    }
  },
  // 4
  {
    name: '圆形码眼+圆形内框+圆形码点',
    url: './images/qr-code/qr-code-4.png',
    getOptions() {
      return {
        type: 'canvas',
        shape: 'square',
        width: 100,
        height: 100,
        data: 'https://qr-code-styling.com',
        margin: 0,
        qrOptions: {
          typeNumber: 0,
          mode: 'Byte',
          errorCorrectionLevel: 'M'
        },
        imageOptions: {
          saveAsBlob: true,
          hideBackgroundDots: true,
          imageSize: 0,
          margin: 0
        },
        dotsOptions: {
          type: 'dots',
          color: '#000000',
          roundSize: true
        },
        backgroundOptions: { round: 0, color: '#ffffff' },
        cornersSquareOptions: {
          type: 'dot',
          color: '#000000'
        },
        cornersDotOptions: {
          type: 'dot',
          color: '#000000'
        }
      };
    }
  },
  // 5
  {
    name: '黑色圆形码眼+蓝色圆形内框+圆形码点',
    url: './images/qr-code/qr-code-5.png',
    getOptions() {
      return {
        type: 'canvas',
        shape: 'square',
        width: 100,
        height: 100,
        data: 'https://qr-code-styling.com',
        margin: 0,
        qrOptions: {
          typeNumber: 0,
          mode: 'Byte',
          errorCorrectionLevel: 'M'
        },
        imageOptions: {
          saveAsBlob: true,
          hideBackgroundDots: true,
          imageSize: 0,
          margin: 0
        },
        dotsOptions: {
          type: 'dots',
          color: '#000000',
          roundSize: true
        },
        backgroundOptions: {
          round: 0,
          color: '#ffffff'
        },
        cornersSquareOptions: {
          type: 'dot',
          color: '#000000',
          gradient: undefined
        },
        cornersDotOptions: {
          type: 'dot',
          color: '#000000',
          gradient: undefined
        }
      };
    }
  }
];
