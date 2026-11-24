import {useEffect, useRef, useState, type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {faqs, text, type Locale} from '../faq/data';

const words = {
  help: text('Ayuda de QRVidea', 'QRVidea help', 'QRVidea 官网帮助'),
  welcome: text('¡Hola! Soy Veo, el asistente de QRVidea. ¿En qué podemos ayudarte hoy?', 'Hi! I’m Veo, the QRVidea assistant. How can we help you today?', '你好，我是 QRVidea 的 Veo。今天有什么可以帮你？'),
  rules: text('Respuestas básicas de nuestras FAQ; no es un chat con IA ni una conversación en vivo.', 'Basic answers from our FAQ; this is not AI or live chat.', '根据常见问题提供基础规则解答，非 AI 或实时人工聊天。'),
  close: text('Cerrar ayuda', 'Close help', '关闭帮助'),
  browse: text('Ver todas las preguntas', 'View all questions', '查看全部问题'),
  support: text('Solicitar seguimiento', 'Request follow-up', '留下咨询，申请跟进'),
  ask: text('Escribe tu pregunta', 'Type your question', '输入你的问题'),
  send: text('Consultar', 'Ask', '查询'),
  fallback: text('No encontré una respuesta por palabras clave. Consulta las FAQ o déjanos tu consulta para que QRVidea pueda darle seguimiento.', 'No keyword answer matched. Browse the FAQ or leave your inquiry for QRVidea to follow up.', '没有匹配到关键词解答。你可以查看常见问题，或留下咨询让 QRVidea 后续跟进。'),
  contact: text('Si necesitas más ayuda, déjanos tu correo electrónico o WhatsApp y nuestro equipo podrá responderte.', 'If you need more help, leave your email or WhatsApp so our team can respond.', '需要进一步帮助时，可自愿留下邮箱或 WhatsApp，方便我们回复。'),
  purpose: text('Autorizo a QRVidea a usar estos datos para responder y dar seguimiento a esta consulta. No es una suscripción de publicidad.', 'I authorize QRVidea to use this information to respond and follow up on this inquiry. This is not a marketing subscription.', '我同意 QRVidea 使用这些信息回复和跟进本次咨询，不代表订阅营销信息。'),
  name: text('Nombre (opcional)', 'Name (optional)', '姓名（可选）'),
  email: text('Correo electrónico', 'Email', '电子邮箱'),
  phone: text('WhatsApp con código de país', 'WhatsApp with country code', 'WhatsApp（含国际区号）'),
  either: text('Completa al menos uno: correo o WhatsApp.', 'Provide at least one: email or WhatsApp.', '邮箱和 WhatsApp 至少填写一项。'),
  question: text('¿En qué necesitas ayuda?', 'What do you need help with?', '需要咨询什么问题？'),
  submit: text('Enviar consulta', 'Submit inquiry', '提交咨询'),
  sending: text('Enviando…', 'Sending…', '正在提交…'),
  done: text('Recibimos tu consulta. QRVidea podrá contactarte por el medio que indicaste.', 'We received your inquiry. QRVidea can contact you using the details provided.', '咨询已保存，QRVidea 可通过你提供的联系方式跟进。'),
  unavailable: text('El formulario no está disponible en este momento. Las FAQ siguen disponibles.', 'The contact form is unavailable right now. You can still browse the FAQ.', '咨询表单暂不可用，你仍然可以查阅常见问题。'),
  failed: text('No se pudo confirmar el envío. Revisa tus datos e inténtalo de nuevo.', 'Submission could not be confirmed. Check your details and try again.', '未能确认提交成功，请检查信息后重试。'),
  rate: text('Has enviado varias solicitudes. Inténtalo de nuevo en 15 minutos.', 'Too many requests. Please try again in 15 minutes.', '请求较多，请 15 分钟后重试。'),
};
const quickIds = ['primer-qr', 'subir-archivos', 'editar-sin-programar', 'actualizar-contenido'];
const rules: [string, string][] = [
  ['actualizar-contenido', 'actualiz|reimprim|update|reprint|更新|重新打印'],
  ['subir-archivos', 'subir|cargar|archivo|video|audio|pdf|upload|file|上传|文件|视频|音频'],
  ['editar-sin-programar', 'editar|plantilla|edit|template|模板|编辑'],
  ['registro-inicio-sesion', 'registro|sesion|cuenta|login|register|account|注册|登录|账户'],
  ['primer-qr', 'crear|codigo|create|qr|二维码'],
];
type Message = {question: string; id?: string};

function submissionId() {
  // randomUUID needs a secure context; local phone testing also uses LAN HTTP.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function VeoAssistant() {
  const [locale, setLocale] = useState<Locale>(window.I18n.locale);
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [contact, setContact] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const [inquiry, setInquiry] = useState('');
  const [phase, setPhase] = useState<'idle' | 'sending' | 'done' | 'failed' | 'rate'>('idle');
  const [contactError, setContactError] = useState(false);
  const submission = useRef<string>('');
  const panel = useRef<HTMLElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const say = (key: keyof typeof words) => words[key][locale];
  useEffect(() => {
    let active = true;
    fetch('/support-config.json', {credentials: 'omit'}).then(response => response.json()).then(value => {if (active) setEnabled(value.enabled === true);}).catch(() => {});
    window.I18n.subscribe(next => {if (active) setLocale(next);});
    return () => {active = false;};
  }, []);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
    function escape(event: KeyboardEvent) {if (event.key === 'Escape') close();}
    function resize() {
      const viewport = window.visualViewport;
      if (panel.current && viewport) {
        panel.current.style.setProperty('--veo-viewport', `${viewport.height}px`);
        panel.current.style.setProperty('--veo-keyboard', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
      }
    }
    document.addEventListener('keydown', escape);
    window.visualViewport?.addEventListener('resize', resize); resize();
    return () => {document.removeEventListener('keydown', escape); window.visualViewport?.removeEventListener('resize', resize);};
  }, [open]);
  function close() {setOpen(false); launcher.current?.focus();}
  function answer(value: string, id?: string) {
    const normalized = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const match = id || rules.find(([, pattern]) => new RegExp(pattern, 'i').test(normalized))?.[0];
    setMessages(previous => [...previous.slice(-9), {question: value, id: match}]);
    if (phase !== 'done') setInquiry(value);
    setQuestion('');
    if (!match) setContact(true);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === 'sending' || phase === 'done') return;
    const form = new FormData(event.currentTarget);
    if (!String(form.get('email') || '').trim() && !String(form.get('whatsapp') || '').trim()) {setContactError(true); return;}
    setContactError(false); setPhase('sending');
    try {
      submission.current ||= submissionId();
      const response = await fetch('/api/marketing-leads', {method: 'POST', credentials: 'omit', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({
        submissionId: submission.current, name: form.get('name'), email: form.get('email'), whatsapp: form.get('whatsapp'),
        question: inquiry, locale, source: window.location.pathname === '/faq' ? '/faq' : '/', consent: form.get('consent') === 'on', website: form.get('website'),
      })});
      if (!response.ok) {setPhase(response.status === 429 ? 'rate' : 'failed'); return;}
      setPhase('done');
    } catch {setPhase('failed');}
  }
  return <>
    {open && <aside ref={panel} id="veo-help-panel" className="veo-panel" aria-labelledby="veo-title">
      <header className="veo-header"><div><strong id="veo-title">Veo Assistant</strong><span>{say('help')}</span></div>
        <button type="button" className="veo-close" onClick={close} aria-label={say('close')}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
      <div className="veo-body"><p className="veo-welcome">{say('welcome')}</p><p className="veo-notice">{say('rules')}</p>
        <nav className="veo-questions" aria-label={say('help')}>{quickIds.map(id => {
          const item = faqs.find(value => value.id === id)!;
          return <button key={id} type="button" onClick={() => answer(item.question[locale], id)}>{item.question[locale]}</button>;
        })}</nav>
        <div className="veo-messages" aria-live="polite">{messages.map((message, index) => {
          const item = faqs.find(value => value.id === message.id);
          return <div className="veo-message" key={index}><p className="veo-question">{message.question}</p><p>{item ? item.answer[locale] : say('fallback')}</p>{item && <a href={`/faq?lang=${locale}#faq-${item.id}`}>{say('help')} ↗</a>}</div>;
        })}</div>
        <form className="veo-ask" onSubmit={event => {event.preventDefault(); if (question.trim()) answer(question.trim());}}>
          <label htmlFor="veo-question">{say('ask')}</label><input id="veo-question" value={question} maxLength={2000} required onChange={event => setQuestion(event.target.value)}/><button type="submit">{say('send')}</button>
        </form>
        <a className="veo-direct" href={`/faq?lang=${locale}`} onClick={close}>{say('browse')} →</a>
        {enabled ? <><button type="button" className="veo-chat" aria-expanded={contact} aria-controls="veo-contact-form" onClick={() => setContact(value => !value)}>{say('support')}</button>
          {contact && <section id="veo-contact-form" className="veo-contact"><p>{say('contact')}</p>
            {phase === 'done' ? <p role="status" className="veo-success">{say('done')}</p> : <form onSubmit={submit}>
              <label>{say('name')}<input name="name" autoComplete="name" maxLength={100}/></label>
              <p className="veo-notice">{say('either')}</p>
              <label>{say('email')}<input name="email" type="email" autoComplete="email" maxLength={254}/></label>
              <label>{say('phone')}<input name="whatsapp" type="tel" autoComplete="tel" placeholder="+52…" maxLength={30}/></label>
              <label>{say('question')}<textarea name="question" required maxLength={2000} rows={3} value={inquiry} onChange={event => setInquiry(event.target.value)}/></label>
              <div className="veo-honeypot" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
              <label className="veo-consent"><input type="checkbox" name="consent" required/>{say('purpose')}</label>
              {contactError && <p role="alert">{say('either')}</p>}
              {(phase === 'failed' || phase === 'rate') && <p role="alert">{say(phase)}</p>}
              <button type="submit" className="veo-chat" disabled={phase === 'sending'}>{say(phase === 'sending' ? 'sending' : 'submit')}</button>
            </form>}
          </section>}</> : <p className="veo-notice">{say('unavailable')}</p>}
      </div>
    </aside>}
    <button ref={launcher} type="button" className="veo-launcher" aria-expanded={open} aria-controls="veo-help-panel" onClick={() => open ? close() : setOpen(true)}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M20 11.5a8 8 0 0 1-8 8H4l1.3-4A8 8 0 1 1 20 11.5Z"/><path d="M8 11h8m-8 4h5"/></svg>
      <span>Veo Assistant<span className="veo-launcher-caption">{say('help')}</span></span>
    </button>
  </>;
}

export function mountVeoAssistant() {
  const supportedPage = ['/', '/faq', '/trial', '/plans', '/cases'].includes(window.location.pathname);
  const supportedSurface = document.body.classList.contains('welcome') || document.body.classList.contains('solutions-page');
  if (!supportedPage || !supportedSurface || document.getElementById('veo-assistant-root')) return;
  const root = document.createElement('div'); root.id = 'veo-assistant-root'; document.body.append(root);
  createRoot(root).render(<VeoAssistant/>);
}
