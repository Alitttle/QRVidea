import { SocialMediaType } from "./type";
import officialWebsiteIcon from "~/assets/images/platform/office-website.png";
import linkedInIcon from "~/assets/images/platform/linkedin.png";
import emailIcon from "~/assets/images/platform/email.png";
import youTubeIcon from "~/assets/images/platform/youtube.png";
import telegramIcon from "~/assets/images/platform/telegram.png";
import facebookIcon from "~/assets/images/platform/meta.png";
import twitterIcon from "~/assets/images/platform/x.png";
import tikTokIcon from "~/assets/images/platform/tiktok.png";
import instagramIcon from "~/assets/images/platform/instagram.png";
import pinterestIcon from "~/assets/images/platform/pinterest.png";
import weChatIcon from "~/assets/images/platform/wechat.png";
import whatsAppIcon from "~/assets/images/platform/whatsapp.png";
import { emitter, EmitterEvents } from "~/hooks/use-event-emitter";
import type { ChannelContactInfo } from "~/interface/brand-channel";

export const useContactList = (channelContact?: ChannelContactInfo) => {
  const contact = channelContact;

  const { t } = useI18n();

  const contactList = computed(() => {
    if (!contact) return [];

    return [
      {
        isOpen: contact.isOpenOfficialWebsite,
        href: contact.officialWebsiteUrl,
        image: officialWebsiteIcon,
        alt: t("contact.officialWebsite"),
        type: SocialMediaType.OfficialWebsite,
      },
      {
        isOpen: contact.isOpenEmail,
        href: contact.emailUrl ? `mailto:${contact.emailUrl}` : "",
        hrefText: contact.emailUrl,
        image: emailIcon,
        alt: t("contact.email"),
        type: SocialMediaType.Email,
      },
      {
        isOpen: contact.isOpenLinkedIn,
        href: contact.linkedInUrl,
        image: linkedInIcon,
        alt: t("contact.linkedIn"),
        type: SocialMediaType.LinkedIn,
      },
      {
        isOpen: contact.isOpenYouTube,
        href: contact.youTubeUrl,
        image: youTubeIcon,
        alt: t("contact.youTube"),
        type: SocialMediaType.YouTube,
      },
      {
        isOpen: contact.isOpenTikTok,
        href: contact.tikTokUrl,
        image: tikTokIcon,
        alt: t("contact.tikTok"),
        type: SocialMediaType.TikTok,
      },
      {
        isOpen: contact.isOpenFacebook,
        href: contact.facebookUrl,
        image: facebookIcon,
        alt: t("contact.facebook"),
        type: SocialMediaType.Facebook,
      },
      {
        isOpen: contact.isOpenTwitter,
        href: contact.twitterUrl,
        image: twitterIcon,
        alt: t("contact.twitter"),
        type: SocialMediaType.X,
      },
      {
        isOpen: contact.isOpenPinterest,
        href: contact.pinterestUrl,
        image: pinterestIcon,
        alt: t("contact.pinterest"),
        type: SocialMediaType.Pinterest,
      },
      {
        isOpen: contact.isOpenTelegram,
        href: contact.telegramUrl,
        image: telegramIcon,
        alt: t("contact.telegram"),
        type: SocialMediaType.Telegram,
      },
      {
        isOpen: contact.isOpenInstagram,
        href: contact.instagramUrl,
        image: instagramIcon,
        alt: t("contact.instagram"),
        type: SocialMediaType.Instagram,
      },
      {
        isOpen: contact.isOpenWhatsApp,
        href: contact.whatsAppPhoneNumber
          ? `https://wa.me/${contact.whatsAppCountryCode}${contact.whatsAppPhoneNumber}`
          : "",
        image: whatsAppIcon,
        alt: t("contact.whatsApp"),
        type: SocialMediaType.WhatsApp,
      },
      {
        isOpen: contact.isOpenWeChat,
        onClick: showWeChatQR,
        image: weChatIcon,
        alt: t("contact.weChat"),
        type: SocialMediaType.Wechat,
      },
    ].filter((item) => item.isOpen);
  });

  function showWeChatQR() {
    emitter.emit(EmitterEvents.ShowWeChatQRDialog);
  }

  return {
    contactList,
  };
};
