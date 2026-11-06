export function openWhatsAppShare(shareLink: string) {
  const message = shareLink;
  const whatsappUrl = "https://api.whatsapp.com/send?text=" + encodeURIComponent(message);
  window.open(whatsappUrl, '_blank');
}

export function openLinkedinShare(shareLink: string) {
  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareLink)}`;
  window.open(linkedinUrl, '_blank');
}

export function openTwitterShare(shareLink: string) {
  const twitterUrl = `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareLink)}`;
  window.open(twitterUrl, '_blank');
}

export function openFacebookShare(shareLink: string) {
  const twitterUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareLink)}`;
  window.open(twitterUrl, '_blank');
}

export function copyShare(shareLink: string) {
  try {
    navigator.clipboard.writeText(shareLink);
  } catch (err) {
      console.error('Failed to copy: ', err);
  }
}

export const defaultSharePlatform = ['whatsapp', 'linkedIn', 'x', 'facebook', 'copyLink'];
