// Draws the panda from pre-painted fur parts. Units are design units: feet at (0,0), up is negative y, he faces left.
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), sm=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const PI2=Math.PI*2, P={};
import { hat, scarf, blanket } from './wear.js';
let CUR=null;
export const BOX={w:330,h:400,x:165,y:362};                 // sprite canvas and where the feet are inside it
export const CLIMB_STEP=48, WALK_STEP=70, POLE_R=13, POLE_X=-66;
export const BAMBOO={w:300,seg:118};

export async function loadParts(){
  const files=import.meta.glob('./parts/*.webp',{eager:true,query:'?url',import:'default'});
  const {default:meta}=await import('./parts/parts.json');
  await Promise.all(Object.entries(meta).map(async([k,m])=>{const c=new Image();c.src=files[`./parts/${k}.webp`];await c.decode();P[k]={c,x0:m.x,y0:m.y,w:m.w,h:m.h}}));
}
const glow=(g,x,y,rx,ry,col,a,core=0)=>{g.save();g.translate(x,y);g.scale(rx,ry);const q=g.createRadialGradient(0,0,core,0,0,1);q.addColorStop(0,`rgba(${col},${a})`);q.addColorStop(.5,`rgba(${col},${a*.5})`);q.addColorStop(1,`rgba(${col},0)`);g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore()};
const put=(g,p,x,y,r=0,sx=1,sy=1)=>{g.save();g.translate(x,y);g.rotate(r);g.scale(sx,sy);g.drawImage(p.c,p.x0,p.y0,p.w,p.h);g.restore()};
const ao=(g,x,y,rx,ry,a)=>{g.save();g.globalCompositeOperation='source-atop';g.translate(x,y);g.scale(rx,ry);const q=g.createRadialGradient(0,0,.2,0,0,1);q.addColorStop(0,`rgba(58,42,46,${a})`);q.addColorStop(1,'rgba(58,42,46,0)');g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore()};

const pair=(h,p,x,y,r=0,sx=1,sy=1)=>{put(h,p,x,y,r,sx,sy);put(h,p,-x,y,-r,-sx,sy)};
const solid=(g,x,y,rad)=>{const m=g.getTransform();CUR.solid.push(m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f,rad*Math.hypot(m.a,m.b))};
function eye(g,x,y,open,lx,ly,wide,t){solid(g,x,y,19);if(open==='swirl')return swirl(g,x,y,x<0?1:-1);const joy=sm(.35,.6,CUR.pet),asleep=open===0;if(!asleep)open*=1-joy;g.save();g.translate(x,y);
 if(open<.2){g.lineCap='round';for(const [w,o] of[[6,.12],[4,.22],[2.2,.85]]){g.strokeStyle=`rgba(205,190,192,${o})`;g.lineWidth=w;g.beginPath();joy>.5&&!asleep?g.arc(0,8,12,Math.PI+.45,-.45):g.arc(0,-6,12,.45,Math.PI-.45);g.stroke()}g.restore();return}
 const r=wide?18.6:17.4;glow(g,0,0,r*1.35,r*1.35*open,'10,8,10',.95,.6);g.scale(1,open);g.save();g.beginPath();g.arc(0,0,r,0,7);g.clip();g.fillStyle='#140c0b';g.fillRect(-r,-r,2*r,2*r);
 const cx=lx*2.4,cy=ly*2.4;glow(g,cx,cy+3,r*1.02,r,'112,66,38',1,.3);glow(g,cx,cy+r*.68,r*.8,r*.42,'226,164,104',.75);glow(g,cx*1.2,cy*1.2-1,r*.8,r*.8,'6,4,5',1,.68);glow(g,0,-r,r*1.3,r*.8,'0,0,0',.7);
 glow(g,-5.5,-6.2,8,8.4,'255,255,255',.5);g.fillStyle='#fff';g.beginPath();g.ellipse(-5.5,-6.2,5.1,5.8,-.25,0,7);g.fill();g.beginPath();g.arc(5.8,5.6,2.5,0,7);g.fill();g.globalAlpha=.8;g.beginPath();g.arc(-6.5,6.6,1.4,0,7);g.fill();g.restore();
 g.strokeStyle='rgba(150,134,140,.4)';g.lineWidth=1.1;g.beginPath();g.arc(0,0,r+.3,.55,Math.PI-.55);g.stroke();g.restore()}
function head(g,x,y,r,f){r+=CUR.lean*CUR.pet*.09;f.mouth=Math.max(f.mouth||0,f.open===0?0:CUR.pet*.55);CUR.top=[x,y-95];g.save();g.translate(x,y);g.rotate(r);scarf(g,CUR.wear?.scarf,f.turn);const e=f.ear||0;const q3=f.turn;if(q3){put(g,P.ear,-60,-64,-.5-e,.82,1);put(g,P.ear,70,-56,.62+e,-1,1);put(g,P.headT,0,0)}else{put(g,P.ear,-72,-60,-.55-e);put(g,P.ear,72,-60,.55+e,-1,1);put(g,P.head,0,0)}if(!f.scruff)for(const [a,b,c] of[[-7,-78,-.35],[6,-79,.3],[0,-82,0]])put(g,P.crown,a,b,c,.8,.8);
 if(q3){glow(g,46,46,22,14,'244,138,142',.42+CUR.pet*.25);glow(g,-82,42,9,11,'244,138,142',.3+CUR.pet*.2);eye(g,12,15,f.open,f.lx||0,f.ly||0,f.wide);g.save();g.translate(-67,15);g.scale(.78,1);eye(g,0,0,f.open,f.lx||0,f.ly||0,f.wide);g.restore();g.translate(-33,0)}else for(const q of[-1,1]){glow(g,q*70,43,21,14,'244,138,142',.42+CUR.pet*.25);eye(g,q*41,15,f.open,f.lx||0,f.ly||0,f.wide);if(CUR.angry){g.strokeStyle='#3b2a2e';g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(q*66,-17);g.lineTo(q*22,-3);g.stroke()}}
 solid(g,0,30,15);g.save();g.translate(0,7);g.scale(.86,.86);glow(g,0,25,22,15,'120,98,96',.28);
 const nose=k=>{g.beginPath();g.moveTo(-13-k,20);g.bezierCurveTo(-13-k,11-k,13+k,11-k,13+k,20);g.bezierCurveTo(13+k,27,5,32+k,0,32+k);g.bezierCurveTo(-5,32+k,-13-k,27,-13-k,20);g.fill()};
 g.fillStyle='rgba(38,30,33,.16)';for(let k=3;k>0;k-=.6)nose(k);const q=g.createRadialGradient(-3,17,1,0,22,15);q.addColorStop(0,'#6d6166');q.addColorStop(.5,'#352d31');q.addColorStop(1,'#1f191c');g.fillStyle=q;nose(0);glow(g,-3.5,17,7,3.4,'255,255,255',.7);
 const m=f.mouth||0;if(f.wail){const k=f.wail;g.beginPath();g.moveTo(-12,50+k*3);g.bezierCurveTo(-13,30,13,30,12,50+k*3);g.bezierCurveTo(7,55+k*6,-7,55+k*6,-12,50+k*3);g.fillStyle='#6a2c36';g.fill();g.strokeStyle='rgba(78,60,64,.7)';g.lineWidth=1.6;g.stroke();g.save();g.clip();g.fillStyle='#f0949c';g.beginPath();g.ellipse(0,56+k*4,8,6,0,0,7);g.fill();g.restore();g.restore();hat(g,CUR.wear?.hat,q3);g.restore();return}if(m>.05){g.fillStyle='#6a2c36';g.beginPath();g.ellipse(0,40+m*4,7.5,2+6.5*m,0,0,7);g.fill();g.fillStyle='#f0949c';g.beginPath();g.ellipse(0,42+6*m,5,1+3*m,0,0,7);g.fill()}
 g.lineCap='round';for(const [w,o] of[[5,.09],[3.4,.16],[1.9,.8]]){g.strokeStyle=`rgba(78,60,64,${o})`;g.lineWidth=w;g.beginPath();g.moveTo(0,32);g.lineTo(0,37);g.moveTo(-15,35);g.quadraticCurveTo(-8,45,0,37);g.quadraticCurveTo(8,45,15,35);g.stroke()}g.restore();hat(g,CUR.wear?.hat,q3);g.restore()}
const ground=(g,w)=>{g.save();g.scale(1,.13);const q=g.createRadialGradient(0,0,5,0,0,w);q.addColorStop(0,'rgba(20,25,20,.42)');q.addColorStop(1,'rgba(20,25,20,0)');g.fillStyle=q;g.fillRect(-w,-w,2*w,2*w);g.restore()};
const blink=t=>{const p=t%4.1;return p<.16?Math.abs(p-.08)/.08:1};
const twitch=t=>Math.max(0,Math.sin(t*2.3)-.93)*3;

/** two-bone limb: root -> target, joint bends toward `side` (+1 / -1). `end` draws the foot at the ankle. */
function limb(h,a,la,b,lb,x,y,tx,ty,side,end){
  let dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy)||1;const m=(la+lb)*.995;if(d>m){dx*=m/d;dy*=m/d;d=m}d=Math.max(d,Math.abs(la-lb)+4);
  const base=Math.atan2(dy,dx),q=Math.acos(cl((la*la+d*d-lb*lb)/(2*la*d),-1,1)),a1=base+side*q,jx=x+Math.cos(a1)*la,jy=y+Math.sin(a1)*la,a2=Math.atan2(y+dy-jy,x+dx-jx);
  put(h,a,x,y,a1-Math.PI/2);if(end)end(x+dx,y+dy);put(h,b,jx,jy,a2-Math.PI/2);
}
const arm=(h,x,y,tx,ty,side=-1)=>limb(h,P.up,38,P.fore,38,x,y,tx,ty,side);
const leg=(h,x,y,tx,ty,foot=0,side=1)=>limb(h,P.thighT,30,P.shin,25,x,y,tx,ty,side,(fx,fy)=>put(h,P.footT,fx-3,fy+1,foot));

export function bamboo(g,x,y,r,l){g.save();g.translate(x,y);g.rotate(r);const q=g.createLinearGradient(0,-6,0,6);q.addColorStop(0,'#b5d977');q.addColorStop(.5,'#7fb049');q.addColorStop(1,'#4d7a2e');g.fillStyle=q;g.beginPath();g.roundRect(-l,-5.5,l+72,11,4);g.fill();g.fillStyle='#56822f';for(let i=-l+22;i<66;i+=36)g.fillRect(i,-6.2,2.6,12.4);for(const [a,s] of[[-.8,1],[.1,1.1],[.8,.9]]){g.save();g.translate(68,0);g.rotate(a);leaf(g,40*s,8*s,'#5f9a3a','#86bb55');g.restore()}g.restore()}
function leaf(g,l,w,a,b){const q=g.createLinearGradient(0,-w,0,w);q.addColorStop(0,b);q.addColorStop(1,a);g.fillStyle=q;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*.2,-w*1.25,l*.6,-w*.9,l,0);g.bezierCurveTo(l*.6,w*.8,l*.2,w,0,0);g.fill();g.strokeStyle='rgba(40,80,25,.25)';g.lineWidth=.8;g.beginPath();g.moveTo(2,0);g.lineTo(l*.9,0);g.stroke()}
/** the tall bamboo, `H` design units high, standing at (0,0) */
export function paintBamboo(g,H){
  const n=Math.max(2,Math.round((H-90)/BAMBOO.seg)),sg=(H-90)/n;let k=9;const rnd=()=>{k=(k*16807)%2147483647;return k/2147483647};
  const spray=(x,y,dir,size,m)=>{g.strokeStyle='#6f9c40';g.lineCap='round';g.lineWidth=3;const ex=x+dir*size*.62,ey=y-size*.34;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+dir*size*.3,y-size*.3,ex,ey);g.stroke();
    for(let i=0;i<m;i++){const t=.35+.65*i/(m-1),px=x+(ex-x)*t,py=y+(ey-y)*(1-(1-t)**2);g.save();g.translate(px,py);g.scale(dir,1);g.rotate(-.75+1.5*rnd()+(i%2?.25:-.15));leaf(g,size*(.5+.28*rnd()),size*.075,'#4f8a30',i%3?'#7fb84c':'#9acb62');g.restore()}};
  for(let i=1;i<n;i++){const y=-i*sg,d=i%2?-1:1;if(d<0||i>n-2)spray(d*POLE_R*.7,y,d,58+i*4,6)}
  for(let i=0;i<n;i++){const y=-i*sg,r=POLE_R*(1-.012*i),q=g.createLinearGradient(-r,0,r,0);for(const [o,c] of[[0,'#5d8a35'],[.18,'#8fbe58'],[.36,'#c6e394'],[.55,'#93c25a'],[.85,'#5f8f38'],[1,'#476f2b']])q.addColorStop(o,c);
    g.fillStyle=q;g.beginPath();g.moveTo(-r*1.07,y);g.quadraticCurveTo(-r*.93,y-sg*.5,-r*1.05,y-sg);g.lineTo(r*1.05,y-sg);g.quadraticCurveTo(r*.93,y-sg*.5,r*1.07,y);g.fill();
    const s=g.createLinearGradient(0,y-sg,0,y);s.addColorStop(0,'rgba(40,70,25,.42)');s.addColorStop(.09,'rgba(40,70,25,0)');s.addColorStop(.88,'rgba(235,245,205,0)');s.addColorStop(.97,'rgba(240,246,215,.6)');s.addColorStop(1,'rgba(240,246,215,.2)');g.fillStyle=s;g.fillRect(-r,y-sg,r*2,sg);
    g.fillStyle='#55802f';g.beginPath();g.ellipse(0,y-sg,r*1.17,3.6,0,0,7);g.fill();g.fillStyle='#b8d584';g.beginPath();g.ellipse(0,y-sg-1.9,r*1.12,2.1,0,0,7);g.fill()}
  const T=-n*sg;for(const [d,z,m] of[[-1,92,8],[1,92,8],[-1,64,5],[1,64,5]])spray(0,T+4,d,z,m);
}

// Every pose gets: t seconds, ph 0..1 cycle, look [x,y], and pole(h) which paints the bamboo behind his near side.
export const POSES={
 stand:(h,a)=>{const {t}=a,b=Math.sin(t*1.7),w=Math.sin(t*.9)*.02;pair(h,P.legStand,33,-56);ao(h,0,-34,70,26,.4);put(h,P.body,0,-90,0,1+b*.008,1+b*.014);ao(h,-40,-74,34,26,.2);ao(h,40,-74,34,26,.2);pair(h,P.armStand,50,-126+b,b*.02);head(h,0,-199+b*1.6,.05+w,{open:blink(t),lx:a.look[0],ly:a.look[1],ear:twitch(t),mouth:.3})},
 wave:(h,a)=>{const {t}=a,b=Math.sin(t*1.7),w=Math.sin(t*9);pair(h,P.legStand,33,-56);ao(h,0,-34,70,26,.4);put(h,P.body,0,-90,0,1+b*.008,1+b*.014);ao(h,-40,-74,34,26,.2);put(h,P.armStand,-50,-126+b,-b*.02,-1,1);head(h,-4,-199+b*1.6,-.06+w*.012,{open:1,lx:a.look[0]*.5,ly:0,ear:w*.05,mouth:1});arm(h,52,-128,103+w*9,-178-Math.abs(w)*3,-1)},
 dizzy:(h,a)=>{const {t}=a,x=Math.cos(t*5),y=Math.sin(t*5);pair(h,P.thigh,44,-38);ao(h,0,-30,110,30,.25);put(h,P.sit,x*1.5,-72,x*.02);pair(h,P.armStand,54,-112,-.16);put(h,P.sole,88,-28,.24);put(h,P.sole,-88,-28,-.24);head(h,x*9,-186+y*4,x*.13,{open:'swirl',ear:y*.1,mouth:.5})},
 cry:(h,a)=>{const {t}=a,b=Math.abs(Math.sin(t*6.5)),r=Math.sin(t*3.2)*.03;pair(h,P.thigh,44,-38);ao(h,0,-30,110,30,.25);put(h,P.sit,0,-72,0,1-b*.006,1+b*.02);pair(h,P.armStand,54,-113-b*3,-.2-b*.05);put(h,P.sole,88,-28,.24+b*.03);put(h,P.sole,-88,-28,-.24-b*.03);h.save();h.translate(0,-186-b*3);h.rotate(r);h.translate(0,186+b*3);const calm=CUR.pet>.35;head(h,0,-186-b*3,0,{open:0,ear:.22-b*.08,wail:calm?0:.6+b*.6});if(!calm)tears(h,[[-41,-169-b*3],[41,-169-b*3]],t);h.restore()},
 jet:(h,a)=>{const {t}=a,k=Math.sin(t*9)*.06,l=a.lag||0,j=a.power<.5?Math.sin(t*70)*1.2:0;h.save();h.translate(j,0);for(const q of[-1,1]){flame(h,q*70,-44,t+q,a.power);tank(h,q*70)}put(h,P.legHang,27,-88,-l+k+.05);put(h,P.legHang,-27,-88,-l-k-.05,-1,1);ao(h,0,-62,66,24,.4);put(h,P.body,0,-120,0,.96,1.1);head(h,0,-228,-l*.2,{open:1,wide:1,lx:0,ly:a.got?.2:-.7,ear:-.12+l*.2,mouth:1});if(a.got)bamboo(h,-8,-262,-.1,70);for(const q of[1,-1]){h.save();h.translate(q*58,-160);h.scale(1.3,1.3);arm(h,0,0,q*47,-58+k*20*q,q);h.restore()}h.restore()},
 walk:(h,a)=>{const duty=.6,S=WALK_STEP*duty,c=PI2*a.ph,sway=Math.cos(c-PI2*.3),bob=-2.6*Math.cos(2*(c-PI2*.3)),foot=o=>{const q=(a.ph+o)%1;if(q<duty)return[-S/2+S*q/duty,0,.34*sm(duty-.14,duty,q)*-1];const u=(q-duty)/(1-duty);return[S/2-S*sm(0,1,u),17*Math.sin(Math.PI*u),-.34*(1-sm(0,.45,u))+.26*Math.sin(Math.PI*Math.max(0,(u-.45)/.55))]};
  const n=foot(0),f=foot(.5),r=sway*.045,sw=Math.cos(c-PI2*.05)*15;h.save();h.translate(0,bob);
  arm(h,-34,-126,-44+sw,-72,-1);leg(h,-12,-62,-12+f[0],-20-f[1]-bob,f[2]);ao(h,-14,-34,46,34,.3);
  h.translate(0,-60);h.rotate(r);h.translate(0,60);put(h,P.tail,61,-62,.2+sway*.15);put(h,P.bodyT,0,-93);h.translate(0,-60);h.rotate(-r);h.translate(0,60);
  ao(h,14,-50,44,30,.22);leg(h,14,-62,14+n[0],-18-n[1]-bob,n[2]);ao(h,18,-92,34,34,.22);arm(h,30,-128,26-sw,-72,-1);
  head(h,-10,-200,-r*1.1+Math.sin(c*2+.6)*.018,{turn:1,open:blink(a.t),lx:-.45,ly:.1,ear:Math.sin(c*2)*.05,mouth:.3});h.restore()},
 climb:(h,a)=>{const reach=(o,duty,mid)=>{const q=(a.ph+o)%1,span=CLIMB_STEP*duty;if(q<duty)return[mid-span/2+CLIMB_STEP*q,0];const u=(q-duty)/(1-duty);return[mid+span/2-span*sm(0,1,u),Math.sin(Math.PI*u)]};
  const n=reach(0,.64,-138),f=reach(.5,.64,-150),ln=reach(.5,.62,-46),lf=reach(0,.62,-46),w=Math.sin(PI2*a.ph);
  arm(h,-30,-128,POLE_X-3,f[0],-1);leg(h,-16,-60,POLE_X+20,lf[0],.5);a.pole(h);
  put(h,P.tail,62,-58,.3+w*.1);put(h,P.bodyT,2,-93,.10+w*.03);ao(h,6,-48,46,30,.22);leg(h,12,-60,POLE_X+22+ln[1]*7,ln[0],.62);
  head(h,16,-204,.05+w*.03,{turn:1,open:blink(a.t),lx:a.look[0]*.6-.1,ly:-.45,ear:twitch(a.t),mouth:.25});ao(h,-8,-132,56,20,.2);arm(h,30,-126,POLE_X+2+n[1]*9,n[0],-1)},
 slide:(h,a)=>{const w=Math.sin(PI2*a.ph),c=Math.cos(PI2*a.ph);arm(h,-30,-128,POLE_X-3,-172+w,-1);leg(h,-16,-62,POLE_X+16,-66+3*c,.95);a.pole(h);
  put(h,P.tail,62,-62,-.4+w*.15);put(h,P.bodyT,2,-94,.16+w*.02);ao(h,6,-50,46,30,.22);leg(h,12,-62,POLE_X+14,-50+3*w,1.05);
  h.save();CUR.pet=Math.max(CUR.pet,.8);head(h,18,-206,.13+w*.035,{turn:1,open:1,ear:.3+c*.06,mouth:1});h.restore();ao(h,-8,-134,56,20,.2);arm(h,30,-128,POLE_X+2,-132-w,-1)},
 held:(h,a)=>{const {t}=a,l=(a.lag||0)+Math.sin(t*2.1)*.04,f=a.fall||0,k=Math.sin(t*(3+f*16))*(.05+f*.09),u=f*.75;put(h,P.legHang,27,-84,-l*1.3+k-.05-f*.25);put(h,P.legHang,-27,-84,-l*1.3+k+.05+f*.25,-1,1);ao(h,0,-58,66,24,.4);put(h,P.body,0,-116,-l*.12,.93,1.14);
  put(h,P.armHang,52,-160,-1.02-u-k-l*.35);put(h,P.armHang,-52,-160,1.02+u+k-l*.35,-1,1);head(h,0,-226,-l*.3,{open:f>.3?1:blink(t+1),wide:f>.3?1:0,lx:a.look[0]*.6,ly:a.look[1]*.6,ear:-.1+l*.2-f*.15,mouth:a.fast?1:.8})},
 bar:(h,a)=>{const {t}=a,l=a.lag||0;put(h,P.legHang,25,-84,-l*1.5+.04+Math.sin(t*3)*.05);put(h,P.legHang,-25,-84,-l*1.5-.04-Math.sin(t*3+1)*.05,-1,1);ao(h,0,-58,66,24,.4);put(h,P.body,0,-118,-l*.1,.92,1.16);head(h,0,-222,-l*.25,{open:blink(t),lx:0,ly:-.5,ear:l*.3,mouth:.9});
  h.save();h.translate(-6,-240);h.scale(1.3,1.2);bamboo(h,0,0,0,104);h.restore();for(const q of[1,-1]){h.save();h.translate(q*66,-160);h.scale(1.3,1.3);arm(h,0,0,q*43,-60,q);h.restore()}},
 hug:(h,a)=>{const {t}=a,l=a.lag||0,w=Math.sin(t*1.6);arm(h,-30,-128,-65,-150,-1);leg(h,-16,-60,-44,-46-l*8,.5);h.save();h.translate(-62,-140);h.rotate(Math.PI/2);h.scale(1.25,2.1);bamboo(h,0,0,0,138);h.restore();
  put(h,P.tail,62,-58,.3+l*.8);put(h,P.bodyT,2,-93,.1-l*.12);ao(h,6,-48,46,30,.22);leg(h,12,-60,-42,-40+l*10,.62);head(h,14,-204,.06-l*.2+w*.02,{turn:1,open:blink(t),lx:a.look[0]*.4+.1,ly:-.2,ear:l*.3,mouth:.8});ao(h,-8,-132,56,20,.2);arm(h,30,-126,-60,-134+w,-1)},
 paw:(h,a)=>{const {t}=a,l=a.lag||0,k=Math.sin(t*4)*.1;h.save();h.translate(82,-240);h.rotate(.24);h.translate(-82,252);put(h,P.legHang,27,-88,-l*1.6+k-.06);put(h,P.legHang,-27,-88,-l*1.6-k,-1,1);ao(h,0,-62,66,24,.4);put(h,P.body,0,-120,-l*.1,.95,1.1);put(h,P.armHang,-46,-164,.35-l*.9+k*.6,-1,1);head(h,-12,-228,-.12-l*.25,{open:blink(t),wide:1,lx:.5,ly:-.5,ear:-.1,mouth:.7});arm(h,50,-166,82,-246,1);h.restore()},
 eat:(h,a)=>{const {t}=a,c=Math.max(0,Math.sin(t*7))*(Math.sin(t*.8)>-.5?1:0),b=Math.sin(t*1.7);pair(h,P.thigh,44,-38);ao(h,0,-30,110,30,.25);put(h,P.sit,0,-72,0,1+b*.006,1+b*.01);pair(h,P.upArm,56,-110+b);ao(h,70,-34,42,36,.35);ao(h,-70,-34,42,36,.35);put(h,P.sole,88,-28,.24);put(h,P.sole,-88,-28,-.24);
  head(h,0,-186+b+c*1.2,-.05,{open:blink(t),ly:.35,lx:.2,mouth:.15+c*.5});ao(h,0,-96,64,18,.22);bamboo(h,16,-124+c,-.24,50);pair(h,P.foreArm,56,-110+b+c*.6)},
 sit:(h,a)=>{const {t}=a,b=Math.sin(t*1.5);pair(h,P.thigh,44,-38);ao(h,0,-30,110,30,.25);put(h,P.sit,0,-72,0,1+b*.006,1+b*.01);pair(h,P.armStand,54,-112+b,-.16);put(h,P.sole,88,-28,.24);put(h,P.sole,-88,-28,-.24);head(h,0,-186+b,Math.sin(t*.7)*.05,{open:a.dazed?.35:blink(t),lx:a.look[0],ly:a.look[1],ear:twitch(t),mouth:a.dazed?.8:.3})},
 yawn:(h,a)=>{const {t}=a,u=Math.sin(Math.PI*cl(a.since/2.6)),b=Math.sin(t*1.7);pair(h,P.legStand,33,-56);ao(h,0,-34,70,26,.4);put(h,P.body,0,-90,0,1+u*.02,1+u*.05);ao(h,-40,-74,34,26,.2);ao(h,40,-74,34,26,.2);put(h,P.armStand,-50,-126+b-u*6,u*.5,-1,1);head(h,0,-199+b-u*9,-u*.1,{open:u>.25?0:1-u*2,ear:-u*.2,wail:u>.12?u*1.1:0,mouth:.1});if(u>.2)arm(h,52,-128,52-u*34,-128-u*52,-1);else put(h,P.armStand,50,-126+b,0)},
 sleep:(h,a)=>{const {t}=a,b=Math.sin(t*1.2);put(h,P.lie,34,-56,0,1+b*.006,1+b*.024);ao(h,104,-34,58,44,.2);put(h,P.legLie,100,-36);ao(h,-30,-40,110,50,.3);put(h,P.armLie,46,-32);put(h,P.armLie,-116,-32,0,-1,1);if(a.blanket)blanket(h,t);head(h,-36,-82+b*1.4,.07,{open:0,ear:twitch(t*.6)})},
};
export const kit={put,pair,arm,leg,ao,head,bamboo,blink,P,use:s=>{CUR=s}};      // for trying out new poses (art/2d)
export const pose=(name,h,a,state)=>{CUR=state;state.solid.length=0;const keep=state.pet;POSES[name](h,a);state.pet=keep};
export function zzz(h,x,y,t){h.save();h.textAlign='center';for(let i=0;i<3;i++){const p=(t*.28+i/3)%1,z=15+p*21;h.save();h.translate(x+p*44+Math.sin(p*7+i)*6,y-p*92);h.rotate(.18*Math.sin(p*5+i));h.globalAlpha=Math.sin(p*Math.PI);h.font=`800 ${z}px ui-rounded,"SF Pro Rounded",system-ui`;h.lineJoin='round';h.lineWidth=5;h.strokeStyle='#fff';h.strokeText('z',0,0);h.fillStyle='#6f86c9';h.fillText('z',0,0);h.restore()}h.restore()}
export const shadow=ground;
/** a stalk held at (0,0), leaves hanging down: the bamboo cursor */
export function paintLure(g){g.save();g.rotate(1.05);g.translate(40,0);bamboo(g,0,0,0,50);g.restore()}
export const LURE={x:52,y:92};
/** dizzy eye */
export function swirl(g,x,y,d=1){const t=performance.now()/1000;g.save();g.translate(x,y);g.rotate(d*t*7);g.lineCap='round';g.strokeStyle='#f4eef0';g.lineWidth=3;g.beginPath();for(let i=0;i<=44;i++){const a=i/44*4.4*Math.PI,r=1+15*i/44;g.lineTo(Math.cos(a)*r,d*Math.sin(a)*r)}g.stroke();g.restore()}
/** tears from two closed eyes: streams over the cheeks and drops that fly off */
export function tears(g,eyes,t){for(const [i,[x,y]] of eyes.entries()){const d=i?1:-1,p=(t*1.5+i*.5)%1;g.save();g.translate(x,y+4);const q=g.createLinearGradient(0,0,0,48);q.addColorStop(0,'rgba(196,232,255,.95)');q.addColorStop(1,'rgba(120,196,246,.85)');g.fillStyle=q;const w=Math.sin(t*9+i)*1.2;g.beginPath();g.moveTo(d*2-3,0);g.bezierCurveTo(d*5-5,16,d*14-6+w,24,d*15-6,42);g.arc(d*15,43,6+w*.4,Math.PI,0,true);g.bezierCurveTo(d*14+6+w,24,d*5+5,16,d*2+4,0);g.fill();g.fillStyle='rgba(255,255,255,.75)';g.beginPath();g.ellipse(d*15-2,41,1.6,3,0,0,7);g.fill();
  for(const o of[0,.5]){const u=(p+o)%1,k=2.9+1.6*(1-u);g.save();g.globalAlpha=Math.min(1,(1-u)*2.4);g.translate(d*(16+62*u),14-52*u+98*u*u);g.rotate(-d*(.9-1.5*u));g.fillStyle='#8fd0fa';g.strokeStyle='rgba(66,146,206,.55)';g.lineWidth=.9;g.beginPath();g.moveTo(0,-k*2.1);g.bezierCurveTo(k*1.3,-k*.2,k*1.1,k*1.2,0,k*1.2);g.bezierCurveTo(-k*1.1,k*1.2,-k*1.3,-k*.2,0,-k*2.1);g.fill();g.stroke();g.restore()}g.restore()}}
/** jet flame hanging from (x,y); power 0..1 */
export function flame(g,x,y,t,power){const f=(.82+.18*Math.sin(t*47+x)+.1*Math.sin(t*83))*power;if(f<=.02)return;g.save();g.translate(x,y);glow(g,0,26*f,34*f,60*f,'255,150,40',.4);for(const [w,l,c0,c1] of[[11,78,'rgba(255,120,24,.95)','rgba(255,70,10,0)'],[7.5,54,'rgba(255,214,84,1)','rgba(255,150,20,.1)'],[4,30,'rgba(255,255,255,1)','rgba(170,220,255,.5)']]){const L=l*f,q=g.createLinearGradient(0,0,0,L);q.addColorStop(0,c0);q.addColorStop(1,c1);g.fillStyle=q;g.beginPath();g.moveTo(-w,0);g.bezierCurveTo(-w*1.25,L*.35,-w*.3,L*.7,Math.sin(t*31)*2,L);g.bezierCurveTo(w*.3,L*.7,w*1.25,L*.35,w,0);g.fill()}g.restore()}
function tank(g,x){g.save();g.translate(x,0);const m=(a,b,c)=>{const q=g.createLinearGradient(-20,0,20,0);q.addColorStop(0,a);q.addColorStop(.35,b);q.addColorStop(1,c);return q};g.fillStyle=m('#4a4f57','#8a919b','#2e3238');g.beginPath();g.moveTo(-9,-58);g.lineTo(-14,-42);g.lineTo(14,-42);g.lineTo(9,-58);g.fill();g.fillStyle=m('#aeb5bd','#ffffff','#8f979f');g.beginPath();g.roundRect(-18,-124,36,68,7);g.fill();g.fillStyle=m('#a3170f','#ff6a55','#8d120b');g.beginPath();g.moveTo(-18,-119);g.bezierCurveTo(-18,-140,-6,-150,0,-154);g.bezierCurveTo(6,-150,18,-140,18,-119);g.fill();g.fillRect(-18,-92,36,9);g.restore()}
export function stars(h,x,y,t){h.save();for(let i=0;i<4;i++){const a=t*4+i*Math.PI/2,sx=x+Math.cos(a)*62,sy=y+Math.sin(a)*15;h.save();h.translate(sx,sy);h.rotate(a);h.globalAlpha=.55+.45*Math.sin(a);h.fillStyle='#ffd257';h.strokeStyle='#e0a72c';h.lineWidth=1.2;h.beginPath();for(let k=0;k<10;k++){const r=k%2?4.4:10,b=k*Math.PI/5;h.lineTo(Math.cos(b)*r,Math.sin(b)*r)}h.closePath();h.fill();h.stroke();h.restore()}h.restore()}
