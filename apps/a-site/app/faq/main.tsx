import {hydrateRoot} from 'react-dom/client';
import {FAQPage, FAQSection} from './components';
import {copy, type Locale} from './data';
import {mountVeoAssistant} from '../support/VeoAssistant';

const bundle: Record<string, Record<string, string>> = {};
for (const locale of ['es-MX', 'en', 'zh-CN'] as Locale[]) {
  bundle[locale] = {faqFooter: copy.name[locale], faqSkip: copy.skip[locale], faqClosingTitle: copy.closingTitle[locale], faqClosingLink: copy.closingLink[locale]};
}
window.I18n.extend(bundle);
function updateHelpLinks(locale: Locale) {
  document.querySelectorAll<HTMLAnchorElement>('.marketing-footer a[data-i18n="faqFooter"]').forEach(link => {link.href = `/faq?lang=${locale}`;});
}
updateHelpLinks(window.I18n.locale);
window.I18n.subscribe(updateHelpLinks);
const home = document.getElementById('faq-home-root');
const page = document.getElementById('faq-page-root');
if (home) hydrateRoot(home, <FAQSection/>);
if (page) hydrateRoot(page, <FAQPage/>);
mountVeoAssistant();
