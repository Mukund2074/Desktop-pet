// Fur you can stroke: hairs bend with the hand, part around it and settle back. Works on a 660 x 800 picture of him.
const W=660,HH=800,GW=67,GH=81,MAXD=15,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const furState=()=>({F:new Float32Array(GW*GH*4),B:new Uint8Array(GW*GH*4),live:0,pet:0,lean:0,top:[0,-290],hearts:[],solid:[]});
/** returns draw(state) -> canvas with the ruffled picture of state.l, or null when WebGL is missing */
export function furShader(){
const glc=document.createElement('canvas');glc.width=W;glc.height=HH;const gl=glc.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true});if(!gl)return null;
const VS='attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS=`precision highp float;varying vec2 u;uniform sampler2D img,fld;uniform vec3 hard[3];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 px=u*vec2(660.,800.);vec2 d=(texture2D(fld,u).xy*255.-128.)/127.*15.;float m=length(d)/15.;
 vec4 c0=texture2D(img,u);float keep=1.;for(int i=0;i<3;i++)keep*=smoothstep(hard[i].z*.95,hard[i].z*1.6,distance(px,hard[i].xy));
 if(c0.a>.5&&(c0.g>c0.r+.06||c0.b>c0.r+.1))keep=0.;
 d*=keep;m*=keep;vec2 dir=m>.01?normalize(d):vec2(0.,1.);
 // strands: fine noise smeared along the direction the hair was combed
 float s=0.,s2=0.;for(int i=0;i<14;i++){float t=float(i)-6.5;s+=vn((px+dir*t*2.2)*.42);s2+=vn((px+dir*t*1.5)*.85+31.);}
 s=clamp((s/14.-.5)*2.6+.5,0.,1.);s2=clamp((s2/14.-.5)*2.8+.5,0.,1.);
 vec2 o=d*(.6+.6*s);vec4 c=texture2D(img,(px-o)/vec2(660.,800.));if(c.g>c.r+.06||c.b>c.r+.1)c=c0;
 float lum=dot(c.rgb,vec3(.33)),k=((s*.55+s2*.45)-.5)*m,sheen=dot(dir,vec2(-.5,-.75))*m;
 c.rgb+=c.a*(k*mix(.3,.2,lum)+sheen*mix(.09,-.05,lum));c.rgb=clamp(c.rgb,0.,c.a);gl_FragColor=c;}`;
const sh=(t,x)=>{const o=gl.createShader(t);gl.shaderSource(o,x);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const pl=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(pl);gl.vertexAttribPointer(pl,2,gl.FLOAT,false,0,0);
const tex=n=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,t);for(const [a,b] of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b)};tex(0);tex(1);
gl.uniform1i(gl.getUniformLocation(pr,'img'),0);gl.uniform1i(gl.getUniformLocation(pr,'fld'),1);const uh=gl.getUniformLocation(pr,'hard');
return i=>{gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i.l);
 gl.activeTexture(gl.TEXTURE1);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);for(let k=0;k<GW*GH;k++){i.B[k*4]=128+i.F[k*4]/MAXD*127;i.B[k*4+1]=128+i.F[k*4+1]/MAXD*127;i.B[k*4+3]=255}
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,GW,GH,0,gl.RGBA,gl.UNSIGNED_BYTE,i.B);gl.uniform3fv(uh,new Float32Array([...i.solid,0,0,0,0,0,0,0,0,0].slice(0,9)));gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);return glc};
}
export const stroke=(i,x0,y0,x1,y1)=>{const vx=x1-x0,vy=y1-y0,L=Math.hypot(vx,vy);if(!L)return;const R0=58;
 for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){const x=gx*10,y=gy*10,t=cl(((x-x0)*vx+(y-y0)*vy)/(L*L)),ex=x-x0-vx*t,ey=y-y0-vy*t,e=Math.hypot(ex,ey);if(e>R0)continue;const w=(1-e/R0)**1.5,k=(gy*GW+gx)*4,p=Math.min(1,L/14)*w;
  // hairs follow the hand and part to either side of it
  const tx=(vx/L)*MAXD*.85+ex/(e+6)*5,ty=(vy/L)*MAXD*.85+ey/(e+6)*5;i.F[k]+=(tx-i.F[k])*p*.6;i.F[k+1]+=(ty-i.F[k+1])*p*.6;i.F[k+2]=i.F[k+3]=0}i.live=1};
export const settle=(i,dt)=>{if(!i.live)return;let mx=0;const F=i.F;for(let k=0;k<F.length;k+=4)for(let a=0;a<2;a++){F[k+2+a]+=(-F[k+a]*22-F[k+2+a]*13)*dt;F[k+a]+=F[k+2+a]*dt;mx=Math.max(mx,Math.abs(F[k+a]))}if(mx<.06){i.F.fill(0);i.live=0}};
export const hearts=(h,i,dt)=>{if(i.pet>.6&&Math.random()<dt*1.6)i.hearts.push({x:i.top[0]+(Math.random()-.5)*110,y:i.top[1]+10,a:0});i.hearts=i.hearts.filter(q=>(q.a+=dt*.75)<1);for(const q of i.hearts){h.save();h.translate(q.x+Math.sin(q.a*6)*5,q.y-q.a*34);const z=.7+q.a*.5;h.scale(z,z);h.globalAlpha=Math.sin(q.a*Math.PI);h.fillStyle='#f27d8c';h.beginPath();h.moveTo(0,8);h.bezierCurveTo(-15,-3,-7,-13,0,-5);h.bezierCurveTo(7,-13,15,-3,0,8);h.fill();h.restore()}};
