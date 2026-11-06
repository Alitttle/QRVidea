import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class VideoPoolExtDto {
  @ApiProperty({ description: 'Large images', type: String, isArray: true })
  images_b?: string[];

  @ApiProperty({ description: 'Small images', type: String, isArray: true })
  images?: string[];

  @ApiProperty({ description: 'Video rotation' })
  rotate?: string;

  @ApiProperty({ description: 'Whether it is VIP transcoding' })
  isVip?: string;

  @ApiProperty({ description: 'FLV address for bitrate 1' })
  swf_link1?: string;

  @ApiProperty({ description: 'FLV address for bitrate 2' })
  swf_link2?: string;

  @ApiProperty({ description: 'FLV address for bitrate 3' })
  swf_link3?: string;

  @ApiProperty({ description: 'Video type' })
  type?: string;

  @ApiProperty({ description: 'IP address used to upload the video' })
  uploadIp?: string;

  @ApiProperty({ description: 'Large cover image' })
  first_image_b?: string;

  @ApiProperty({ description: 'Small cover image' })
  first_image?: string;

  @ApiProperty({ description: 'Status of bitrate 1' })
  level_status_1?: string;

  @ApiProperty({ description: 'Status of bitrate 2' })
  level_status_2?: string;

  @ApiProperty({ description: 'Status of bitrate 3' })
  level_status_3?: string;

  @ApiProperty({ description: 'Source video file size' })
  source_filesize?: number;

  @ApiProperty({ description: 'MD5 checksum' })
  md5checksum?: string;

  @ApiProperty({ description: 'Callback URL' })
  callbackurl?: string;

  @ApiProperty({ description: 'Sub-account ID' })
  childuserid?: string;

  @ApiProperty({ description: 'Sub-account name' })
  childusername?: string;

  @ApiProperty({ description: 'WEBM address for bitrate 1' })
  webm_link1?: string;

  @ApiProperty({ description: 'WEBM address for bitrate 2' })
  webm_link2?: string;

  @ApiProperty({ description: 'WEBM address for bitrate 3' })
  webm_link3?: string;

  @ApiProperty({ description: 'Default video address' })
  default_videolink?: string;

  @ApiProperty({ description: 'Default HLS video address' })
  default_hls_videolink?: string;

  @ApiProperty({ description: 'Source video encoding library, e.g. "h264"' })
  original_encoding?: string;

  @ApiProperty({ description: 'Source video resolution' })
  original_definition?: string;

  @ApiProperty({ description: 'Total frames of the video' })
  original_tot_fr?: string;

  @ApiProperty({ description: 'Display aspect ratio' })
  display_aspect_ratio?: string;

  @ApiProperty({ description: 'Frame rate' })
  original_fps?: string;

  @ApiProperty({ description: 'Bit rate' })
  original_br?: string;

  @ApiProperty({ description: 'Audio format, e.g. "aac"' })
  original_audioft?: string;

  @ApiProperty({ description: 'Audio bit rate' })
  original_ar?: string;

  @ApiProperty({ description: 'Audio bit rate value, e.g. "128"' })
  original_ab?: string;

  @ApiProperty({ description: 'Number of audio channels' })
  original_ac?: string;

  @ApiProperty({ description: 'Play duration in seconds, e.g. "159.0"' })
  playtime?: string;

  @ApiProperty({ description: 'Play duration, e.g. "00:02:39"' })
  duration?: string;

  @ApiProperty({ description: 'Player width' })
  playerwidth?: number;

  @ApiProperty({ description: 'Player height' })
  playerheight?: number;

  @ApiProperty({ description: 'Whether to auto play' })
  autoplay?: number;

  @ApiProperty({ description: 'Default bit rate for playback' })
  my_br?: string;

  @ApiProperty({ description: 'Output bit rates, e.g. "256,512,1228"' })
  out_br?: string;

  @ApiProperty({ description: 'Resolution, e.g. "480x270,640x360,1280x720"' })
  resolution?: string;

  @ApiProperty({ description: 'Video ID' })
  video_pool_id?: string;

  @ApiProperty({ description: '1.25x speed, "Y/N"', name: '125x' })
  x125?: string;

  @ApiProperty({ description: '1.5x speed, "Y/N"', name: '15x' })
  x15?: string;

  @ApiProperty({ description: '2.0x speed, "Y/N"', name: '20x' })
  x20?: string;

  @ApiProperty({ description: 'Target file extension, e.g. ".flv"' })
  target_fileext?: string;

  @ApiProperty({ description: 'Whether it is audio' })
  isAudio?: string;

  @ApiProperty({ description: 'Whether it is encrypted' })
  seed?: number;

  @ApiProperty({ description: 'Encryption key' })
  seed_const?: number;

  @ApiProperty({ description: 'Offset of encrypted video for bitrate 1' })
  position1?: number;

  @ApiProperty({ description: 'Offset of encrypted video for bitrate 2' })
  position2?: number;

  @ApiProperty({ description: 'Offset of encrypted video for bitrate 3' })
  position3?: number;

  @ApiProperty({ description: 'Length of meta for bitrate 1' })
  size1?: number;

  @ApiProperty({ description: 'Length of meta for bitrate 2' })
  size2?: number;

  @ApiProperty({ description: 'Length of meta for bitrate 3' })
  size3?: number;

  @ApiProperty({ description: 'Size of encoded FLV for bitrate 1' })
  filesize1?: number;

  @ApiProperty({ description: 'Size of encoded FLV for bitrate 2' })
  filesize2?: number;

  @ApiProperty({ description: 'Size of encoded FLV for bitrate 3' })
  filesize3?: number;

  @ApiProperty({ description: 'Source, e.g. "Local"' })
  source?: string;

  @ApiProperty({
    description:
      'Source video, e.g. "f248aca381/4/f248aca381b17c6b7df0aabee2d002d4.mp4"',
  })
  source_file?: string;

  @ApiProperty({ description: 'MP4 address for bitrate 1' })
  mp4_link1?: string;

  @ApiProperty({ description: 'M3U8 address for bitrate 1' })
  m3u8_link1?: string;

  @ApiProperty({ description: 'MP4 address for bitrate 2' })
  mp4_link2?: string;

  @ApiProperty({ description: 'MP4 address for bitrate 3' })
  mp4_link3?: string;

  @ApiProperty({
    description: 'Whether screen recording is optimized, e.g. "0"',
  })
  luping?: string;

  @ApiProperty({ description: 'Group of bitrate 1' })
  level_group_1?: string;

  @ApiProperty({ description: 'Group of bitrate 2' })
  level_group_2?: string;

  @ApiProperty({ description: 'Group of bitrate 3' })
  level_group_3?: string;

  @ApiProperty({ description: 'Image address for player progress bar' })
  progressImage?: string;

  @ApiProperty({ description: 'Viewing password' })
  password?: string;

  @ApiProperty({ description: 'Visitor information collection settings' })
  qid?: string;

  @ApiProperty({ description: 'Player ID' })
  playerid?: string;

  @ApiProperty({ description: 'Sub-video' })
  subvideo?: string;

  @ApiProperty({ description: 'Player name' })
  playername?: string;

  @ApiProperty({ description: 'Promotion link' })
  tg_url?: string;

  @ApiProperty({ description: 'Promotion content' })
  tg_content?: string;

  @ApiProperty({ description: 'Promotion type' })
  tg_content_type?: string;

  @ApiProperty({ description: 'Promotion position' })
  tg_position?: string;

  @ApiProperty({ description: 'Promotion opacity' })
  tg_opacity?: string;

  @ApiProperty({ description: 'Keywords' })
  keyword?: string;

  @ApiProperty({ description: 'Whether PPT courseware exists' })
  ppt?: string;

  @ApiProperty({ description: 'Subtitle file' })
  video_srt?: string;

  @ApiProperty({
    description: 'Subtitles with punctuation',
    type: String,
    isArray: true,
  })
  punctuationSrt?: string[];

  @ApiProperty({ description: 'Source file playback settings' })
  keepsource?: string;

  @ApiProperty({ description: 'Video status before deletion' })
  prev_status?: string;

  // 1.25x speed links
  @ApiProperty({
    description: '1.25x speed link for bitrate 1',
    name: '125x_link1',
  })
  x125_link1?: string;

  @ApiProperty({
    description: '1.25x speed link for bitrate 2',
    name: '125x_link2',
  })
  x125_link2?: string;

  @ApiProperty({
    description: '1.25x speed link for bitrate 3',
    name: '125x_link3',
  })
  x125_link3?: string;

  @ApiProperty({ description: 'Group of 1.25x speed bitrate 1' })
  level_group_1_125x?: string;

  @ApiProperty({ description: 'Group of 1.25x speed bitrate 2' })
  level_group_2_125x?: string;

  @ApiProperty({ description: 'Group of 1.25x speed bitrate 3' })
  level_group_3_125x?: string;

  // 1.5x speed links
  @ApiProperty({
    description: '1.5x speed link for bitrate 1',
    name: '15x_link1',
  })
  x15_link1?: string;

  @ApiProperty({
    description: '1.5x speed link for bitrate 2',
    name: '15x_link2',
  })
  x15_link2?: string;

  @ApiProperty({
    description: '1.5x speed link for bitrate 3',
    name: '15x_link3',
  })
  x15_link3?: string;

  @ApiProperty({ description: 'Group of 1.5x speed bitrate 1' })
  level_group_1_15x?: string;

  @ApiProperty({ description: 'Group of 1.5x speed bitrate 2' })
  level_group_2_15x?: string;

  @ApiProperty({ description: 'Group of 1.5x speed bitrate 3' })
  level_group_3_15x?: string;

  // 2.0x speed links
  @ApiProperty({
    description: '2.0x speed link for bitrate 1',
    name: '20x_link1',
  })
  x20_link1?: string;

  @ApiProperty({
    description: '2.0x speed link for bitrate 2',
    name: '20x_link2',
  })
  x20_link2?: string;

  @ApiProperty({
    description: '2.0x speed link for bitrate 3',
    name: '20x_link3',
  })
  x20_link3?: string;

  @ApiProperty({ description: 'Group of 2.0x speed bitrate 1' })
  level_group_1_20x?: string;

  @ApiProperty({ description: 'Group of 2.0x speed bitrate 2' })
  level_group_2_20x?: string;

  @ApiProperty({ description: 'Group of 2.0x speed bitrate 3' })
  level_group_3_20x?: string;

  @ApiProperty({
    description:
      'Information brought by customer uploaded video, passed back to customer during callback',
  })
  state?: string;

  @ApiProperty({
    description: 'Whether it is transferred from the live system',
  })
  fromLive?: number;

  @ApiProperty({ description: 'AAC link' })
  aac_link?: string;

  @ApiProperty({ description: 'Authorization settings' })
  playauth?: string;

  @ApiProperty({ description: 'Clip video' })
  clipvideo?: string;

  @ApiProperty({ description: 'Whether the first image has been changed' })
  changeImg?: string;

  @ApiProperty({ description: 'Format' })
  format?: string;

  // Sharing page information
  @ApiProperty({ description: 'WeChat page ID' })
  wechatPageId?: string;

  @ApiProperty({ description: 'Title' })
  title?: string;

  @ApiProperty({ description: 'Introduction' })
  intro?: string;

  @ApiProperty({ description: 'Cover image' })
  coverimage?: string;

  @ApiProperty({ description: 'Whether to show likes, "Y/N"' })
  showLikesEnabled?: string;

  @ApiProperty({ description: 'Base likes count' })
  baselikes?: number;

  @ApiProperty({ description: 'Whether to show viewers, "Y/N"' })
  showViewersEnabled?: string;

  @ApiProperty({ description: 'Base viewers count' })
  baseviewers?: number;

  @ApiProperty({ description: 'Logo image' })
  logoimage?: string;

  @ApiProperty({ description: 'Button type' })
  buttonType?: string;

  @ApiProperty({ description: 'Button name' })
  buttonName?: string;

  @ApiProperty({ description: 'Button href' })
  buttonHref?: string;

  @ApiProperty({ description: 'Button color' })
  btnColor?: string;

  @ApiProperty({ description: 'Character color' })
  characterColor?: string;

  @ApiProperty({ description: 'WeChat title' })
  wechatTitle?: string;

  @ApiProperty({ description: 'WeChat introduction' })
  wechatIntro?: string;

  @ApiProperty({ description: 'WeChat image' })
  wechatImage?: string;

  @ApiProperty({ description: 'Template ID' })
  templateId?: string;

  @ApiProperty({
    description:
      'Storage product type, dfs / oss / both, empty means stored on dfs',
  })
  storage_type?: string;

  @ApiProperty({ description: 'Player preview duration' })
  previewDuration?: number;

  @ApiProperty({ description: 'Original pixel format' })
  original_pix_fmt?: string;

  @ApiProperty({ description: 'Original profile' })
  original_profile?: string;

  @ApiProperty({ description: 'Original audio duration' })
  original_audio_duration?: string;

  @ApiProperty({ description: 'Original audio profile' })
  original_audio_profile?: string;

  @ApiProperty({ description: 'Domain restriction switch, default is on (1)' })
  domainSwitch?: number = 1;

  @ApiProperty({
    description: 'Video replacement flag, replaced video is marked as 1',
  })
  videoChanged?: string;

  @ApiProperty({ description: 'Watermark' })
  watermark?: string;

  @ApiProperty({ description: 'Watermark location' })
  watermarkLocation?: string;

  @ApiProperty({
    description: 'Redirect URL, has value when fromLive=1 and keepsource=1',
    name: 'redirect_url',
  })
  redirectUrl?: string;

  @ApiProperty({ description: 'Real-time slicing switch, 1 means on' })
  realtimeSlicing?: number;

  @ApiProperty({ description: 'Whether it is AB stream video. 1-yes, 0-no' })
  traceStream?: number;

  @ApiProperty({
    description:
      'Original number of clarity levels, used for clarity completion function',
  })
  oldDfNum?: number;

  @ApiProperty({ description: 'Image bucket' })
  imgBkt?: string;

  @ApiProperty({
    description: 'SEO friendly switch, N or null is off, Y is on',
  })
  seoEnabled?: string;

  /** ===== 防录屏：跑马灯 ===== */

  @ApiProperty({
    description: '跑马灯开关：Y-开启 N-关闭',
    enum: ['Y', 'N'],
  })
  @IsOptional()
  @IsIn(['Y', 'N'])
  marqueeEnabled?: 'Y' | 'N';

  @ApiProperty({
    description: '跑马灯类型：fixed-固定值 nickname-用户昵称',
    enum: ['fixed', 'nickname'],
  })
  @IsOptional()
  @IsIn(['fixed', 'nickname'])
  marqueeType?: 'fixed' | 'nickname';

  @ApiProperty({
    description: '跑马灯文字（fixed 类型时的内容）',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  marquee?: string;

  @ApiProperty({
    description: '跑马灯字号（px）',
  })
  @IsOptional()
  @IsNumber()
  marqueeFontSize?: number;

  @ApiProperty({
    description: '跑马灯字体颜色，如 #000000',
  })
  @IsOptional()
  @IsString()
  marqueeFontColor?: string;

  @ApiProperty({
    description: '跑马灯不透明度，0-100（100 为不透明）',
  })
  @IsOptional()
  @IsNumber()
  marqueeOpacity?: number;

  @ApiProperty({
    description: '跑马灯显示方式：roll-滚动 flicker-闪烁',
    enum: ['roll', 'flicker'],
  })
  @IsOptional()
  @IsIn(['roll', 'flicker'])
  marqueeShowMode?: 'roll' | 'flicker';

  @ApiProperty({
    description: '跑马灯移动速度：60/140/200/270/340',
  })
  @IsOptional()
  @IsString()
  marqueeSpeed?: string;

  @ApiProperty({
    description: '双跑马灯开关：Y-开启 N-关闭',
    enum: ['Y', 'N'],
  })
  @IsOptional()
  @IsIn(['Y', 'N'])
  marqueeDoubleEnabled?: 'Y' | 'N';

  /** ===== 防录屏：水印 ===== */

  @ApiProperty({
    description: '水印开关：Y-开启 N-关闭',
    enum: ['Y', 'N'],
  })
  @IsOptional()
  @IsIn(['Y', 'N'])
  watermarkEnabled?: 'Y' | 'N';

  @ApiProperty({
    description: '水印类型：fixed-固定值 nickname-用户昵称',
    enum: ['fixed', 'nickname'],
  })
  @IsOptional()
  @IsIn(['fixed', 'nickname'])
  watermarkType?: 'fixed' | 'nickname';

  @ApiProperty({
    description: '水印文字（fixed 类型时的内容）',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  watermarkContent?: string;

  @ApiProperty({
    description: '水印字号：small-小 middle-中 large-大',
    enum: ['small', 'middle', 'large'],
  })
  @IsOptional()
  @IsIn(['small', 'middle', 'large'])
  watermarkFontSize?: 'small' | 'middle' | 'large';

  @ApiProperty({
    description: '水印透明度，0-100（100 为全透明）',
  })
  @IsOptional()
  @IsNumber()
  watermarkOpacity?: number;
}
