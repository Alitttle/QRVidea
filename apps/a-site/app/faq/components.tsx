import {useEffect, useState} from 'react';
import {categories, copy, faqs, filterFAQs, type Category, type FAQItem, type Locale} from './data';

declare global {
  interface Window {
    I18n: {locale: Locale; extend: (messages: Record<string, Record<string, string>>) => void; subscribe: (listener: (locale: Locale) => void) => unknown};
  }
}
function useLocale() {
  // Hydration starts with the same Spanish content as the static HTML.
  const [locale, setLocale] = useState<Locale>('es-MX');
  useEffect(() => {
    let active = true;
    setLocale(window.I18n.locale);
    window.I18n.subscribe(next => { if (active) setLocale(next); });
    return () => { active = false; };
  }, []);
  return locale;
}
export function FAQAccordion({items, locale, open, onToggle}: {
  items: FAQItem[]; locale: Locale; open: string | null; onToggle: (id: string) => void;
}) {
  return <div className="faq-list">{items.map(item => {
    const expanded = open === item.id;
    return <article className="faq-item" id={`faq-${item.id}`} key={item.id}>
      <h3><button id={`question-${item.id}`} type="button" aria-expanded={expanded}
        aria-controls={`answer-${item.id}`} onClick={() => onToggle(item.id)}>
        <span>{item.question[locale]}</span><svg className="faq-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>
      </button></h3>
      <div className="faq-answer" id={`answer-${item.id}`} role="region" aria-labelledby={`question-${item.id}`} hidden={!expanded}>
        <p>{item.answer[locale]}</p>
        {item.link && <div className="faq-answer-links"><a href={item.link.href}>{item.link.label[locale]} <span aria-hidden="true">→</span></a></div>}
      </div>
    </article>;
  })}</div>;
}
export function FAQSection() {
  const locale = useLocale();
  const [open, setOpen] = useState<string | null>('primer-qr');
  return <div className="faq-home-layout">
    <header className="faq-home-heading"><p className="faq-eyebrow">{copy.eyebrow[locale]}</p>
      <h2 id="faq-title">{copy.homeTitle[locale]}</h2><p>{copy.homeIntro[locale]}</p></header>
    <div><FAQAccordion items={faqs.filter(item => item.featured)} locale={locale} open={open}
      onToggle={id => setOpen(open === id ? null : id)}/>
      <a className="faq-view-all" href={`/faq?lang=${locale}`}>{copy.viewAll[locale]} <span aria-hidden="true">→</span></a>
    </div>
  </div>;
}
function readFilters() {
  const url = new URL(window.location.href);
  const category = url.searchParams.get('category');
  return {category: categories.some(item => item.id === category) ? category as Category : 'all' as Category,
    query: (url.searchParams.get('q') || '').slice(0, 200)};
}
function writeFilters(category: Category, query: string, push = false) {
  const url = new URL(window.location.href);
  if (category === 'all') url.searchParams.delete('category'); else url.searchParams.set('category', category);
  if (query) url.searchParams.set('q', query); else url.searchParams.delete('q');
  url.hash = '';
  window.history[push ? 'pushState' : 'replaceState'](null, '', url);
}
export function FAQSearch({locale, value, onChange}: {locale: Locale; value: string; onChange: (query: string) => void}) {
  return <div className="faq-search"><label htmlFor="faq-search">{copy.search[locale]}</label>
    <div className="faq-search-field"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
      <input id="faq-search" type="search" autoComplete="off" maxLength={200} value={value}
        placeholder={copy.placeholder[locale]} onChange={event => onChange(event.target.value)}/></div>
  </div>;
}
export function FAQCategoryNav({locale, selected, onSelect}: {locale: Locale; selected: Category; onSelect: (id: Category) => void}) {
  return <nav className="faq-categories" aria-label={copy.categoryLabel[locale]}>{categories.map(item =>
    <button type="button" key={item.id} aria-pressed={item.id === selected} onClick={() => onSelect(item.id)}>{item.name[locale]}</button>)}</nav>;
}
export function FAQPage() {
  const locale = useLocale();
  const [category, setCategory] = useState<Category>('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>('primer-qr');
  useEffect(() => {
    function restore() {
      const filters = readFilters();
      const hashId = window.location.hash.slice(1).replace(/^faq-/, '');
      const target = faqs.find(item => item.id === hashId);
      if (target) {
        // Shared question links always reveal the requested answer, even with stale filters.
        setCategory('all'); setQuery(''); setOpen(target.id);
        requestAnimationFrame(() => document.getElementById(`faq-${target.id}`)?.scrollIntoView({block: 'start'}));
      } else { setCategory(filters.category); setQuery(filters.query); }
    }
    restore(); window.addEventListener('popstate', restore); window.addEventListener('hashchange', restore);
    return () => {window.removeEventListener('popstate', restore); window.removeEventListener('hashchange', restore);};
  }, []);
  useEffect(() => {
    document.title = `${copy.name[locale]} · QRVidea`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', copy.description[locale]);
  }, [locale]);
  const items = filterFAQs(locale, category, query);
  function clear() {setCategory('all'); setQuery(''); writeFilters('all', '', true);}
  return <>
    <header className="faq-hero">
      <nav className="faq-breadcrumb" aria-label={locale === 'zh-CN' ? '面包屑导航' : locale === 'en' ? 'Breadcrumb' : 'Ruta de navegación'}><a href={`/?lang=${locale}`}>{copy.home[locale]}</a><span aria-hidden="true">/</span><span aria-current="page">{copy.name[locale]}</span></nav>
      <p className="faq-eyebrow">{copy.helpEyebrow[locale]}</p><h1>{copy.title[locale]}</h1><p className="faq-hero-intro">{copy.intro[locale]}</p>
    </header>
    <FAQSearch locale={locale} value={query} onChange={next => {setQuery(next); writeFilters(category, next);}}/>
    <section className="faq-results" aria-labelledby="faq-results-title">
      <FAQCategoryNav locale={locale} selected={category} onSelect={next => {setCategory(next); writeFilters(next, query, true);}}/>
      <div className="faq-results-body"><div className="faq-results-heading"><h2 id="faq-results-title">{categories.find(item => item.id === category)!.name[locale]}</h2>
        <p role="status" aria-live="polite" aria-atomic="true">{copy.count[locale].replace('{count}', String(items.length))}</p>
        {(query || category !== 'all') && <button className="faq-clear" type="button" onClick={clear}>{copy.clear[locale]}</button>}</div>
        {items.length ? <FAQAccordion items={items} locale={locale} open={open} onToggle={id => setOpen(open === id ? null : id)}/> :
          <div className="faq-empty"><h3>{copy.empty[locale]}</h3><p>{copy.emptyHint[locale]}</p><button type="button" onClick={clear}>{copy.clear[locale]}</button></div>}
      </div>
    </section>
    {/* Reserved for the real support channel the owner will supply later. No inactive CTA. */}
    <section id="soporte" data-support-slot hidden />
  </>;
}
