import {createRoot} from 'react-dom/client';
import CircularCarousel, {type Partner} from './CircularCarousel';
declare global {interface Window {I18n:{t:(key:string,values?:Record<string,string>)=>string;subscribe:(callback:()=>void)=>void}}}
const host=document.querySelector<HTMLElement>('[data-partner-carousel]');
if(host) {
  const items:Partner[]=[...host.querySelectorAll<HTMLElement>('[data-partner]')].map(card=>({
    id:card.dataset.partner!,name:card.dataset.name!,src:card.querySelector('img')!.getAttribute('src')!,href:card.querySelector('a')!.href,label:''
  }));
  const root=createRoot(host);
  function render() {
    root.render(<CircularCarousel items={items.map(item=>({...item,label:window.I18n.t('partnerWebsite',{name:item.name})}))}
      preset="cylinder" autoplay="drift" speed={6} draggable pauseOnHover momentum={.72} snap={false}
      focusOnClick={false} parallax={0} stretch={0} captions={false} cardWidth={190} aspectRatio={1}
      gap={20} dragSensitivity={.30} friction={7.2} maxVelocity={180} resumeDuration={.35}
      label={window.I18n.t('partnerCarousel')}/>);
  }
  window.I18n.subscribe(render);render();
}
