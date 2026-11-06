import { ApiProperty } from '@nestjs/swagger';

export interface Ext {
  qid: string;
  seed: number;
  type: string;
  isVip: string;
  my_br: string;
  size1: number;
  size2: number;
  size3: number;
  state: string;
  images: string[];
  luping: string;
  out_br: string;
  rotate: string;
  isAudio: string;
  autoplay: number;
  duration: string;
  fromLive: number;
  images_b: string[];
  password: string;
  playauth: string;
  playtime: string;
  uploadIp: string;
  filesize1: number;
  filesize2: number;
  filesize3: number;
  mp4_link1: string;
  mp4_link2: string;
  mp4_link3: string;
  m3u8_link1: string;
  m3u8_link2: string;
  m3u8_link3: string;
  position1: number;
  position2: number;
  position3: number;
  swf_link1: string;
  keepsource: string;
  resolution: string;
  seed_const: number;
  templateId: string;
  callbackurl: string;
  first_image: string;
  coverimage: string;
  logoimage: string;
  md5checksum: string;
  original_ab: string;
  original_ac: string;
  original_ar: string;
  original_br: string;
  playerwidth: number;
  source_file: string;
  domainSwitch: number;
  original_fps: string;
  playerheight: number;
  storage_type: string;
  childusername: string;
  first_image_b: string;
  level_group_1: string;
  progressImage: string;
  video_pool_id: string;
  level_status_1: string;
  target_fileext: string;
  original_tot_fr: string;
  source_filesize: number;
  original_audioft: string;
  original_pix_fmt: string;
  original_profile: string;
  default_videolink: string;
  default_hls_videolink: string;
  original_encoding: string;
  original_definition: string;
  display_aspect_ratio: string;
  original_audio_profile: string;
  original_audio_duration: string;
  intro: string;

  /** 防录屏：跑马灯 */
  marqueeEnabled?: 'Y' | 'N';
  marqueeType?: 'fixed' | 'nickname';
  marquee?: string;
  marqueeFontSize?: number;
  marqueeFontColor?: string;
  marqueeOpacity?: number;
  marqueeShowMode?: 'roll' | 'flicker';
  marqueeSpeed?: string;
  marqueeDoubleEnabled?: 'Y' | 'N';
  /** 防录屏：水印 */
  watermarkEnabled?: 'Y' | 'N';
  watermarkType?: 'fixed' | 'nickname';
  watermarkContent?: string;
  watermarkFontSize?: 'small' | 'middle' | 'large';
  watermarkOpacity?: number;
}

/**
 * DTO class for Ext interface with Swagger documentation
 */
export class ExtDto {
  @ApiProperty({ description: 'Visitor information collection settings' })
  qid: string;

  @ApiProperty({ description: 'Whether it is encrypted' })
  seed: number;

  @ApiProperty({ description: 'Video type' })
  type: string;

  @ApiProperty({ description: 'Whether it is VIP transcoding' })
  isVip: string;

  @ApiProperty({ description: 'Default bit rate for playback' })
  my_br: string;

  @ApiProperty({ description: 'Length of meta for bitrate 1' })
  size1: number;

  @ApiProperty({ description: 'Length of meta for bitrate 2' })
  size2: number;

  @ApiProperty({ description: 'Length of meta for bitrate 3' })
  size3: number;

  @ApiProperty({
    description:
      'Information brought by customer uploaded video, passed back to customer during callback',
  })
  state: string;

  @ApiProperty({ description: 'Small images', type: String, isArray: true })
  images: string[];

  @ApiProperty({
    description: 'Whether screen recording is optimized, e.g. "0"',
  })
  luping: string;

  @ApiProperty({ description: 'Output bit rates, e.g. "256,512,1228"' })
  out_br: string;

  @ApiProperty({ description: 'Video rotation' })
  rotate: string;

  @ApiProperty({ description: 'Whether it is audio' })
  isAudio: string;

  @ApiProperty({ description: 'Whether to auto play' })
  autoplay: number;

  @ApiProperty({ description: 'Play duration, e.g. "00:02:39"' })
  duration: string;

  @ApiProperty({
    description: 'Whether it is transferred from the live system',
  })
  fromLive: number;

  @ApiProperty({ description: 'Large images', type: String, isArray: true })
  images_b: string[];

  @ApiProperty({ description: 'Viewing password' })
  password: string;

  @ApiProperty({ description: 'Authorization settings' })
  playauth: string;

  @ApiProperty({ description: 'Play duration in seconds, e.g. "159.0"' })
  playtime: string;

  @ApiProperty({ description: 'IP address used to upload the video' })
  uploadIp: string;

  @ApiProperty({ description: 'Size of encoded FLV for bitrate 1' })
  filesize1: number;

  @ApiProperty({ description: 'Size of encoded FLV for bitrate 2' })
  filesize2: number;

  @ApiProperty({ description: 'Size of encoded FLV for bitrate 3' })
  filesize3: number;

  @ApiProperty({ description: 'MP4 address for bitrate 1' })
  mp4_link1: string;

  @ApiProperty({ description: 'MP4 address for bitrate 2' })
  mp4_link2: string;

  @ApiProperty({ description: 'MP4 address for bitrate 3' })
  mp4_link3: string;

  @ApiProperty({ description: 'M3U8 address for bitrate 1' })
  m3u8_link1: string;

  @ApiProperty({ description: 'M3U8 address for bitrate 2' })
  m3u8_link2: string;

  @ApiProperty({ description: 'M3U8 address for bitrate 3' })
  m3u8_link3: string;

  @ApiProperty({ description: 'Offset of encrypted video for bitrate 1' })
  position1: number;

  @ApiProperty({ description: 'Offset of encrypted video for bitrate 2' })
  position2: number;

  @ApiProperty({ description: 'Offset of encrypted video for bitrate 3' })
  position3: number;

  @ApiProperty({ description: 'FLV address for bitrate 1' })
  swf_link1: string;

  @ApiProperty({ description: 'Source file playback settings' })
  keepsource: string;

  @ApiProperty({ description: 'Resolution, e.g. "480x270,640x360,1280x720"' })
  resolution: string;

  @ApiProperty({ description: 'Encryption key' })
  seed_const: number;

  @ApiProperty({ description: 'Template ID' })
  templateId: string;

  @ApiProperty({ description: 'Callback URL' })
  callbackurl: string;

  @ApiProperty({ description: 'Small cover image' })
  first_image: string;

  @ApiProperty({ description: 'Custom cover image for sharing page' })
  coverimage: string;

  @ApiProperty({ description: 'Brand logo image' })
  logoimage: string;

  @ApiProperty({ description: 'MD5 checksum' })
  md5checksum: string;

  @ApiProperty({ description: 'Audio bit rate value, e.g. "128"' })
  original_ab: string;

  @ApiProperty({ description: 'Number of audio channels' })
  original_ac: string;

  @ApiProperty({ description: 'Audio bit rate' })
  original_ar: string;

  @ApiProperty({ description: 'Bit rate' })
  original_br: string;

  @ApiProperty({ description: 'Player width' })
  playerwidth: number;

  @ApiProperty({
    description:
      'Source video, e.g. "f248aca381/4/f248aca381b17c6b7df0aabee2d002d4.mp4"',
  })
  source_file: string;

  @ApiProperty({ description: 'Domain restriction switch, default is on (1)' })
  domainSwitch: number;

  @ApiProperty({ description: 'Frame rate' })
  original_fps: string;

  @ApiProperty({ description: 'Player height' })
  playerheight: number;

  @ApiProperty({
    description:
      'Storage product type, dfs / oss / both, empty means stored on dfs',
  })
  storage_type: string;

  @ApiProperty({ description: 'Sub-account name' })
  childusername: string;

  @ApiProperty({ description: 'Large cover image' })
  first_image_b: string;

  @ApiProperty({ description: 'Group of bitrate 1' })
  level_group_1: string;

  @ApiProperty({ description: 'Image address for player progress bar' })
  progressImage: string;

  @ApiProperty({ description: 'Video ID' })
  video_pool_id: string;

  @ApiProperty({ description: 'Status of bitrate 1' })
  level_status_1: string;

  @ApiProperty({ description: 'Target file extension, e.g. ".flv"' })
  target_fileext: string;

  @ApiProperty({ description: 'Total frames of the video' })
  original_tot_fr: string;

  @ApiProperty({ description: 'Source video file size' })
  source_filesize: number;

  @ApiProperty({ description: 'Audio format, e.g. "aac"' })
  original_audioft: string;

  @ApiProperty({ description: 'Original pixel format' })
  original_pix_fmt: string;

  @ApiProperty({ description: 'Original profile' })
  original_profile: string;

  @ApiProperty({ description: 'Default video address' })
  default_videolink: string;

  @ApiProperty({ description: 'Source video encoding library, e.g. "h264"' })
  original_encoding: string;

  @ApiProperty({ description: 'Source video resolution' })
  original_definition: string;

  @ApiProperty({ description: 'Display aspect ratio' })
  display_aspect_ratio: string;

  @ApiProperty({ description: 'Original audio profile' })
  original_audio_profile: string;

  @ApiProperty({ description: 'Original audio duration' })
  original_audio_duration: string;
}

export interface DeleteVideoItem {
  video_pool_id: string;
  ext: string;
}

/** 彻底删除时从 video_pool 流式查询的行 */
export interface PermanentDeleteVideoRow {
  video_pool_id: string;
  ext: string;
  catatree?: string;
  size?: string | number;
  cataid?: string;
  storage_type?: string;
  userid: string;
}
