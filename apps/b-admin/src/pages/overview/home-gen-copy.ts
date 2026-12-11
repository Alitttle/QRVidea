/**
 * 首页生成器文案：六语种，随语言切换。
 */
import { computed } from 'vue';
import { Language } from '@/store/system-setting';
import { useI18n } from '@/intl/i18n';

export interface HomeGenCopy {
  title: string;
  tabsLabel: string;
  eyebrow: string;
  lead: string;
  tabLink: string;
  tabImage: string;
  tabVideo: string;
  tabAudio: string;
  tabFile: string;
  linkLabel: string;
  linkPlaceholder: string;
  linkInvalid: string;
  dropTitle: string;
  dropHint: string;
  clearFile: string;
  fileTooLarge: string;
  videoShareFailed: string;
  trialStartFailed: string;
  prepareFailed: string;
  storageFailed: string;
  storageNetworkFailed: string;
  completeFailed: string;
  sizeLabel: string;
  sizeS: string;
  sizeM: string;
  sizeL: string;
  generate: string;
  generating: string;
  clear: string;
  qrHint: string;
  payloadLabel: string;
  localNote: string;
  downloadPng: string;
  downloadSvg: string;
  downloadPage: string;
  downloadOriginal: string;
  openPage: string;
  copyPayload: string;
  copied: string;
  shareTitle: string;
  shareMissing: string;
  backHome: string;
}

const ZH_CN: HomeGenCopy = {
  trialStartFailed: '暂时无法开启访客试用。所选内容已保留，请重试。',
  prepareFailed: '内容服务未能准备上传，请重试。',
  storageFailed: '文件存储拒绝了上传，请重试。',
  storageNetworkFailed: '无法连接文件存储，请检查网络后重试。',
  completeFailed: '文件已传输，但保存到内容管理失败，请重试。',
  videoShareFailed: '文件上传失败，请点击生成二维码重试。',
  title: '二维码生成工作台',
  tabsLabel: '选择要生成二维码的内容类型',
  eyebrow: 'QRVidea · QR 创作台',
  lead: '链接、图像、视频、音频、文件，五类内容在首页直接生成二维码：输入即预览，产出即可下载、可分享。',
  tabLink: '链接',
  tabImage: '图像',
  tabVideo: '视频',
  tabAudio: '音频',
  tabFile: '文件',
  linkLabel: '要编码的网址',
  linkPlaceholder: 'https:// 开头，例如你的店铺页或活动页',
  linkInvalid: '请输入以 http:// 或 https:// 开头的完整网址',
  dropTitle: '点击选择或把文件拖到这里',
  dropHint: '图片 / 视频 / 音频 / 文档均可；生成后自动保存到内容管理',
  clearFile: '移除文件',
  fileTooLarge: '文件超过 512MB，请先拆分或压缩',
  sizeLabel: '二维码尺寸',
  sizeS: '小 240px',
  sizeM: '中 360px',
  sizeL: '大 520px',
  generate: '生成二维码',
  generating: '生成中…',
  clear: '清空',
  qrHint: '填好左侧内容后，这里会实时出现二维码',
  payloadLabel: '二维码内容',
  localNote:
    '二维码指向本机预览页（保存在本浏览器，可反复打开）。跨设备分享请用「下载独立网页」或「下载原文件」。',
  downloadPng: '下载 PNG',
  downloadSvg: '下载 SVG',
  downloadPage: '下载独立网页',
  downloadOriginal: '下载原文件',
  openPage: '打开预览页',
  copyPayload: '复制内容',
  copied: '已复制',
  shareTitle: '扫码结果',
  shareMissing: '该预览已过期或不在本浏览器中，请回到首页重新生成。',
  backHome: '返回首页'
};

const EN_US: HomeGenCopy = {
  trialStartFailed: 'We couldn’t start your guest workspace. Your selection is still here. Please try again.',
  prepareFailed: 'The content service could not prepare the upload. Try again.',
  storageFailed: 'File storage rejected the upload. Try again.',
  storageNetworkFailed: 'Could not reach file storage. Check your connection and try again.',
  completeFailed: 'The file was transferred, but saving it to Content management failed. Try again.',
  videoShareFailed: 'The file upload failed. Select Generate QR to retry.',
  title: 'QR generator studio',
  tabsLabel: 'Pick what the QR code should carry',
  eyebrow: 'QRVidea · QR STUDIO',
  lead: 'Links, images, videos, audio and files: generate a QR code right on the homepage. Type or drop, preview instantly, download and share.',
  tabLink: 'Link',
  tabImage: 'Image',
  tabVideo: 'Video',
  tabAudio: 'Audio',
  tabFile: 'File',
  linkLabel: 'URL to encode',
  linkPlaceholder: 'Start with https://, e.g. your store or campaign page',
  linkInvalid: 'Enter a full URL starting with http:// or https://',
  dropTitle: 'Click to choose or drop a file here',
  dropHint:
    'Images, video, audio or documents; saved to Content management after generation',
  clearFile: 'Remove file',
  fileTooLarge:
    'The file is over 512MB. Split or compress it first.',
  sizeLabel: 'QR size',
  sizeS: 'S 240px',
  sizeM: 'M 360px',
  sizeL: 'L 520px',
  generate: 'Generate QR',
  generating: 'Generating…',
  clear: 'Clear',
  qrHint: 'Fill in the left side and the QR appears here live',
  payloadLabel: 'QR payload',
  localNote:
    'The QR opens a local preview kept in this browser and can be reopened anytime. To share on other devices use “Download standalone page” or “Download original file”.',
  downloadPng: 'Download PNG',
  downloadSvg: 'Download SVG',
  downloadPage: 'Download standalone page',
  downloadOriginal: 'Download original file',
  openPage: 'Open preview',
  copyPayload: 'Copy payload',
  copied: 'Copied',
  shareTitle: 'Scan result',
  shareMissing:
    'This preview expired or lives in another browser. Regenerate it on the homepage.',
  backHome: 'Back to home'
};

const ZH_TW: HomeGenCopy = {
  trialStartFailed: '暫時無法開啟訪客試用。已保留選取的內容，請重試。',
  prepareFailed: '內容服務無法準備上傳，請重試。',
  storageFailed: '檔案儲存服務拒絕了上傳，請重試。',
  storageNetworkFailed: '無法連線至檔案儲存服務，請檢查網路後重試。',
  completeFailed: '檔案已傳輸，但儲存至內容管理失敗，請重試。',
  videoShareFailed: '檔案上傳失敗，請點選產生 QR 碼重試。',
  title: '二維碼生成工作台',
  tabsLabel: '選擇要生成二維碼的內容類型',
  eyebrow: 'QRVidea · QR 創作台',
  lead: '連結、圖像、影片、音訊、檔案，五類內容在首頁直接生成二維碼：輸入即預覽，產出即可下載、可分享。',
  tabLink: '連結',
  tabImage: '圖像',
  tabVideo: '影片',
  tabAudio: '音訊',
  tabFile: '檔案',
  linkLabel: '要編碼的網址',
  linkPlaceholder: 'https:// 開頭，例如你的店面頁或活動頁',
  linkInvalid: '請輸入以 http:// 或 https:// 開頭的完整網址',
  dropTitle: '點擊選擇或把檔案拖到這裡',
  dropHint: '圖片／影片／音訊／檔案皆可；產生後自動儲存到內容管理',
  clearFile: '移除檔案',
  fileTooLarge: '檔案超過 512MB，請先拆分或壓縮',
  sizeLabel: '二維碼尺寸',
  sizeS: '小 240px',
  sizeM: '中 360px',
  sizeL: '大 520px',
  generate: '生成二維碼',
  generating: '生成中…',
  clear: '清空',
  qrHint: '填好左側內容後，這裡會即時出現二維碼',
  payloadLabel: '二維碼內容',
  localNote:
    '二維碼指向本機預覽頁（存於本瀏覽器，可反覆開啟）。跨裝置請用「下載獨立網頁」或「下載原始檔案」。',
  downloadPng: '下載 PNG',
  downloadSvg: '下載 SVG',
  downloadPage: '下載獨立網頁',
  downloadOriginal: '下載原始檔案',
  openPage: '開啟預覽頁',
  copyPayload: '複製內容',
  copied: '已複製',
  shareTitle: '掃碼結果',
  shareMissing: '該預覽已過期或不在本瀏覽器中，請回到首頁重新生成。',
  backHome: '返回首頁'
};

const ES_ES: HomeGenCopy = {
  trialStartFailed: 'No pudimos abrir tu espacio de invitado. Conservamos tu selección. Vuelve a intentarlo.',
  prepareFailed: 'El servicio de contenido no pudo preparar la carga. Vuelve a intentarlo.',
  storageFailed: 'El almacenamiento rechazó la carga. Vuelve a intentarlo.',
  storageNetworkFailed: 'No se pudo conectar con el almacenamiento. Revisa tu conexión y vuelve a intentarlo.',
  completeFailed: 'El archivo se transfirió, pero no pudo guardarse en Gestión de contenido. Vuelve a intentarlo.',
  videoShareFailed: 'No se pudo subir el archivo. Selecciona Generar QR para reintentar.',
  title: 'Estudio de códigos QR',
  tabsLabel: 'Elige qué llevará el código QR',
  eyebrow: 'QRVidea · CREADOR DE QR',
  lead: 'Enlaces, imágenes, videos, audio y archivos: genera el código QR aquí mismo. Escribe o suelta, previsualiza al instante, descarga y comparte.',
  tabLink: 'Enlace',
  tabImage: 'Imagen',
  tabVideo: 'Video',
  tabAudio: 'Audio',
  tabFile: 'Archivo',
  linkLabel: 'URL a codificar',
  linkPlaceholder: 'Empieza con https://, por ejemplo tu tienda o campaña',
  linkInvalid: 'Escribe una URL completa que empiece con http:// o https://',
  dropTitle: 'Haz clic o suelta el archivo aquí',
  dropHint:
    'Imágenes, video, audio o documentos; se guardan en Gestión de contenido al generar el QR',
  clearFile: 'Quitar archivo',
  fileTooLarge:
    'El archivo supera los 512MB. Divídelo o comprímelo.',
  sizeLabel: 'Tamaño del QR',
  sizeS: 'S 240px',
  sizeM: 'M 360px',
  sizeL: 'L 520px',
  generate: 'Generar QR',
  generating: 'Generando…',
  clear: 'Limpiar',
  qrHint: 'Completa el lado izquierdo y el QR aparece aquí en vivo',
  payloadLabel: 'Contenido del QR',
  localNote:
    'El QR abre una vista local guardada en este navegador y se puede volver a abrir. Para otros equipos usa «Descargar página independiente» o «Descargar archivo original».',
  downloadPng: 'Descargar PNG',
  downloadSvg: 'Descargar SVG',
  downloadPage: 'Descargar página independiente',
  downloadOriginal: 'Descargar archivo original',
  openPage: 'Abrir vista previa',
  copyPayload: 'Copiar contenido',
  copied: 'Copiado',
  shareTitle: 'Resultado del escaneo',
  shareMissing:
    'Esta vista expiró o vive en otro navegador. Vuelve a generarla en la portada.',
  backHome: 'Ir a la portada'
};

const JA_JP: HomeGenCopy = {
  trialStartFailed: 'ゲスト用ワークスペースを開始できませんでした。選択内容は保持されています。もう一度お試しください。',
  prepareFailed: 'コンテンツサービスがアップロードを準備できませんでした。もう一度お試しください。',
  storageFailed: 'ストレージがアップロードを拒否しました。もう一度お試しください。',
  storageNetworkFailed: 'ストレージに接続できません。接続を確認して再度お試しください。',
  completeFailed: 'ファイルは転送されましたが、コンテンツ管理に保存できませんでした。もう一度お試しください。',
  videoShareFailed: 'ファイルをアップロードできませんでした。QR コードの生成をもう一度お試しください。',
  title: 'QRコード生成スタジオ',
  tabsLabel: 'QRに載せる内容を選んでください',
  eyebrow: 'QRVidea · QR コード作成',
  lead: 'リンク・画像・動画・音声・ファイルの5種類をトップページでそのままQR化。入力すれば即プレビュー、生成物はダウンロードと共有可能です。',
  tabLink: 'リンク',
  tabImage: '画像',
  tabVideo: '動画',
  tabAudio: '音声',
  tabFile: 'ファイル',
  linkLabel: 'エンコードするURL',
  linkPlaceholder: 'https:// で開始、店舗ページやキャンペーンページなど',
  linkInvalid: 'http:// または https:// で始まる完全なURLを入力してください',
  dropTitle: 'クリックして選択、またはファイルをドロップ',
  dropHint:
    '画像・動画・音声・ドキュメント対応；大きいファイルは本ブラウザに保存され何度でもプレビューできます',
  clearFile: 'ファイルを削除',
  fileTooLarge:
    'ファイルが512MBを超えています。ブラウザ保存の上限を超えるため分割・圧縮してください',
  sizeLabel: 'QRサイズ',
  sizeS: '小 240px',
  sizeM: '中 360px',
  sizeL: '大 520px',
  generate: 'QRを生成',
  generating: '生成中…',
  clear: 'クリア',
  qrHint: '左側を入力すると、ここにQRが即時表示されます',
  payloadLabel: 'QRの内容',
  localNote:
    'QRは本ブラウザに保存されたローカルプレビューを開きます。何度でも表示可能です。別端末では「単体ページをダウンロード」または「元ファイルを保存」をご利用ください。',
  downloadPng: 'PNGを保存',
  downloadSvg: 'SVGを保存',
  downloadPage: '単体ページを保存',
  downloadOriginal: '元ファイルを保存',
  openPage: 'プレビューを開く',
  copyPayload: '内容をコピー',
  copied: 'コピーしました',
  shareTitle: 'スキャン結果',
  shareMissing:
    'このプレビューは失効したか別ブラウザにあります。トップで再生成してください。',
  backHome: 'トップへ戻る'
};

const KO_KR: HomeGenCopy = {
  trialStartFailed: '게스트 작업 공간을 시작할 수 없습니다. 선택한 내용은 유지됩니다. 다시 시도하세요.',
  prepareFailed: '콘텐츠 서비스가 업로드를 준비하지 못했습니다. 다시 시도하세요.',
  storageFailed: '저장소가 업로드를 거부했습니다. 다시 시도하세요.',
  storageNetworkFailed: '파일 저장소에 연결할 수 없습니다. 연결을 확인한 후 다시 시도하세요.',
  completeFailed: '파일을 전송했지만 콘텐츠 관리에 저장하지 못했습니다. 다시 시도하세요.',
  videoShareFailed: '파일을 업로드할 수 없습니다. QR 코드 생성을 다시 시도하세요.',
  title: 'QR 코드 생성 스튜디오',
  tabsLabel: 'QR에 담을 내용을 선택하세요',
  eyebrow: 'QRVidea · QR 코드 만들기',
  lead: '링크·이미지·영상·오디오·파일, 다섯 종류를 홈에서 바로 QR로 만듭니다. 입력 즉시 미리보기, 결과물은 다운로드와 공유가 가능합니다.',
  tabLink: '링크',
  tabImage: '이미지',
  tabVideo: '영상',
  tabAudio: '오디오',
  tabFile: '파일',
  linkLabel: '인코딩할 URL',
  linkPlaceholder: 'https:// 로 시작, 예: 스토어 또는 캠페인 페이지',
  linkInvalid: 'http:// 또는 https:// 로 시작하는 전체 URL을 입력하세요',
  dropTitle: '클릭해서 선택하거나 파일을 끌어놓기',
  dropHint:
    '이미지·영상·오디오·문서 지원; 큰 파일은 이 브라우저에 저장되어 반복 미리보기가 가능합니다',
  clearFile: '파일 제거',
  fileTooLarge:
    '파일이 512MB를 넘습니다. 브라우저 저장 한도를 초과하므로 분할·압축해 주세요',
  sizeLabel: 'QR 크기',
  sizeS: '소 240px',
  sizeM: '중 360px',
  sizeL: '대 520px',
  generate: 'QR 생성',
  generating: '생성 중…',
  clear: '지우기',
  qrHint: '왼쪽을 입력하면 여기에 QR이 바로 표시됩니다',
  payloadLabel: 'QR 내용',
  localNote:
    'QR은 이 브라우저에 저장된 로컬 미리보기를 엽니다. 언제든 다시 열 수 있습니다. 다른 기기에서는 «독립 페이지 다운로드» 또는 «원본 파일 다운로드»를 사용하세요.',
  downloadPng: 'PNG 다운로드',
  downloadSvg: 'SVG 다운로드',
  downloadPage: '독립 페이지 다운로드',
  downloadOriginal: '원본 파일 다운로드',
  openPage: '미리보기 열기',
  copyPayload: '내용 복사',
  copied: '복사됨',
  shareTitle: '스캔 결과',
  shareMissing:
    '이 미리보기는 만료되었거나 다른 브라우저에 있습니다. 홈에서 다시 생성하세요.',
  backHome: '홈으로'
};

const COPY: Record<string, HomeGenCopy> = {
  [Language.ZH_CN]: ZH_CN,
  [Language.ZH_TW]: ZH_TW,
  [Language.EN_US]: EN_US,
  [Language.ES_ES]: ES_ES,
  [Language.JA_JP]: JA_JP,
  [Language.KO_KR]: KO_KR
};

export function useHomeGenCopy() {
  const { currentLang } = useI18n();
  return computed(() => COPY[currentLang.value] || EN_US);
}
