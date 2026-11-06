export type Sample = {time:number; angle:number};
export const dragAngle = (angle:number, pixels:number, sensitivity:number) => angle + pixels * sensitivity;
export function releaseVelocity(samples:Sample[], now:number, momentum:number, maximum:number) {
  const recent=samples.filter(sample=>sample.time>=now-100);
  if(recent.length<2) return 0;
  const first=recent[0], last=recent[recent.length-1], elapsed=(last.time-first.time)/1000;
  if(elapsed<.008) return 0;
  return Math.max(-maximum,Math.min(maximum,(last.angle-first.angle)/elapsed*momentum));
}
// Exact exponential integration makes distance independent of animation-frame rate.
export function coast(velocity:number, seconds:number, friction:number) {
  const decay=Math.exp(-friction*seconds);
  return {distance:velocity*(1-decay)/friction,velocity:velocity*decay};
}
// Integral of smoothstep: velocity blends continuously; angle never gets reassigned.
export function resumeDistance(from:number, to:number, start:number, end:number, duration:number) {
  const integral=(time:number)=>{const u=Math.min(1,time/duration);return duration*(u*u*u-.5*u*u*u*u);};
  return from*(end-start)+(to-from)*(integral(end)-integral(start));
}
