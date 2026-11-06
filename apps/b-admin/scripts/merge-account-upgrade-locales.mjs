/**
 * Writes account_upgrade into zh_CN / en_US / ko_KR / ja_JP locale JSON.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const POP_ZH = {
  pro_storage: `<div class='cb-popover-min'><b>视频存储空间</b>：用户上传视频内容所占用的存储空间大小，专业版用户提供的存储空间为30G。<br/>支持超大文件（单文件大于5G）视频上传，支持批量上传、支持断点续传。<blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户如果每个视频文件大小为200M，那么专业版的30G空间，可以存放约153个视频文件。</p></blockquote></div>`,
  pro_traffic_m: `<div class='cb-popover-min'><b>视频观看流量</b>：用户观看视频时消耗的CDN加速流量，专业版用户提供的流量为60G/月。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，也因此会涉及观看视频时消耗的CDN加速流量。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  pro_traffic_y: `<div class='cb-popover-min'><b>流量合计：12个月x60G=720G(年)</b>。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，支持100万人同时在线并发能力。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  cls_storage: `<div class='cb-popover-min'><b>视频存储空间</b>：用户上传视频内容所占用的存储空间大小，经典版用户提供的存储空间为40G。<br/>支持超大文件（单文件大于5G）视频上传，支持批量上传、支持断点续传。<blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户如果每个视频文件大小为200M，那么经典版的40G空间，可以存放约204个视频文件。</p></blockquote></div>`,
  cls_traffic_m: `<div class='cb-popover-min'><b>视频观看流量</b>：用户观看视频时消耗的CDN加速流量，经典版用户提供的流量为100G/月。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，也因此会涉及观看视频时消耗的CDN加速流量。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  cls_traffic_y: `<div class='cb-popover-min'><b>流量合计：12个月x100G=1200G(年)</b>。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，支持100万人同时在线并发能力。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  pio_storage: `<div class='cb-popover-min'><b>视频存储空间</b>：用户上传视频内容所占用的存储空间大小，先锋版用户提供的存储空间为60G。<br/>支持超大文件（单文件大于5G）视频上传，支持批量上传、支持断点续传。<blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户如果每个视频文件大小为200M，那么经典版的60G空间，可以存放约307个视频文件。</p></blockquote></div>`,
  pio_traffic_m: `<div class='cb-popover-min'><b>视频观看流量</b>：用户观看视频时消耗的CDN加速流量，先锋版用户提供的流量为145G/月。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，也因此会涉及观看视频时消耗的CDN加速流量。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  pio_traffic_y: `<div class='cb-popover-min'><b>流量合计：12个月x145G=1740G(年)</b>。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，支持100万人同时在线并发能力。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  exc_storage: `<div class='cb-popover-min'><b>视频存储空间</b>：用户上传视频内容所占用的存储空间大小，卓越版用户提供的存储空间高达为150G。<br/>支持超大文件（单文件大于5G）视频上传，支持批量上传、支持断点续传。<br/>酷播云卓越版，能满足大部分企业用户的视频存储和播放需求，超高性价比。</div>`,
  exc_traffic_m: `<div class='cb-popover-min'><b>视频观看流量</b>：用户观看视频时消耗的CDN加速流量，卓越版用户提供的流量为300G/月。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，也因此会涉及观看视频时消耗的CDN加速流量。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  exc_traffic_y: `<div class='cb-popover-min'><b>流量合计：12个月x300G=3600G(年)</b>。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，支持100万人同时在线并发能力。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  ent_storage: `<div class='cb-popover-min'><b>视频存储空间</b>：用户上传视频内容所占用的存储空间大小，企业版用户提供的存储空间高达为500G。<br/>支持超大文件（单文件大于5G）视频上传，支持批量上传、支持断点续传。<br/>酷播云企业版，为视频存储和播放用量高需求的公司企业或其他机构组织，提供企业级优质视频服务。</div>`,
  ent_traffic_m: `<div class='cb-popover-min'><b>视频观看流量</b>：用户观看视频时消耗的CDN加速流量，企业版用户提供的流量为1T/月。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，也因此会涉及观看视频时消耗的CDN加速流量。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`,
  ent_traffic_y: `<div class='cb-popover-min'><b>流量合计：12个月x1T=12T(年)</b>。平台做了全CDN节点分发，观看者会从就近节点中获取视频进行播放，所以观看视频会非常快速和流畅，支持100万人同时在线并发能力。<br/><blockquote class='cb-popover-blockquote'><p class='text-gray'>例如：用户原始视频文件大小为200M（5分钟时长），平台超清压缩编码后，用户完整观看一次该视频，大约只会消耗该视频大小1/3的流量，约66M左右。</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>酷播云平台自带的标清、高清、超清视频编码机制，经测算，能节省视频文件本大小约40%-60%的流量消耗，能极大的节省用户流量成本，从而降低视频存储、视频服务的整体成本，深受用户欢迎。</p></blockquote></div>`
};

const POP_EN = {
  pro_storage: `<div class='cb-popover-min'><b>Video storage</b>: Professional includes <b>30&nbsp;GB</b> for uploaded videos. Supports very large files (over 5&nbsp;GB per file), batch uploads, and resumable uploads.<blockquote class='cb-popover-blockquote'><p class='text-gray'>Example: at ~200&nbsp;MB per file, about 153 files fit in 30&nbsp;GB.</p></blockquote></div>`,
  pro_traffic_m: `<div class='cb-popover-min'><b>Viewing traffic</b>: CDN traffic used when viewers watch video—<b>60&nbsp;GB/month</b> on Professional. Traffic is served from nearby CDN nodes for smooth playback.<blockquote class='cb-popover-blockquote'><p class='text-gray'>Example: a 200&nbsp;MB source clip (~5&nbsp;min) often uses about one-third of its size per full view after transcoding (~66&nbsp;MB).</p></blockquote><blockquote class='cb-popover-blockquote'><p class='text-gray'>SD/HD/UHD profiles typically save an estimated 40–60% versus raw file size.</p></blockquote></div>`,
  pro_traffic_y: `<div class='cb-popover-min'><b>Annual traffic</b>: 12 × 60&nbsp;GB = <b>720&nbsp;GB/year</b>. CDN delivery supports large concurrent audiences.<blockquote class='cb-popover-blockquote'><p class='text-gray'>Same viewing/traffic notes as monthly traffic apply for the full year.</p></blockquote></div>`,
  cls_storage: `<div class='cb-popover-min'><b>Video storage</b>: Classic includes <b>40&nbsp;GB</b>. Large files (over 5&nbsp;GB), batch upload, and resumable upload supported.<blockquote class='cb-popover-blockquote'><p class='text-gray'>Example: ~200&nbsp;MB per file → about 204 files.</p></blockquote></div>`,
  cls_traffic_m: `<div class='cb-popover-min'><b>Viewing traffic</b>: <b>100&nbsp;GB/month</b> on Classic, delivered via CDN.<blockquote class='cb-popover-blockquote'><p class='text-gray'>Example viewing/traffic ratios similar to Professional.</p></blockquote></div>`,
  cls_traffic_y: `<div class='cb-popover-min'><b>Annual traffic</b>: 12 × 100&nbsp;GB = <b>1,200&nbsp;GB/year</b>. High concurrency playback via CDN.</div>`,
  pio_storage: `<div class='cb-popover-min'><b>Video storage</b>: Pioneer includes <b>60&nbsp;GB</b>. Large files (over 5&nbsp;GB), batch upload, and resumable upload supported.<blockquote class='cb-popover-blockquote'><p class='text-gray'>Example: ~200&nbsp;MB per file → about 307 files.</p></blockquote></div>`,
  pio_traffic_m: `<div class='cb-popover-min'><b>Viewing traffic</b>: <b>145&nbsp;GB/month</b> on Pioneer.</div>`,
  pio_traffic_y: `<div class='cb-popover-min'><b>Annual traffic</b>: 12 × 145&nbsp;GB = <b>1,740&nbsp;GB/year</b>.</div>`,
  exc_storage: `<div class='cb-popover-min'><b>Video storage</b>: Excellent includes <b>150&nbsp;GB</b>. Large files (over 5&nbsp;GB), batch and resumable uploads. Designed for typical enterprise storage and playback needs.</div>`,
  exc_traffic_m: `<div class='cb-popover-min'><b>Viewing traffic</b>: <b>300&nbsp;GB/month</b> on Excellent.</div>`,
  exc_traffic_y: `<div class='cb-popover-min'><b>Annual traffic</b>: 12 × 300&nbsp;GB = <b>3,600&nbsp;GB/year</b>.</div>`,
  ent_storage: `<div class='cb-popover-min'><b>Video storage</b>: Enterprise includes <b>500&nbsp;GB</b>. Large files (over 5&nbsp;GB), batch and resumable uploads. Built for organizations with heavy storage and playback needs.</div>`,
  ent_traffic_m: `<div class='cb-popover-min'><b>Viewing traffic</b>: <b>1&nbsp;TB/month</b> on Enterprise.</div>`,
  ent_traffic_y: `<div class='cb-popover-min'><b>Annual traffic</b>: 12 × 1&nbsp;TB = <b>12&nbsp;TB/year</b>.</div>`
};

const POP_KO = {
  pro_storage: `<div class='cb-popover-min'><b>영상 저장공간</b>: 프로페셔널 <b>30GB</b>. 5GB 초과 대용량 파일, 일괄 및 이어붙이기 업로드 지원.</div>`,
  pro_traffic_m: `<div class='cb-popover-min'><b>시청 트래픽</b>: CDN 기준 <b>60GB/월</b>. 인근 노드 배포로 원활한 재생.</div>`,
  pro_traffic_y: `<div class='cb-popover-min'><b>연간 트래픽</b>: 12×60GB=<b>720GB/년</b>.</div>`,
  cls_storage: `<div class='cb-popover-min'><b>영상 저장공간</b>: 클래식 <b>40GB</b>. 대용량·일괄·이어붙이기 업로드 지원.</div>`,
  cls_traffic_m: `<div class='cb-popover-min'><b>시청 트래픽</b>: <b>100GB/월</b>.</div>`,
  cls_traffic_y: `<div class='cb-popover-min'><b>연간 트래픽</b>: <b>1,200GB/년</b>.</div>`,
  pio_storage: `<div class='cb-popover-min'><b>영상 저장공간</b>: 파이오니어 <b>60GB</b>.</div>`,
  pio_traffic_m: `<div class='cb-popover-min'><b>시청 트래픽</b>: <b>145GB/월</b>.</div>`,
  pio_traffic_y: `<div class='cb-popover-min'><b>연간 트래픽</b>: <b>1,740GB/년</b>.</div>`,
  exc_storage: `<div class='cb-popover-min'><b>영상 저장공간</b>: 엑설런트 <b>150GB</b>. 기업 일반 수요에 적합.</div>`,
  exc_traffic_m: `<div class='cb-popover-min'><b>시청 트래픽</b>: <b>300GB/월</b>.</div>`,
  exc_traffic_y: `<div class='cb-popover-min'><b>연간 트래픽</b>: <b>3,600GB/년</b>.</div>`,
  ent_storage: `<div class='cb-popover-min'><b>영상 저장공간</b>: 엔터프라이즈 <b>500GB</b>. 대규모 이용 기관용.</div>`,
  ent_traffic_m: `<div class='cb-popover-min'><b>시청 트래픽</b>: <b>1TB/월</b>.</div>`,
  ent_traffic_y: `<div class='cb-popover-min'><b>연간 트래픽</b>: <b>12TB/년</b>.</div>`
};

const POP_JA = {
  pro_storage: `<div class='cb-popover-min'><b>動画ストレージ</b>：プロ版は<b>30GB</b>。5GB超の大容量ファイル・一括・アップロード再開に対応。</div>`,
  pro_traffic_m: `<div class='cb-popover-min'><b>視聴トラフィック</b>：CDN視聴トラフィック<b>60GB/月</b>（プロ版）。</div>`,
  pro_traffic_y: `<div class='cb-popover-min'><b>年間トラフィック</b>：12×60GB＝<b>720GB/年</b>。</div>`,
  cls_storage: `<div class='cb-popover-min'><b>動画ストレージ</b>：クラシック版<b>40GB</b>。</div>`,
  cls_traffic_m: `<div class='cb-popover-min'><b>視聴トラフィック</b>：<b>100GB/月</b>。</div>`,
  cls_traffic_y: `<div class='cb-popover-min'><b>年間トラフィック</b>：<b>1,200GB/年</b>。</div>`,
  pio_storage: `<div class='cb-popover-min'><b>動画ストレージ</b>：パイオニア版<b>60GB</b>。</div>`,
  pio_traffic_m: `<div class='cb-popover-min'><b>視聴トラフィック</b>：<b>145GB/月</b>。</div>`,
  pio_traffic_y: `<div class='cb-popover-min'><b>年間トラフィック</b>：<b>1,740GB/年</b>。</div>`,
  exc_storage: `<div class='cb-popover-min'><b>動画ストレージ</b>：エクセレント版<b>150GB</b>。</div>`,
  exc_traffic_m: `<div class='cb-popover-min'><b>視聴トラフィック</b>：<b>300GB/月</b>。</div>`,
  exc_traffic_y: `<div class='cb-popover-min'><b>年間トラフィック</b>：<b>3,600GB/年</b>。</div>`,
  ent_storage: `<div class='cb-popover-min'><b>動画ストレージ</b>：エンタープライズ版<b>500GB</b>。</div>`,
  ent_traffic_m: `<div class='cb-popover-min'><b>視聴トラフィック</b>：<b>1TB/月</b>。</div>`,
  ent_traffic_y: `<div class='cb-popover-min'><b>年間トラフィック</b>：<b>12TB/年</b>。</div>`
};

function baseUi(locale) {
  const isZh = locale === 'zh_CN';
  return {
    page_title: isZh ? '套餐购买' : locale === 'en_US' ? 'Plans' : locale === 'ko_KR' ? '요금제 구매' : 'プラン購入',
    intro_1a:
      locale === 'zh_CN'
        ? '用户可根据自己实际的'
        : locale === 'en_US'
          ? 'Choose a plan based on your needs for '
          : locale === 'ko_KR'
            ? '실제 필요에 맞게 '
            : 'ニーズ（',
    intro_1strong:
      locale === 'zh_CN'
        ? '空间、流量、功能'
        : locale === 'en_US'
          ? 'storage, traffic, and features'
          : locale === 'ko_KR'
            ? '저장공간·트래픽·기능'
            : '容量・トラフィック・機能',
    intro_1b:
      locale === 'zh_CN'
        ? '方面需求，选择适合自己的套餐。'
        : locale === 'en_US'
          ? '.'
          : locale === 'ko_KR'
            ? ' 중심으로 알맞은 요금제를 선택하세요.'
            : '）に合わせてプランをお選びください。',
    intro_2a:
      locale === 'zh_CN'
        ? '平台支持 '
        : locale === 'en_US'
          ? 'Secure payments via '
          : locale === 'ko_KR'
            ? '결제: '
            : 'お支払いは ',
    intro_pay_stripe: 'Stripe',
    intro_2b:
      locale === 'zh_CN'
        ? ' 安全支付'
        : locale === 'en_US'
          ? ' (credit/debit cards).'
          : locale === 'ko_KR'
            ? ' (신용/체크카드) 지원'
            : '（クレジット/デビットカード）に対応しています。',
    compare_link:
      locale === 'zh_CN'
        ? '详细套餐功能对比'
        : locale === 'en_US'
          ? 'Full plan comparison'
          : locale === 'ko_KR'
            ? '요금제 기능 비교'
            : 'プラン機能の詳細比較',
    currency_symbol: '¥',
    per_year:
      locale === 'zh_CN' ? '/年' : locale === 'en_US' ? '/yr' : locale === 'ko_KR' ? '/년' : '/年',
    original_price:
      locale === 'zh_CN' ? '{amount}元' : locale === 'en_US' ? '¥{amount}' : locale === 'ko_KR' ? '{amount}위안' : '{amount}元',
    lbl_storage:
      locale === 'zh_CN'
        ? '存储空间 {size}'
        : locale === 'en_US'
          ? 'Storage {size}'
          : locale === 'ko_KR'
            ? '저장 {size}'
            : 'ストレージ {size}',
    lbl_traffic_month:
      locale === 'zh_CN'
        ? '观看流量 {amt}/月'
        : locale === 'en_US'
          ? 'Traffic {amt}/mo'
          : locale === 'ko_KR'
            ? '시청 트래픽 {amt}/월'
            : '視聴トラフィック {amt}/月',
    lbl_traffic_year_inline:
      locale === 'zh_CN'
        ? '{amt}/年流量'
        : locale === 'en_US'
          ? '{amt}/year'
          : locale === 'ko_KR'
            ? '{amt}/년 트래픽'
            : '{amt}/年のトラフィック',
    lbl_traffic_year_ultra:
      locale === 'zh_CN'
        ? '超高12T/年流量'
        : locale === 'en_US'
          ? 'Up to 12&nbsp;TB/year traffic'
          : locale === 'ko_KR'
            ? '최대 12TB/년 트래픽'
            : '最大12TB/年のトラフィック',
    estimated_views_before:
      locale === 'zh_CN' ? '预估观看数' : locale === 'en_US' ? 'Est. views' : locale === 'ko_KR' ? '예상 조회수' : '推定視聴回数',
    estimated_views_after:
      locale === 'zh_CN' ? '次/月' : locale === 'en_US' ? '/mo' : locale === 'ko_KR' ? '회/월' : '回/月',
    feature_playback:
      locale === 'zh_CN'
        ? '尽享超高清\\稳定\\流畅播放'
        : locale === 'en_US'
          ? 'Smooth HD/UHD playback'
          : locale === 'ko_KR'
            ? '고화질 안정 재생'
            : '高画質・安定再生',
    feature_footer:
      locale === 'zh_CN'
        ? '支持关闭或自定义页脚标识'
        : locale === 'en_US'
          ? 'Hide or customize footer branding'
          : locale === 'ko_KR'
            ? '푸터 표시 끄기/사용자 지정'
            : 'フッター表示のオフ／カスタム',
    btn_buy:
      locale === 'zh_CN' ? '立即购买' : locale === 'en_US' ? 'Buy now' : locale === 'ko_KR' ? '구매하기' : '購入する',
    advantage_compare:
      locale === 'zh_CN' ? '优势对比' : locale === 'en_US' ? 'Compare' : locale === 'ko_KR' ? '장점 비교' : '比較',
    plan_pro:
      locale === 'zh_CN'
        ? '专业版'
        : locale === 'en_US'
          ? 'Professional'
          : locale === 'ko_KR'
            ? '프로페셔널'
            : 'プロフェッショナル',
    plan_classic:
      locale === 'zh_CN' ? '经典版' : locale === 'en_US' ? 'Classic' : locale === 'ko_KR' ? '클래식' : 'クラシック',
    plan_pioneer:
      locale === 'zh_CN' ? '先锋版' : locale === 'en_US' ? 'Pioneer' : locale === 'ko_KR' ? '파이오니어' : 'パイオニア',
    plan_excellent:
      locale === 'zh_CN' ? '卓越版' : locale === 'en_US' ? 'Excellent' : locale === 'ko_KR' ? '엑설런트' : 'エクセレント',
    plan_enterprise:
      locale === 'zh_CN' ? '企业版' : locale === 'en_US' ? 'Enterprise' : locale === 'ko_KR' ? '엔터프라이즈' : 'エンタープライズ',
    badge_recommended:
      locale === 'zh_CN' ? '推荐款' : locale === 'en_US' ? 'Popular' : locale === 'ko_KR' ? '추천' : 'おすすめ',
    badge_traffic_more:
      locale === 'zh_CN' ? '流量多' : locale === 'en_US' ? 'More traffic' : locale === 'ko_KR' ? '트래픽 많음' : 'トラフィック多め',
    badge_super_value:
      locale === 'zh_CN' ? '超实惠' : locale === 'en_US' ? 'Great value' : locale === 'ko_KR' ? '가성비' : 'お得',
    badge_best_deal:
      locale === 'zh_CN' ? '超划算' : locale === 'en_US' ? 'Best deal' : locale === 'ko_KR' ? '특가' : 'おトク',
    badge_hot: 'Hot',
    highlight_more_space:
      locale === 'zh_CN' ? '空间更大' : locale === 'en_US' ? 'More space' : locale === 'ko_KR' ? '더 큰 용량' : '容量アップ',
    highlight_more_traffic:
      locale === 'zh_CN' ? '流量更多' : locale === 'en_US' ? 'More traffic' : locale === 'ko_KR' ? '더 많은 트래픽' : 'トラフィック増',
    highlight_cost_effective:
      locale === 'zh_CN' ? '高性价比' : locale === 'en_US' ? 'High value' : locale === 'ko_KR' ? '가성비' : 'コスパ',
    lbl_super_views:
      locale === 'zh_CN'
        ? '超高观看量'
        : locale === 'en_US'
          ? 'Very high views'
          : locale === 'ko_KR'
            ? '초대형 조회'
            : '超大視聴ボリューム',
    combo_slash: ' / '
  };
}

function pack(locale) {
  const popovers =
    locale === 'zh_CN' ? POP_ZH : locale === 'en_US' ? POP_EN : locale === 'ko_KR' ? POP_KO : POP_JA;
  return {
    ...baseUi(locale),
    popovers
  };
}

const locales = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP'];

for (const locale of locales) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  json.account_upgrade = pack(locale);
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged account_upgrade into locale JSON files.');
