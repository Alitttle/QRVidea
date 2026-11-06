/*
 * QRveo cylinder-only adaptation of React Bits CircularCarousel (TypeScript).
 * Copyright (c) 2026 David Haz. MIT + Commons Clause; see reference/LICENSE.md.
 * Upstream geometry: rotateY(base) translateZ(radius), common camera and ring.
 * QRveo uses one fixed-axis angle for drift, direct drag and decaying inertia.
 */
import {useLayoutEffect, useRef} from 'react';
import {coast,dragAngle,releaseVelocity,resumeDistance,type Sample} from './motion';

export interface Partner {id:string; name:string; src:string; href:string; label:string}
interface Props {
  items:Partner[]; preset:'cylinder'; autoplay:'drift'; speed:number;
  draggable:boolean; pauseOnHover:boolean; momentum:number; snap:false;
  focusOnClick:false; parallax:0; stretch:0; captions:false;
  cardWidth:number; aspectRatio:1; gap:number; dragSensitivity:number;
  friction:number; maxVelocity:number; resumeDuration:number; label:string;
}
type Press = {id:number; x:number; y:number; angle:number; moved:boolean; samples:Sample[]};
type Connection = EventTarget & {saveData?:boolean};
const wrap = (degrees:number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

export default function CircularCarousel(props:Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const root=rootRef.current!, camera=cameraRef.current!, ring=ringRef.current!;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const connection=(navigator as Navigator & {connection?:Connection}).connection;
    // Same chord/arc radius calculation as upstream; curve=0 keeps logos flat.
    const step=360/props.items.length, radius=(props.cardWidth+props.gap)/(2*Math.sin(Math.PI/props.items.length));
    const cardW=props.cardWidth, perspective=1400;
    const cards=[...ring.querySelectorAll<HTMLLIElement>('[data-partner]')];
    let angle=0, fit=1, raf=0, last:number|null=null, hover=false, keyboardFocus=false;
    let visible=false, pageHidden=document.hidden, staticMode=false, press:Press|null=null;
    let suppressClick=false, disposed=false;
    let inertia:number|null=null, recovery:{elapsed:number; from:number}|null=null;
    const minimumVelocity=.15;
    function render() {
      ring.style.transform=`rotateY(${angle}deg)`;
      root.dataset.angle=String(angle);
    }
    function available() {return !disposed && visible && !pageHidden && !staticMode;}
    function canRun() {return available() && !press && !keyboardFocus && (inertia!==null || !(props.pauseOnHover && hover));}
    function state(mode:string) {if(root.dataset.motion!==mode) root.dataset.motion=mode;}
    function stop() {cancelAnimationFrame(raf); raf=0; last=null;}
    function frame(now:number) {
      raf=0;
      if(!canRun()) {last=null;return;}
      let dt=last===null?0:Math.max(0,(now-last)/1000);
      if(inertia!==null) {
        state('inertia');
        const timeToRest=Math.max(0,Math.log(Math.abs(inertia)/minimumVelocity)/props.friction);
        const elapsed=Math.min(dt,timeToRest), result=coast(inertia,elapsed,props.friction);
        angle+=result.distance;inertia=result.velocity;dt-=elapsed;
        if(elapsed>=timeToRest) {
          recovery={elapsed:0,from:inertia};inertia=null;
          if(props.pauseOnHover && hover) {recovery=null;render();sync();return;}
        } else dt=0;
      }
      if(inertia===null && recovery) {
        state('resuming');
        const elapsed=Math.min(dt,props.resumeDuration-recovery.elapsed);
        angle+=resumeDistance(recovery.from,-props.speed,recovery.elapsed,recovery.elapsed+elapsed,props.resumeDuration);
        recovery.elapsed+=elapsed;dt-=elapsed;
        if(recovery.elapsed>=props.resumeDuration) recovery=null;
      }
      if(inertia===null && !recovery) {state('auto');angle-=props.speed*dt;}
      last=now;render();raf=requestAnimationFrame(frame);
    }
    function sync() {
      if(!canRun()) {stop();if(inertia===null) recovery=null;state(press?'dragging':staticMode?'static':'paused');return;}
      if(!raf) {if(inertia===null && !recovery) recovery={elapsed:0,from:0};last=performance.now();raf=requestAnimationFrame(frame);}
    }
    function measure() {
      // Fit the complete circle rather than clipping outer cards on small screens.
      const halfSpan=Math.hypot(radius,cardW/2);
      const perspectiveBound=perspective/(perspective-halfSpan);
      fit=Math.min(1, Math.max(1,root.clientWidth-24)/(2*halfSpan*perspectiveBound));
      root.style.setProperty('--cc-fit',String(fit));
      root.style.setProperty('--cc-radius',`${radius}px`);
      root.style.setProperty('--cc-card',`${cardW}px`);
      root.style.setProperty('--cc-perspective',`${perspective}px`);
      camera.style.transform=`scale(${fit})`;
      cards.forEach((card,index)=>card.style.transform=`rotateY(${index*step}deg) translateZ(${radius}px)`);
    }
    function updateStatic() {
      staticMode=reduced.matches || !!connection?.saveData || (navigator.hardwareConcurrency>0 && navigator.hardwareConcurrency<=2);
      root.classList.toggle('is-static',staticMode);
      if(staticMode) {cancelPress();inertia=null;recovery=null;}
      sync();
    }
    function updateHover(event:PointerEvent) {
      if(event.pointerType==='touch') return;
      const rect=root.getBoundingClientRect();
      hover=event.clientX>=rect.left && event.clientX<=rect.right && event.clientY>=rect.top && event.clientY<=rect.bottom;
    }
    function enter(event:PointerEvent) {if(event.pointerType!=='touch') {hover=true;sync();}}
    function leave(event:PointerEvent) {if(event.pointerType!=='touch') {hover=false;sync();}}
    function down(event:PointerEvent) {
      if(!props.draggable || staticMode || event.button!==0 || !event.isPrimary) return;
      inertia=null;recovery=null;keyboardFocus=false;
      press={id:event.pointerId,x:event.clientX,y:event.clientY,angle,moved:false,samples:[{time:event.timeStamp,angle}]};
      suppressClick=false;sync();
    }
    function move(event:PointerEvent) {
      if(!press || press.id!==event.pointerId) return;
      const dx=event.clientX-press.x,dy=event.clientY-press.y;
      if(!press.moved) {
        if(event.pointerType!=='mouse' && Math.abs(dy)>8 && Math.abs(dy)>Math.abs(dx)*1.2) {press=null;sync();return;}
        if(Math.abs(dx)<5 || Math.abs(dx)<Math.abs(dy)*1.2) return;
        press.moved=true;suppressClick=true;
        root.setPointerCapture(event.pointerId);root.classList.add('is-dragging');
      }
      updateHover(event);
      angle=dragAngle(press.angle,dx,props.dragSensitivity);
      press.samples.push({time:event.timeStamp,angle});
      press.samples=press.samples.filter(sample=>sample.time>=event.timeStamp-100);
      render();
    }
    function finish(event:PointerEvent) {
      if(!press || press.id!==event.pointerId) return;
      const wasMoved=press.moved;
      if(wasMoved && event.type==='pointerup') {
        angle=dragAngle(press.angle,event.clientX-press.x,props.dragSensitivity);render();
        press.samples.push({time:event.timeStamp,angle});
        const travel=Math.abs(event.clientX-press.x);
        const velocity=travel<8?0:releaseVelocity(press.samples,event.timeStamp,props.momentum,props.maxVelocity)*Math.min(1,travel/36);
        if(Math.abs(velocity)>=2) inertia=velocity;
      }
      updateHover(event);press=null;root.classList.remove('is-dragging');
      if(root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId);
      // Released inertia outranks hover; ordinary hover pause resumes after friction.
      sync();
    }
    function lostCapture(event:PointerEvent) {
      // Touch starts with implicit capture on the logo; transferring it to the ring
      // bubbles a lost-capture event from that child, which must not cancel our drag.
      if(event.target===root && press?.id===event.pointerId) {press=null;root.classList.remove('is-dragging');sync();}
    }
    function click(event:MouseEvent) {
      if(suppressClick && event.detail!==0) {event.preventDefault();event.stopPropagation();suppressClick=false;}
    }
    function focus(event:FocusEvent) {
      const link=(event.target as HTMLElement).closest<HTMLAnchorElement>('a');
      keyboardFocus=!!link?.matches(':focus-visible');sync();
      if(!keyboardFocus || staticMode || !link) return;
      inertia=null;recovery=null;
      const index=cards.findIndex(card=>card.contains(link));
      if(index>=0) {angle+=wrap(-index*step-angle);render();}
    }
    function blur() {queueMicrotask(()=>{keyboardFocus=root.contains(document.activeElement) && !!document.activeElement?.matches(':focus-visible');sync();});}
    function key(event:KeyboardEvent) {
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      const current=cards.findIndex(card=>card.contains(document.activeElement));
      const next=event.key==='Home'?0:event.key==='End'?cards.length-1:(Math.max(0,current)+(event.key==='ArrowRight'?1:-1)+cards.length)%cards.length;
      event.preventDefault();keyboardFocus=true;inertia=null;recovery=null;stop();
      if(!staticMode) {angle+=wrap(-next*step-angle);render();}
      cards[next].querySelector('a')!.focus({preventScroll:true});
    }
    function visibility() {pageHidden=document.hidden;if(pageHidden) cancelPress();sync();}
    function cancelPress() {
      const id=press?.id;press=null;root.classList.remove('is-dragging');
      if(id!==undefined && root.hasPointerCapture(id)) root.releasePointerCapture(id);
    }
    function pagehide() {pageHidden=true;cancelPress();sync();}
    function pageshow() {pageHidden=document.hidden;sync();}
    const resize=new ResizeObserver(measure);resize.observe(root);
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});observer.observe(root);
    root.addEventListener('pointerenter',enter);root.addEventListener('pointerleave',leave);
    root.addEventListener('pointerdown',down);root.addEventListener('lostpointercapture',lostCapture);
    window.addEventListener('pointermove',move,{passive:true});
    window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
    root.addEventListener('click',click,true);root.addEventListener('focusin',focus);root.addEventListener('focusout',blur);root.addEventListener('keydown',key);
    document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);
    reduced.addEventListener('change',updateStatic);connection?.addEventListener('change',updateStatic);
    measure();render();updateStatic();
    return ()=>{
      disposed=true;stop();resize.disconnect();observer.disconnect();
      root.removeEventListener('pointerenter',enter);root.removeEventListener('pointerleave',leave);root.removeEventListener('pointerdown',down);root.removeEventListener('lostpointercapture',lostCapture);
      window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);
      root.removeEventListener('click',click,true);root.removeEventListener('focusin',focus);root.removeEventListener('focusout',blur);root.removeEventListener('keydown',key);
      document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);window.removeEventListener('pageshow',pageshow);
      reduced.removeEventListener('change',updateStatic);connection?.removeEventListener('change',updateStatic);
    };
  },[]);
  return <div ref={rootRef} className="circular-carousel" role="group" aria-label={props.label}
    data-preset={props.preset} data-autoplay={props.autoplay} data-speed={props.speed}
    data-momentum={props.momentum} data-sensitivity={props.dragSensitivity}>
    <div className="cc-stage"><div ref={cameraRef} className="cc-camera"><ul ref={ringRef} className="partner-stage cc-ring">
      {props.items.map(item=><li key={item.id} className="partner-logo-card" data-partner={item.id} data-name={item.name}>
        <a className="cc-face cc-front" href={item.href} target="_blank" rel="noopener noreferrer" aria-label={item.label} draggable={false}>
          <img className={`partner-logo partner-logo-${item.id}`} src={item.src} alt={item.name} draggable={false} decoding="async"/>
        </a>
        <div className="cc-face cc-back" aria-hidden="true"><img className={`partner-logo partner-logo-${item.id}`} src={item.src} alt="" draggable={false}/></div>
      </li>)}
    </ul></div></div>
  </div>;
}
