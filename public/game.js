// ===== Brick renderer: WebGL2, instanced, glossy rounded-edge plastic, shadows, SSAO, bloom, tilt-shift =====
'use strict';
TELEMETRY.mark('scripts to game.js');
// app.js (an ES module using fieldkit) fills these in: frame(dt) each frame, event(name, pos) on game events
const HOOKS={frame:null,event:null};
// playing together: app.js replaces these with the network's when a server answers (net.js); alone they do nothing
const NET={online:false,build:()=>false,buildMove:()=>false,buildDel:()=>false,snowball:()=>false,animal:()=>'🙂',world:()=>{},friends:()=>[],driverOf:()=>null,toy:()=>false,untoy:()=>false,fireworks:()=>false,weather:()=>{},time:()=>{},friendOf:()=>null,clock:()=>null,mission:()=>false,missionDo:()=>{},leader:()=>true};const emit=(n,p)=>{try{HOOKS.event&&HOOKS.event(n,p);}catch(e){console.error(e);}};
// ---------- math ----------
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], scl=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]), norm=a=>scl(a,1/len(a)), mix=(a,b,t)=>a+(b-a)*t, vmix=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const I3=[1,0,0,0,1,0,0,0,1];
function m3mul(a,b){const r=new Array(9);for(let c=0;c<3;c++)for(let w=0;w<3;w++)r[c*3+w]=a[w]*b[c*3]+a[3+w]*b[c*3+1]+a[6+w]*b[c*3+2];return r;}
function m3v(m,v){return[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]];}
function rY(a){const c=Math.cos(a),s=Math.sin(a);return[c,0,-s,0,1,0,s,0,c];}
function rX(a){const c=Math.cos(a),s=Math.sin(a);return[1,0,0,0,c,s,0,-s,c];}
function rZ(a){const c=Math.cos(a),s=Math.sin(a);return[c,s,0,-s,c,0,0,0,1];}
// mat4 column-major
function m4mul(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let w=0;w<4;w++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+w]*b[c*4+k];r[c*4+w]=s;}return r;}
function lookAt(e,t,up){const f=norm(sub(t,e)),s=norm(cross(f,up)),u=cross(s,f);return new Float32Array([s[0],u[0],-f[0],0,s[1],u[1],-f[1],0,s[2],u[2],-f[2],0,-dot(s,e),-dot(u,e),dot(f,e),1]);}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);}
function persp(fovy,asp,n,f){const t=1/Math.tan(fovy/2);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);}
function m4inv(m){const inv=new Float32Array(16);const a=m;
inv[0]=a[5]*a[10]*a[15]-a[5]*a[11]*a[14]-a[9]*a[6]*a[15]+a[9]*a[7]*a[14]+a[13]*a[6]*a[11]-a[13]*a[7]*a[10];
inv[4]=-a[4]*a[10]*a[15]+a[4]*a[11]*a[14]+a[8]*a[6]*a[15]-a[8]*a[7]*a[14]-a[12]*a[6]*a[11]+a[12]*a[7]*a[10];
inv[8]=a[4]*a[9]*a[15]-a[4]*a[11]*a[13]-a[8]*a[5]*a[15]+a[8]*a[7]*a[13]+a[12]*a[5]*a[11]-a[12]*a[7]*a[9];
inv[12]=-a[4]*a[9]*a[14]+a[4]*a[10]*a[13]+a[8]*a[5]*a[14]-a[8]*a[6]*a[13]-a[12]*a[5]*a[10]+a[12]*a[6]*a[9];
inv[1]=-a[1]*a[10]*a[15]+a[1]*a[11]*a[14]+a[9]*a[2]*a[15]-a[9]*a[3]*a[14]-a[13]*a[2]*a[11]+a[13]*a[3]*a[10];
inv[5]=a[0]*a[10]*a[15]-a[0]*a[11]*a[14]-a[8]*a[2]*a[15]+a[8]*a[3]*a[14]+a[12]*a[2]*a[11]-a[12]*a[3]*a[10];
inv[9]=-a[0]*a[9]*a[15]+a[0]*a[11]*a[13]+a[8]*a[1]*a[15]-a[8]*a[3]*a[13]-a[12]*a[1]*a[11]+a[12]*a[3]*a[9];
inv[13]=a[0]*a[9]*a[14]-a[0]*a[10]*a[13]-a[8]*a[1]*a[14]+a[8]*a[2]*a[13]+a[12]*a[1]*a[10]-a[12]*a[2]*a[9];
inv[2]=a[1]*a[6]*a[15]-a[1]*a[7]*a[14]-a[5]*a[2]*a[15]+a[5]*a[3]*a[14]+a[13]*a[2]*a[7]-a[13]*a[3]*a[6];
inv[6]=-a[0]*a[6]*a[15]+a[0]*a[7]*a[14]+a[4]*a[2]*a[15]-a[4]*a[3]*a[14]-a[12]*a[2]*a[7]+a[12]*a[3]*a[6];
inv[10]=a[0]*a[5]*a[15]-a[0]*a[7]*a[13]-a[4]*a[1]*a[15]+a[4]*a[3]*a[13]+a[12]*a[1]*a[7]-a[12]*a[3]*a[5];
inv[14]=-a[0]*a[5]*a[14]+a[0]*a[6]*a[13]+a[4]*a[1]*a[14]-a[4]*a[2]*a[13]-a[12]*a[1]*a[6]+a[12]*a[2]*a[5];
inv[3]=-a[1]*a[6]*a[11]+a[1]*a[7]*a[10]+a[5]*a[2]*a[11]-a[5]*a[3]*a[10]-a[9]*a[2]*a[7]+a[9]*a[3]*a[6];
inv[7]=a[0]*a[6]*a[11]-a[0]*a[7]*a[10]-a[4]*a[2]*a[11]+a[4]*a[3]*a[10]+a[8]*a[2]*a[7]-a[8]*a[3]*a[6];
inv[11]=-a[0]*a[5]*a[11]+a[0]*a[7]*a[9]+a[4]*a[1]*a[11]-a[4]*a[3]*a[9]-a[8]*a[1]*a[7]+a[8]*a[3]*a[5];
inv[15]=a[0]*a[5]*a[10]-a[0]*a[6]*a[9]-a[4]*a[1]*a[10]+a[4]*a[2]*a[9]+a[8]*a[1]*a[6]-a[8]*a[2]*a[5];
let det=a[0]*inv[0]+a[1]*inv[4]+a[2]*inv[8]+a[3]*inv[12];det=1/det;for(let i=0;i<16;i++)inv[i]*=det;return inv;}
function m4p(m,p){const x=m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],y=m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],z=m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14],w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[x/w,y/w,z/w];}
const hex=h=>{const n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
const lin=c=>c.map(x=>Math.pow(x,2.2));
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}

// ---------- scene store ----------
const mkStore=()=>({cast:{box:[],cyl:[],cone:[],sph:[],stud:[]},nocast:{box:[],cyl:[],cone:[],sph:[],stud:[]}});
// T: each store's trees, apart from the rest so far ones can be drawn as flat pictures (list: x,y,z,size,colour per tree)
const SC={...mkStore(),tags:[],T:{...mkStore(),list:[]}};let TGT=SC;
const MAT=(g=0.55,e=0,s=0)=>[g,e,s];
// the lamps that light the snow at night: where each light is and how far it reaches (game.js picks the nearest each frame)
const LAMPS=[];const lit=(p,r=7)=>LAMPS.push([p[0],p[1],p[2],r]);
function put(type,p,s,R,col,mat,cast=true){(cast?TGT.cast:TGT.nocast)[type].push(p[0],p[1],p[2],s[0],s[1],s[2],R[0],R[1],R[2],R[3],R[4],R[5],R[6],R[7],R[8],col[0],col[1],col[2],mat[0],mat[1],mat[2]);}
// a piece of a group straight into the store: where it is and how it turns worked out here, without the arrays that
// at() and m3mul() would make for every piece of every figure, every frame (garbage an old tablet stops to collect)
const MAT0=MAT();
function gput(type,g,l,s,lR,c,m,cast){const R=g.R,p=g.p,a=(cast?TGT.cast:TGT.nocast)[type],l0=l[0],l1=l[1],l2=l[2];
 a.push(p[0]+R[0]*l0+R[3]*l1+R[6]*l2,p[1]+R[1]*l0+R[4]*l1+R[7]*l2,p[2]+R[2]*l0+R[5]*l1+R[8]*l2,s[0],s[1],s[2]);
 if(lR===I3)a.push(R[0],R[1],R[2],R[3],R[4],R[5],R[6],R[7],R[8]);
 else for(let k=0;k<9;k+=3){const b0=lR[k],b1=lR[k+1],b2=lR[k+2];a.push(R[0]*b0+R[3]*b1+R[6]*b2,R[1]*b0+R[4]*b1+R[7]*b2,R[2]*b0+R[5]*b1+R[8]*b2);}
 a.push(c[0],c[1],c[2],m[0],m[1],m[2]);
 // (no mirrored pieces, so the back faces can be culled: a negative size becomes a turned axis, and a turn that is
 // still a mirror is mirrored back across the piece's own x, which every mesh is the same either side of)
 const o=a.length-21;
 for(let k=0;k<3;k++)if(a[o+3+k]<0){a[o+3+k]=-a[o+3+k];const q=o+6+k*3;a[q]=-a[q];a[q+1]=-a[q+1];a[q+2]=-a[q+2];}
 const d=a[o+6]*(a[o+10]*a[o+14]-a[o+11]*a[o+13])-a[o+7]*(a[o+9]*a[o+14]-a[o+11]*a[o+12])+a[o+8]*(a[o+9]*a[o+13]-a[o+10]*a[o+12]);
 if(d<0){a[o+6]=-a[o+6];a[o+7]=-a[o+7];a[o+8]=-a[o+8];}}
class Grp{constructor(p=[0,0,0],R=I3){this.p=p;this.R=R;}
 at(l){return add(this.p,m3v(this.R,l));}
 sub(l,lR=I3){return new Grp(this.at(l),m3mul(this.R,lR));}
 box(l,s,c,m=MAT0,lR=I3,cast=true){gput('box',this,l,s,lR,c,m,cast);}
 cyl(l,s,c,m=MAT0,lR=I3,cast=true){gput('cyl',this,l,s,lR,c,m,cast);}
 cone(l,s,c,m=MAT0,lR=I3,cast=true){gput('cone',this,l,s,lR,c,m,cast);}
 sph(l,s,c,m=MAT0,lR=I3,cast=true){gput('sph',this,l,s,lR,c,m,cast);}
 stud(l,s,c,m=MAT0,lR=I3,cast=true){gput('stud',this,l,s,lR,c,m,cast);}
 beam(a,b,t,c,m=MAT(),type='box',cast=true){wbeam(this.at(a),this.at(b),t,c,m,type,cast);}
}
const W=new Grp();
function beamR(A,B){const d=sub(B,A),L=len(d),n=scl(d,1/L);return{R:m3mul(rY(Math.atan2(n[0],n[2])),rX(Math.asin(clamp(-n[1],-1,1)))),L,mid:scl(add(A,B),0.5)};}
function wbeam(A,B,t,c,m=MAT(),type='box',cast=true){const b=beamR(A,B);if(type==='box')put('box',b.mid,[t,t,b.L],b.R,c,m,cast);else put('cyl',b.mid,[t,b.L,t],m3mul(b.R,rX(Math.PI/2)),c,m,cast);}

// ---------- meshes ----------
// every triangle turned to face the way its corners' normals do (counter-clockwise from outside), so the back faces
// can be left out (CULL_FACE: the GPU never sets up the far side of a brick)
function orient(m){const{P,N,I}=m;for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;
 const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
 const d=(uy*vz-uz*vy)*(N[a]+N[b]+N[c])+(uz*vx-ux*vz)*(N[a+1]+N[b+1]+N[c+1])+(ux*vy-uy*vx)*(N[a+2]+N[b+2]+N[c+2]);
 if(d<0){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t;}}return m;}
function meshBox(){const P=[],N=[],I=[];const F=[[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,1,0],[0,0,1]],[[0,1,0],[1,0,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[1,0,0],[0,1,0]]];
 for(const[n,u,v]of F){const b=P.length/3;for(const[a,c]of[[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(n[0]*.5+u[0]*a*.5+v[0]*c*.5,n[1]*.5+u[1]*a*.5+v[1]*c*.5,n[2]*.5+u[2]*a*.5+v[2]*c*.5);N.push(...n);}I.push(b,b+1,b+2,b,b+2,b+3);}return orient({P,N,I});}
function meshCyl(S=14,cone=false){const P=[],N=[],I=[];
 for(let i=0;i<=S;i++){const a=i/S*Math.PI*2,c=Math.cos(a),s=Math.sin(a);const nn=cone?norm([c,0.5,s]):[c,0,s];
  P.push(c*.5,-.5,s*.5);N.push(...nn);P.push(cone?0:c*.5,.5,cone?0:s*.5);N.push(...nn);}
 for(let i=0;i<S;i++){const a=i*2;I.push(a,a+1,a+3,a,a+3,a+2);}
 const caps=cone?[-1]:[1,-1];
 for(const y of caps){const b=P.length/3;P.push(0,y*.5,0);N.push(0,y,0);for(let i=0;i<=S;i++){const a=i/S*Math.PI*2;P.push(Math.cos(a)*.5,y*.5,Math.sin(a)*.5);N.push(0,y,0);}for(let i=0;i<S;i++)I.push(b,b+1+i,b+2+i);}
 return orient({P,N,I});}
function meshSph(A=16,B=10){const P=[],N=[],I=[];for(let j=0;j<=B;j++){const t=j/B*Math.PI;for(let i=0;i<=A;i++){const p=i/A*Math.PI*2;const n=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)];P.push(...scl(n,.5));N.push(...n);}}
 for(let j=0;j<B;j++)for(let i=0;i<A;i++){const a=j*(A+1)+i,b=a+A+1;I.push(a,b,a+1,a+1,b,b+1);}return orient({P,N,I});}

// ---------- shaders ----------
// DIRECT: straight to the screen (the cheapest levels: no bloom, blur or ambient occlusion to do after), so the
// exposure, tone curve, saturation, contrast and vignette of the final pass are done here, and there is no float
// target or final pass at all: an old iPad's tile GPU pays most for those. Half precision there too, but positions.
const GRADE=`
#if DIRECT
uniform float uExp,uSat,uCon,uVig,uFade;uniform vec3 uTint;uniform highp vec2 uGRes;
vec3 grade(vec3 c){c*=uExp*uTint;c=clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),0.,1.);float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,uSat);c=clamp((c-0.5)*uCon+0.5,0.,1.);
 vec2 uv=gl_FragCoord.xy/uGRes;vec2 vd=(uv-.5)*vec2(uGRes.x/uGRes.y,1.)*0.9;c*=1.-uVig*dot(vd,vd);return pow(c,vec3(1./2.2))*uFade;}
#endif
`;
const PREC=`#ifndef DIRECT
#define DIRECT 0
#endif
#if DIRECT
precision mediump float;
#else
precision highp float;
#endif
`;
const SKYFN=`
uniform vec3 uSkyTop,uSkyHor,uGround,uSun,uSunCol;
vec3 sky(vec3 d){float t=clamp(d.y,0.,1.);vec3 c=mix(uSkyHor,uSkyTop,pow(t,0.45));if(d.y<0.)c=mix(uSkyHor,uGround,clamp(-d.y*4.,0.,1.));return c;}
float hash3(vec3 p){p=fract(p*0.3183099+vec3(.1,.17,.13));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float hash2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
`;
const VS_SCENE=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;
layout(location=2) in vec3 iPos;layout(location=3) in vec3 iSize;layout(location=4) in vec3 iR0;layout(location=5) in vec3 iR1;layout(location=6) in vec3 iR2;layout(location=7) in vec3 iCol;layout(location=8) in vec3 iMat;
uniform mat4 uVP,uView;
out vec3 vW,vN,vL,vH,vC,vM,vR0,vR1,vR2,vV;
void main(){mat3 R=mat3(iR0,iR1,iR2);vec3 lp=aPos*iSize;vec3 w=iPos+R*lp;
vW=w;vN=normalize(R*(aNor/iSize));vL=lp;vH=iSize*.5;vC=iCol;vM=iMat;vR0=iR0;vR1=iR1;vR2=iR2;vV=(uView*vec4(w,1)).xyz;
gl_Position=uVP*vec4(w,1);}`;
// LITE: the cheapest level (straight to the screen, no shadows, no lamps): the light worked out at each corner and
// only the colour handed on. An old iPad's tile GPU writes every corner's outputs to memory and reads them back,
// so ten highp vec3 a corner (FS_SCENE's) cost it more than all its pixels; this is one mediump vec3. (No rounded
// box edges, glitter or sharp highlights: at that size they don't show.)
const VS_LITE=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;
layout(location=2) in vec3 iPos;layout(location=3) in vec3 iSize;layout(location=4) in vec3 iR0;layout(location=5) in vec3 iR1;layout(location=6) in vec3 iR2;layout(location=7) in vec3 iCol;layout(location=8) in vec3 iMat;
uniform mat4 uVP;uniform vec3 uCamPos,uCamDir;uniform int uOrtho;uniform float uAmb,uFog,uGlow,uFogStart,uGlowBase;uniform vec3 uFogCol;
${SKYFN}
out mediump vec3 vCol;
void main(){mat3 R=mat3(iR0,iR1,iR2);vec3 w=iPos+R*(aPos*iSize);gl_Position=uVP*vec4(w,1);
 vec3 N=normalize(R*(aNor/iSize));
 vec3 alb=pow(iCol,vec3(2.2));float gloss=iMat.x,emit=iMat.y;int sp=int(iMat.z+0.5);
 vec3 V=uOrtho==1?-uCamDir:normalize(uCamPos-w);
 if(sp==1||sp==2)alb*=0.965+0.035*hash3(floor(iPos*5.));
 float ndl=max(dot(N,uSun),0.);vec3 hemi=mix(uGround,uSkyTop,N.y*.5+.5);float wrap=max((dot(N,uSun)+0.25)/1.25,0.);
 vec3 col=alb*hemi*uAmb+alb*uSunCol*mix(ndl,wrap,0.25);
 vec3 H=normalize(uSun+V);float pw=min(mix(8.,520.,gloss*gloss),48.);float F=0.04+0.96*pow(1.-max(dot(N,V),0.),5.);
 col+=uSunCol*pow(max(dot(N,H),0.),pw)*(pw+8.)/40.*ndl*gloss*0.55;
 vec3 Rf=reflect(-V,N);col+=sky(Rf)*F*gloss*0.85;
 if(sp==3)col=mix(col,sky(Rf)*1.05,0.55);
 col+=alb*emit*(3.0*uGlow+0.6*uGlowBase);
 if(uFog>0.){float d=uOrtho==1?max(dot(w-uCamPos,uCamDir)-uFogStart,0.):max(length(w-uCamPos)-uFogStart,0.);col=mix(col,uFogCol,1.-exp(-d*uFog));}
 vCol=col;}`;
const FS_LITE=`#version 300 es
precision mediump float;
in vec3 vCol;
${GRADE}
layout(location=0) out vec4 oCol;
void main(){oCol=vec4(grade(vCol),1.);}`;
const FS_DEPTH=`#version 300 es
precision highp float;out vec4 o;void main(){o=vec4(1);}`;
// PCF: the shadow filter's radius in texels (-1: no shadows, 0: one hardware-filtered tap); GBUF 1: colour only
const FS_SCENE=`#version 300 es
#ifndef PCF
#define PCF 2
#endif
#ifndef GBUF
#define GBUF 3
#endif
#ifndef LAMPS
#define LAMPS 0
#endif
${PREC}precision highp sampler2DShadow;
in highp vec3 vW;in vec3 vN,vL,vH,vC,vM,vR0,vR1,vR2;in highp vec3 vV;
uniform highp vec3 uCamPos;uniform vec3 uCamDir;uniform int uOrtho,uBox;uniform highp mat4 uLightVP;uniform sampler2DShadow uShadow;uniform float uTexel,uAmb,uFog,uGlow,uFogStart,uGlowBase;uniform vec3 uFogCol;uniform highp mat4 uView;
${GRADE}
layout(location=0) out vec4 oCol;
#if GBUF==3
layout(location=1) out vec4 oPos;layout(location=2) out vec4 oNor;
#endif
#if LAMPS>0
uniform vec4 uLamp[LAMPS];uniform float uLampK;
#endif
${SKYFN}
float shadowF(vec3 w,vec3 n){
#if PCF<0
 return 1.;
#else
 vec4 lp=uLightVP*vec4(w+n*0.04,1.);vec3 p=lp.xyz/lp.w*.5+.5;
 if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;float s=0.;
 for(int i=-PCF;i<=PCF;i++)for(int j=-PCF;j<=PCF;j++)s+=texture(uShadow,vec3(p.xy+vec2(i,j)*uTexel*0.9,p.z-0.0008));return s/float((2*PCF+1)*(2*PCF+1));
#endif
}
void main(){
 vec3 N=normalize(vN);mat3 R=mat3(vR0,vR1,vR2);
 if(uBox==1){float r=min(0.055,min(min(vH.x,vH.y),vH.z)*0.45);vec3 q=abs(vL)-(vH-r);vec3 nl=sign(vL)*max(q,0.);if(dot(nl,nl)>1e-10)N=normalize(R*normalize(nl));}
 vec3 alb=pow(vC,vec3(2.2));float gloss=vM.x,emit=vM.y;int sp=int(vM.z+0.5);
 vec3 V=uOrtho==1?-uCamDir:normalize(uCamPos-vW);
 if(sp==1||sp==2){alb*=0.965+0.035*hash3(floor(vW*5.));}
 if(sp==2&&N.y>0.9){float k=(vW.x-vW.z)*10.;N=normalize(N+vec3(0.06*cos(k),0.,-0.06*cos(k)));}
 float ndl=max(dot(N,uSun),0.);float sh=ndl>0.?shadowF(vW,normalize(vN)):0.;
 vec3 hemi=mix(uGround,uSkyTop,N.y*.5+.5);
 // wrap lighting for softness on plastic
 float wrap=max((dot(N,uSun)+0.25)/1.25,0.);
 vec3 col=alb*hemi*uAmb+alb*uSunCol*mix(ndl,wrap,0.25)*sh;
 vec3 H=normalize(uSun+V);float pw=mix(8.,520.,gloss*gloss);
 float F=0.04+0.96*pow(1.-max(dot(N,V),0.),5.);
 float spec=pow(max(dot(N,H),0.),pw)*(pw+8.)/40.;
 col+=uSunCol*spec*sh*ndl*gloss*0.55;
 vec3 Rf=reflect(-V,N);col+=sky(Rf)*F*gloss*0.85;
 if(sp==1||sp==2){float g=hash3(floor(vW*34.)+0.37);if(g>0.988)col+=uSunCol*sh*pow(max(dot(N,H),0.),6.)*2.2;}
 if(sp==3){col=mix(col,sky(Rf)*1.05+uSunCol*pow(max(dot(N,H),0.),900.)*6.*sh,0.55);}
 col+=alb*emit*(3.0*uGlow+0.6*uGlowBase);
#if LAMPS>0
 // warm pools of light round the lamps at night (xyz: the light, w: how far it reaches)
 for(int i=0;i<LAMPS;i++){vec4 Lp=uLamp[i];vec3 dl=Lp.xyz-vW;float d2=dot(dl,dl),r2=Lp.w*Lp.w;if(d2<r2){float a=1.-d2/r2;a*=a;col+=alb*vec3(1.,.6,.28)*uLampK*a*(.25+.75*max(dot(N,dl*inversesqrt(d2+1e-4)),0.));}}
#endif
 if(uFog>0.){float d=uOrtho==1?max(dot(vW-uCamPos,uCamDir)-uFogStart,0.):max(length(vW-uCamPos)-uFogStart,0.);float f=1.-exp(-d*uFog);col=mix(col,uFogCol,f);}
#if DIRECT
 oCol=vec4(grade(col),1.);
#else
 oCol=vec4(col,1.);
#endif
#if GBUF==3
 oPos=vec4(vV,1.);oNor=vec4(normalize(mat3(uView)*N),1.);
#endif
}`;
const VS_FS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID==1)?3.:-1.,(gl_VertexID==2)?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
// the sky's triangle at the far plane: drawn after everything with the depth test, it is shaded only where it shows
const VS_SKY=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID==1)?3.:-1.,(gl_VertexID==2)?3.:-1.);gl_Position=vec4(p,1.,1.);}`;
const FS_SKY=`#version 300 es
#ifndef GBUF
#define GBUF 3
#endif
${PREC}uniform highp mat4 uInvVP;uniform highp vec2 uRes;uniform int uOrtho;uniform vec3 uBgTop,uBgBot;uniform float uStars;
layout(location=0) out vec4 oCol;
#if GBUF==3
layout(location=1) out vec4 oPos;layout(location=2) out vec4 oNor;
#endif
${SKYFN}${GRADE}
void main(){highp vec2 uv=gl_FragCoord.xy/uRes;vec3 c;
 if(uOrtho==1){c=mix(uBgBot,uBgTop,smoothstep(0.,1.,uv.y));float r=length((uv-vec2(.5,.55))*vec2(uRes.x/uRes.y,1.));c*=1.-0.18*r*r;}
 else{highp vec4 a=uInvVP*vec4(uv*2.-1.,-1.,1.),b=uInvVP*vec4(uv*2.-1.,1.,1.);highp vec3 d=normalize(b.xyz/b.w-a.xyz/a.w);c=sky(d);float sd=max(dot(d,uSun),0.);c+=uSunCol*(pow(sd,1400.)*30.+pow(sd,10.)*0.22);
  if(uStars>0.&&d.y>0.){vec3 q=floor(d*360.);float h=hash3(q);c+=step(.9975,h)*uStars*(1.+2.*fract(h*91.7))*smoothstep(0.,.3,d.y);}}
 #if DIRECT
 oCol=vec4(grade(c),1.);
 #else
 oCol=vec4(c,1.);
 #endif
#if GBUF==3
 oPos=vec4(0.);oNor=vec4(0.);
#endif
}`;
const FS_SSAO=`#version 300 es
precision highp float;uniform sampler2D uPos,uNor;uniform mat4 uProj;uniform vec2 uRes;uniform float uRad;uniform vec3 uK[16];out vec4 o;
float hash2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec4 P=texture(uPos,uv);if(P.w==0.){o=vec4(1);return;}
 vec3 n=normalize(texture(uNor,uv).xyz);float a=hash2(gl_FragCoord.xy)*6.2831;vec3 rv=vec3(cos(a),sin(a),0.3);
 vec3 t=normalize(rv-n*dot(rv,n));vec3 b=cross(n,t);float occ=0.;
 for(int i=0;i<16;i++){vec3 k=uK[i];vec3 s=P.xyz+(t*k.x+b*k.y+n*k.z)*uRad;vec4 c=uProj*vec4(s,1.);vec2 su=c.xy/c.w*.5+.5;
  if(su.x<0.||su.y<0.||su.x>1.||su.y>1.)continue;vec4 Q=texture(uPos,su);if(Q.w==0.)continue;
  float rc=smoothstep(0.,1.,uRad/max(abs(P.z-Q.z),1e-4));occ+=(Q.z>=s.z+0.015?1.:0.)*rc;}
 o=vec4(vec3(clamp(1.-occ/16.,0.,1.)),1.);}`;
const FS_COMP=`#version 300 es
precision highp float;uniform sampler2D uCol,uAO;uniform vec2 uRes;uniform float uAOStr;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 c=texture(uCol,uv).rgb;vec2 px=1./uRes;float ao=0.;
 for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++)ao+=texture(uAO,uv+vec2(i,j)*px*1.5).r;ao/=25.;
 ao=pow(ao,1.4);o=vec4(c*mix(1.,ao,uAOStr),1.);}`;
const FS_BRIGHT=`#version 300 es
precision highp float;uniform sampler2D uSrc;uniform vec2 uRes,uSrcRes;uniform float uThr;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=1./uSrcRes;vec3 c=vec3(0);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)c+=texture(uSrc,uv+vec2(i,j)*p*1.5).rgb;c/=9.;
 float l=max(max(c.r,c.g),c.b);float k=max(l-uThr,0.);k=k*k/(k+0.5);o=vec4(c*(k/max(l,1e-4)),1.);}`;
const FS_BLUR=`#version 300 es
precision highp float;uniform sampler2D uSrc;uniform vec2 uRes,uDir;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/uRes;float w[5]=float[5](0.227,0.1945,0.1216,0.054,0.0162);vec3 c=texture(uSrc,uv).rgb*w[0];
 for(int i=1;i<5;i++){c+=texture(uSrc,uv+uDir*float(i)).rgb*w[i];c+=texture(uSrc,uv-uDir*float(i)).rgb*w[i];}o=vec4(c,1.);}`;
const FS_FINAL=`#version 300 es
precision highp float;uniform sampler2D uComp,uB1,uB2,uPosT;uniform vec2 uRes,uInRes;uniform int uDof;
uniform float uFY,uFW,uMaxR,uFZ,uFR,uBloom,uExp,uSat,uCon,uVig,uGrain,uSpeed,uFTilt;uniform vec3 uTint;out vec4 o;
float hash2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 T(vec2 uv){return texture(uComp,uv).rgb+texture(uB1,uv).rgb*uBloom+texture(uB2,uv).rgb*uBloom*1.4;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.);}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 px=1./uRes;float coc;
 if(uDof==0){vec2 d=uv-vec2(0.5,uFY);float dd=abs(d.y+d.x*uFTilt*uRes.x/uRes.y);coc=uMaxR*smoothstep(uFW,uFW+0.33,dd);}
 else{vec4 P=texture(uPosT,uv);float z=P.w==0.?1e4:-P.z;coc=uMaxR*clamp(abs(z-uFZ)/uFR,0.,1.);}
 vec3 c=vec3(0.);float ws=0.;float cw=4.*(1.-smoothstep(0.6,3.,coc));
 c+=(T(uv+vec2(-.25,-.25)*px)+T(uv+vec2(.25,-.25)*px)+T(uv+vec2(-.25,.25)*px)+T(uv+vec2(.25,.25)*px))*(cw*0.25);ws+=cw;
 if(coc>0.6){for(int i=0;i<48;i++){float r=sqrt((float(i)+0.5)/48.);float th=float(i)*2.39996;vec2 of=vec2(cos(th),sin(th))*r*coc*px;c+=T(uv+of);ws+=1.;}}
 c/=ws;
 if(uSpeed>0.){vec2 dir=uv-vec2(0.5,0.45);float s=dot(dir,dir)*uSpeed;vec3 acc=c;for(int i=1;i<10;i++){acc+=T(uv-dir*s*float(i)*0.06);}c=mix(c,acc/10.,smoothstep(0.02,0.2,length(dir)));}
 c*=uExp*uTint;c=aces(c);
 float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,uSat);c=clamp((c-0.5)*uCon+0.5,0.,1.);
 vec2 vd=(uv-.5)*vec2(uRes.x/uRes.y,1.)*0.9;c*=1.-uVig*dot(vd,vd);
 c=pow(c,vec3(1./2.2));c+=(hash2(gl_FragCoord.xy+17.)-0.5)*uGrain;o=vec4(c,1.);}`;

// ---------- renderer ----------
function render(canvas,cfg){
 const OW=cfg.w,OH=cfg.h,ss=cfg.ss||2,IW=OW*ss,IH=OH*ss;
 canvas.width=OW;canvas.height=OH;
 const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false});
 gl.getExtension('EXT_color_buffer_float');gl.getExtension('OES_texture_float_linear');
 function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)+'\n'+src.split('\n').map((l,i)=>(i+1)+': '+l).join('\n'));return s;}
 function prog(vs,fs){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const inf=gl.getActiveUniform(p,i);u[inf.name.replace('[0]','')]=gl.getUniformLocation(p,inf.name);}return{p,u};}
 const pScene=prog(VS_SCENE,FS_SCENE),pDepth=prog(VS_SCENE,FS_DEPTH),pSky=prog(VS_FS,FS_SKY),pAO=prog(VS_FS,FS_SSAO),pComp=prog(VS_FS,FS_COMP),pBright=prog(VS_FS,FS_BRIGHT),pBlur=prog(VS_FS,FS_BLUR),pFinal=prog(VS_FS,FS_FINAL);
 // meshes + instance VAOs
 const meshes={box:meshBox(),cyl:meshCyl(14),cone:meshCyl(14,true),sph:meshSph(),stud:meshCyl(10)};
 const draws=[];
 for(const group of['cast','nocast'])for(const t of['box','cyl','cone','sph','stud']){const data=SC[group][t];if(!data.length)continue;const m=meshes[t];
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const bp=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bp);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.P),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  const bn=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.N),gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
  const bi=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bi);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  for(let k=0;k<7;k++){gl.enableVertexAttribArray(2+k);gl.vertexAttribPointer(2+k,3,gl.FLOAT,false,21*4,k*12);gl.vertexAttribDivisor(2+k,1);}
  const be=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,be);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(m.I),gl.STATIC_DRAW);
  draws.push({vao,count:m.I.length,inst:data.length/21,box:t==='box'?1:0,cast:group==='cast'});}
 let terr=null;if(SC.mesh&&SC.mesh.length){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(SC.mesh),gl.STATIC_DRAW);
  for(const[loc,off]of[[0,0],[1,12],[7,24],[8,36]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,48,off);}terr={vao,count:SC.mesh.length/12};}
 const drawTerr=()=>{if(!terr)return;gl.bindVertexArray(terr.vao);gl.vertexAttrib3f(2,0,0,0);gl.vertexAttrib3f(3,1,1,1);gl.vertexAttrib3f(4,1,0,0);gl.vertexAttrib3f(5,0,1,0);gl.vertexAttrib3f(6,0,0,1);gl.drawArrays(gl.TRIANGLES,0,terr.count);};
 gl.bindVertexArray(null);
 function tex(w,h,ifmt,fmt,type,filter){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
 const F16=[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT];
 function fbo(texs,depth){const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);texs.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0));
  if(depth)gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);gl.drawBuffers(texs.map((_,i)=>gl.COLOR_ATTACHMENT0+i));
  const st=gl.checkFramebufferStatus(gl.FRAMEBUFFER);if(st!==gl.FRAMEBUFFER_COMPLETE)throw new Error('fbo '+st);return f;}
 // camera
 const cam=cfg.cam,asp=OW/OH;let view,proj,camPos,camDir;
 if(cam.type==='ortho'){camDir=norm(scl(cam.dir,-1));camPos=add(cam.target,scl(cam.dir,400/len(cam.dir)));view=lookAt(camPos,cam.target,[0,1,0]);const hh=cam.halfH,hw=hh*asp;proj=ortho(-hw,hw,-hh,hh,1,1200);}
 else{camPos=cam.pos;camDir=norm(sub(cam.target,cam.pos));view=lookAt(cam.pos,cam.target,cam.up||[0,1,0]);proj=persp(cam.fov*Math.PI/180,asp,cam.near||0.1,cam.far||800);}
 const VP=m4mul(proj,view),invVP=m4inv(VP);
 // shadow
 const L=cfg.look,SS=cfg.shadowRes||4096;
 const sb=cfg.shadowBox||{min:[-2,-4,-2],max:[66,42,66]};
 const sc=scl(add(sb.min,sb.max),0.5);const lv=lookAt(add(sc,scl(L.sun,200)),sc,Math.abs(L.sun[1])>0.99?[1,0,0]:[0,1,0]);
 let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<8;i++){const p=[i&1?sb.max[0]:sb.min[0],i&2?sb.max[1]:sb.min[1],i&4?sb.max[2]:sb.min[2]];const q=m4p(lv,p);for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],q[k]);mx[k]=Math.max(mx[k],q[k]);}}
 const lp=ortho(mn[0],mx[0],mn[1],mx[1],-mx[2]-5,-mn[2]+5);const LVP=m4mul(lp,lv);
 const shTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SS,SS,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const shF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shTex,0);gl.drawBuffers([gl.NONE]);
 gl.viewport(0,0,SS,SS);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);
 gl.useProgram(pDepth.p);gl.uniformMatrix4fv(pDepth.u.uVP,false,LVP);gl.uniformMatrix4fv(pDepth.u.uView,false,lv);
 for(const d of draws)if(d.cast){gl.bindVertexArray(d.vao);gl.drawElementsInstanced(gl.TRIANGLES,d.count,gl.UNSIGNED_SHORT,0,d.inst);}
 drawTerr();
 gl.disable(gl.POLYGON_OFFSET_FILL);
 // scene MRT
 const tCol=tex(IW,IH,...F16,gl.LINEAR),tPos=tex(IW,IH,gl.RGBA32F,gl.RGBA,gl.FLOAT,gl.NEAREST),tNor=tex(IW,IH,...F16,gl.NEAREST);
 const rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,IW,IH);
 const fScene=fbo([tCol,tPos,tNor],rb);
 gl.viewport(0,0,IW,IH);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const setSky=(u)=>{gl.uniform3fv(u.uSkyTop,L.skyTop);gl.uniform3fv(u.uSkyHor,L.skyHor);gl.uniform3fv(u.uGround,L.ground);gl.uniform3fv(u.uSun,L.sun);gl.uniform3fv(u.uSunCol,L.sunCol);};
 gl.disable(gl.DEPTH_TEST);gl.useProgram(pSky.p);setSky(pSky.u);gl.uniformMatrix4fv(pSky.u.uInvVP,false,invVP);gl.uniform2f(pSky.u.uRes,IW,IH);gl.uniform1i(pSky.u.uOrtho,cam.type==='ortho'?1:0);
 gl.uniform3fv(pSky.u.uBgTop,L.bgTop);gl.uniform3fv(pSky.u.uBgBot,L.bgBot);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.useProgram(pScene.p);const u=pScene.u;setSky(u);
 gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uView,false,view);gl.uniformMatrix4fv(u.uLightVP,false,LVP);
 gl.uniform3fv(u.uCamPos,camPos);gl.uniform3fv(u.uCamDir,camDir);gl.uniform1i(u.uOrtho,cam.type==='ortho'?1:0);
 gl.uniform1f(u.uTexel,1/SS);gl.uniform1f(u.uAmb,L.amb);gl.uniform1f(u.uFog,L.fog||0);gl.uniform3fv(u.uFogCol,L.fogCol||L.skyHor);gl.uniform1f(u.uGlow,L.glow||0);gl.uniform1f(u.uFogStart,L.fogStart||0);gl.uniform1f(u.uGlowBase,L.glowBase??1);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shTex);gl.uniform1i(u.uShadow,0);
 for(const d of draws){gl.uniform1i(u.uBox,d.box);gl.bindVertexArray(d.vao);gl.drawElementsInstanced(gl.TRIANGLES,d.count,gl.UNSIGNED_SHORT,0,d.inst);}
 gl.uniform1i(u.uBox,0);drawTerr();
 gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
 // SSAO half res
 const AW=IW/2|0,AH=IH/2|0;const tAO=tex(AW,AH,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);const fAO=fbo([tAO]);
 gl.viewport(0,0,AW,AH);gl.useProgram(pAO.p);
 const K=[];const kr=mulberry32(3);for(let i=0;i<16;i++){let v=norm([kr()*2-1,kr()*2-1,kr()*0.9+0.1]);let s=i/16;s=0.15+0.85*s*s;K.push(...scl(v,s*(0.5+0.5*kr())));}
 gl.uniform3fv(pAO.u.uK,new Float32Array(K));gl.uniformMatrix4fv(pAO.u.uProj,false,proj);gl.uniform2f(pAO.u.uRes,AW,AH);gl.uniform1f(pAO.u.uRad,cfg.aoRad||0.6);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tPos);gl.uniform1i(pAO.u.uPos,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tNor);gl.uniform1i(pAO.u.uNor,1);gl.drawArrays(gl.TRIANGLES,0,3);
 // composite
 const tComp=tex(IW,IH,...F16,gl.LINEAR);const fComp=fbo([tComp]);gl.viewport(0,0,IW,IH);gl.useProgram(pComp.p);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tCol);gl.uniform1i(pComp.u.uCol,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tAO);gl.uniform1i(pComp.u.uAO,1);
 gl.uniform2f(pComp.u.uRes,IW,IH);gl.uniform1f(pComp.u.uAOStr,L.ao??0.85);gl.drawArrays(gl.TRIANGLES,0,3);
 // bloom
 const B1W=IW/4|0,B1H=IH/4|0,B2W=IW/16|0,B2H=IH/16|0;
 const b1a=tex(B1W,B1H,...F16,gl.LINEAR),b1b=tex(B1W,B1H,...F16,gl.LINEAR),b2a=tex(B2W,B2H,...F16,gl.LINEAR),b2b=tex(B2W,B2H,...F16,gl.LINEAR);
 const f1a=fbo([b1a]),f1b=fbo([b1b]),f2a=fbo([b2a]),f2b=fbo([b2b]);
 function pass(p,f,w,h,srcs,set){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,w,h);gl.useProgram(p.p);srcs.forEach(([name,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(p.u[name],i);});gl.uniform2f(p.u.uRes,w,h);set&&set(p.u);gl.drawArrays(gl.TRIANGLES,0,3);}
 pass(pBright,f1a,B1W,B1H,[['uSrc',tComp]],u=>{gl.uniform2f(u.uSrcRes,IW,IH);gl.uniform1f(u.uThr,L.bloomThr??1.1);});
 for(let k=0;k<2;k++){pass(pBlur,f1b,B1W,B1H,[['uSrc',b1a]],u=>gl.uniform2f(u.uDir,1.5/B1W,0));pass(pBlur,f1a,B1W,B1H,[['uSrc',b1b]],u=>gl.uniform2f(u.uDir,0,1.5/B1H));}
 pass(pBright,f2a,B2W,B2H,[['uSrc',b1a]],u=>{gl.uniform2f(u.uSrcRes,B1W,B1H);gl.uniform1f(u.uThr,0.0);});
 for(let k=0;k<2;k++){pass(pBlur,f2b,B2W,B2H,[['uSrc',b2a]],u=>gl.uniform2f(u.uDir,1.5/B2W,0));pass(pBlur,f2a,B2W,B2H,[['uSrc',b2b]],u=>gl.uniform2f(u.uDir,0,1.5/B2H));}
 // final
 const D=cfg.dof||{mode:0,y:0.5,w:0.1,r:8};
 pass(pFinal,null,OW,OH,[['uComp',tComp],['uB1',b1a],['uB2',b2a],['uPosT',tPos]],u=>{gl.uniform2f(u.uInRes,IW,IH);gl.uniform1i(u.uDof,D.mode);gl.uniform1f(u.uFY,D.y??0.5);gl.uniform1f(u.uFW,D.w??0.1);gl.uniform1f(u.uMaxR,D.r??8);gl.uniform1f(u.uFZ,D.z??10);gl.uniform1f(u.uFR,D.range??20);gl.uniform1f(u.uFTilt,D.tilt??0);
  gl.uniform1f(u.uBloom,L.bloom??0.2);gl.uniform1f(u.uExp,L.exposure??0.85);gl.uniform1f(u.uSat,L.sat??1.12);gl.uniform1f(u.uCon,L.con??1.05);gl.uniform1f(u.uVig,L.vig??0.35);gl.uniform1f(u.uGrain,L.grain??0.012);gl.uniform1f(u.uSpeed,cfg.speed||0);gl.uniform3fv(u.uTint,L.tint||[1,1,1]);});
 // tags -> screen
 const tags=SC.tags.map(t=>{const q=m4p(VP,t.p);return{id:t.id,x:(q[0]*.5+.5)*OW,y:(1-(q[1]*.5+.5))*OH,label:t.label};});
 const tri=draws.reduce((s,d)=>s+d.count/3*d.inst,0)+(terr?terr.count/3:0);
 return{tags,tri,inst:draws.reduce((s,d)=>s+d.inst,0)};
}

'use strict';
// ===== Ski resort world =====
let rnd=mulberry32(11);const rr=(a,b)=>a+(b-a)*rnd(),pick=a=>a[Math.floor(rnd()*a.length)];
function h2(x,z){let n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);}
function vnoise(x,z){const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);const a=h2(xi,zi),b=h2(xi+1,zi),c=h2(xi,zi+1),d=h2(xi+1,zi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fbm(x,z){let s=0,a=.5,f=1;for(let i=0;i<4;i++){s+=a*vnoise(x*f,z*f);f*=2.03;a*=.5;}return s/.9375;}
const N=64,PL=0.4;
const C={snow:hex('#D8E2EE'),piste:hex('#FFFFFF'),rock:hex('#6E747B'),rock2:hex('#5A6067'),dirt:hex('#4B3B30'),ice:hex('#BFE3F2'),path:hex('#E4E1DB'),
 trunk:hex('#5B3A21'),pine:hex('#1F5C3A'),pine2:hex('#2C7247'),white:hex('#F6F6F4'),black:hex('#1B1F24'),grey:hex('#A3A9AE'),dgrey:hex('#4A5058'),metal:hex('#C5CBD1'),
 red:hex('#D3262C'),blue:hex('#1C63C7'),yellow:hex('#F4C430'),orange:hex('#F7811E'),green:hex('#1E9E50'),azure:hex('#3FB6D9'),wood:hex('#7A3F1E'),wood2:hex('#8E4D26'),tan:hex('#DCC59A'),roof:hex('#8A1F22'),glass:hex('#9FD4EA'),warm:hex('#FFC76B'),cream:hex('#EFE6D2'),concrete:hex('#C9CCCF')};
const JACK=['#D7262B','#1E5AA8','#F2B705','#16A34A','#F97316','#7C3AED','#EC4899','#0EA5E9','#1F2937','#F4F4F4','#14B8A6','#A3E635','#E11D48'].map(hex);
const PANTS=['#1F2937','#111827','#374151','#1E3A8A','#7F1D1D','#E7E5E4','#0F766E','#4C1D95'].map(hex);
const SKIN=['#F3D2B3','#E8B48A','#C68B5E','#8D5A3B','#5C3A24'].map(hex);
const HELM=['#F4F4F4','#1F2937','#E11D48','#2563EB','#F59E0B','#10B981','#7C3AED'].map(hex);
const HAIR=['#2B1B10','#5A3A1E','#C9A15B','#111111','#8B3A1A'].map(hex);
const SKIC=['#E11D48','#F4F4F4','#111827','#F59E0B','#22C55E','#0EA5E9','#A855F7'].map(hex);

// ---------- terrain ----------
function rawH(x,z){const d=Math.hypot(x-8,z-8);let h=2+28*Math.pow(Math.max(0,1-d/74),1.7)+6*Math.exp(-d*d/60);
 h+=5*Math.exp(-((x-5)**2+(z-42)**2)/70)+6*Math.exp(-((x-44)**2+(z-4)**2)/90);
 h+=(fbm(x*.085+3.1,z*.085+7.7)-.5)*5;
 const ox=Math.max(0,-x,x-N),oz=Math.max(0,-z,z-N),od=Math.hypot(ox,oz);
 if(od>0){h=mix(h,1.6,smooth(0,20,od)*smooth(40,70,Math.hypot(x-8,z-8)));h+=34*smooth(30,110,od)*(0.45+0.8*fbm(x*.025+9,z*.025+2))*smooth(0,1,od/30);}
 // the east peak, across the valley from the village
 const dE=Math.hypot(x-EPEAK[0],z-EPEAK[1]);if(dE<36)h+=24*Math.pow(Math.max(0,1-dE/34),1.6)+5*Math.exp(-dE*dE/50)+(fbm(x*.09+11,z*.09+3)-.5)*4*smooth(34,10,dE);
 // the north peak behind the valley, and the Sentinel, a lone rock peak on the west side
 const dN=Math.hypot(x-NPEAK[0],z-NPEAK[1]);if(dN<38)h+=30*Math.pow(Math.max(0,1-dN/36),1.6)+6*Math.exp(-dN*dN/40)+(fbm(x*.08+21,z*.08+5)-.5)*4*smooth(36,10,dN);
 const dS=Math.hypot(x-SENTINEL[0],z-SENTINEL[1]);if(dS<24)h+=14*Math.pow(Math.max(0,1-dS/22),1.4)+6*Math.exp(-dS*dS/18);
 return h;}
const EPEAK=[88,15],NPEAK=[60,-32],SENTINEL=[-36,8];
// named summits, for the map
const PEAKS=[{name:'Brick Summit',p:[8,8]},{name:'East Peak',p:EPEAK},{name:'North Peak',p:NPEAK},{name:'Sentinel',p:SENTINEL}];
function rectM(x,z,x0,x1,z0,z1,e){const dx=Math.max(x0-x,0,x-x1),dz=Math.max(z0-z,0,z-z1);return 1-smooth(0,e,Math.hypot(dx,dz));}
const SUMMIT=[15,15];
// (the heights it levels to, at the summit, the lifts' ends and the pond, are the same for every point: worked out once,
// on the first call - recomputing them each time made the start several seconds slower on an old iPad)
let HF0K=null;
const hf0k=()=>HF0K||(HF0K={top:rawH(SUMMIT[0],SUMMIT[1])+0.6,lifts:LIFTS.map(l=>[rawH(l.B[0],l.B[1])+0.6,rawH(l.A[0],l.A[1])]),pond:q(rawH(26,59))-0.4});
function Hf0(x,z){let h=rawH(x,z);const K=hf0k();
 h=mix(h,K.top,1-smooth(4,7,Math.hypot(x-SUMMIT[0]-1.5,z-SUMMIT[1]-1.5)));
 h=mix(h,2.4,rectM(x,z,44,70,46,70,5));
 for(let i=1;i<LIFTS.length;i++){const l=LIFTS[i],k=K.lifts[i];h=mix(h,k[0],1-smooth(3,5.5,Math.hypot(x-l.B[0],z-l.B[1])));h=mix(h,k[1],1-smooth(5,8,Math.hypot(x-l.A[0],z-l.A[1])));}
 h=mix(h,K.pond,rectM(x,z,22,30,56,62,2.5));
 return h;}
// ... and the railway's bed: cut down to the rails, or (over a tunnel) kept well above them; the stations level
function Hf(x,z){let h=Hf0(x,z);const T=trackQ(x,z);
 // (tunnel or not by the same line as the bore, tunnelTop: a blend across the mouth left a bank of snow and stone in it)
 if(T){const k=1-smooth(2,5.5,T.d);if(k>0)h=mix(h,T.w<.5?Math.max(h,T.h+3.6):T.h,k);}
 for(const st of STATIONS)h=mix(h,st.y,rectM(x,z,st.rect[0],st.rect[1],st.rect[2],st.rect[3],1.5));
 return h;}
const q=h=>Math.max(PL,Math.round(h/PL)*PL);
// pistes
function cr(pts,n){const o=[];for(let i=0;i<pts.length-1;i++){const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];for(let j=0;j<n;j++){const t=j/n,t2=t*t,t3=t2*t;const f=(a,b,c,d)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);o.push([f(p0[0],p1[0],p2[0],p3[0]),f(p0[1],p1[1],p2[1],p3[1])]);}}o.push(pts[pts.length-1]);return o;}
// lift: the lift whose top the run starts from; diff: 0 green, 1 blue, 2 red, 3 black (4 is off-piste)
const PISTES=[
 {name:'blue',label:'Blue run',lift:0,diff:1,col:C.blue,w:2.5,pts:[[19,22],[24,27],[22,34],[26,41],[34,45],[42,50],[47,54]]},
 {name:'red',label:'Red run',lift:0,diff:2,col:C.red,w:2.1,pts:[[22,18],[29,20],[35,26],[38,34],[43,41],[48,47]]},
 {name:'black',label:'Black run',lift:0,diff:3,col:C.black,w:1.7,pts:[[16,21],[13,28],[14,36],[18,44],[26,50],[34,54]]},
 {name:'valley',label:'Valley run',lift:0,diff:1,col:C.blue,w:2.3,pts:[[12,21],[6,27],[1,36],[2,46],[6,55],[9,61]]},
 {name:'meadow',label:'Meadow',lift:1,diff:0,col:C.green,w:2.8,pts:[[86,25],[91,30],[94,38],[90,46],[82,52],[76,54]]},
 {name:'sunny',label:'Sunny Side',lift:1,diff:1,col:C.blue,w:2.4,pts:[[82,25],[76,29],[71,35],[68,42],[69,48]]},
 {name:'couloir',label:'Couloir',lift:1,diff:3,col:C.black,w:1.7,pts:[[85,26],[85,33],[83,40],[79,47]]},
 {name:'bowl',label:'West Bowl',lift:2,diff:0,col:C.green,w:2.6,pts:[[-17,32],[-21,40],[-21,49],[-17,57],[-10,63],[4,67]]},
 {name:'ridge',label:'Ridge',lift:2,diff:2,col:C.red,w:2.0,pts:[[-14,34],[-15,42],[-11,50],[-5,57],[3,63]]},
 {name:'traverse',label:'Northern Traverse',lift:3,also:[4],diff:0,col:C.green,w:2.4,pts:[[59,-11],[55,-2],[54,10],[55,20],[56,30],[58,37]]},
 {name:'link',label:'Shoulder Link',lift:3,diff:1,col:C.blue,w:2.2,pts:[[64.5,-11.5],[67.5,-7.5],[66,-2.5],[67.5,1.5]]},
 {name:'northface',label:'North Face',lift:4,diff:3,col:C.black,w:1.7,pts:[[69,-23],[76,-19],[80,-12],[77,-5]]},
 // the back of Brick Summit: its north and west faces, from the Back Side lift (and one round from the Summit Express)
 {name:'sunrise',label:'Sunrise',lift:5,diff:1,col:C.blue,w:2.4,pts:[[8,0],[7,-6],[3,-12],[-3,-17],[-9,-22],[-13,-27]]},
 {name:'backbowl',label:'Back Bowl',lift:5,diff:2,col:C.red,w:2.0,pts:[[2,2],[-5,0],[-11,-4],[-16,-10],[-19,-16],[-19,-20]]},
 {name:'roundtop',label:'Round the Top',lift:0,diff:0,col:C.green,w:2.3,pts:[[21.5,14.5],[22.5,7],[22.5,-1],[19.5,-10],[13,-18],[3,-25],[-11,-26]]},
 {name:'sunset',label:'Sunset Link',lift:5,diff:0,col:C.green,w:2.6,pts:[[2,7],[-3,11],[-6,19],[-7,26],[-5,31],[-1,35]]},
 // through the Troll Forest, in the valley between Brick Summit and the gondola, down to its own train stop (troll.js)
 {name:'troll',label:'Troll Trail',lift:0,diff:0,col:C.green,w:1.9,st:2,slow:4.6,pts:[[24,12.5],[29,7.5],[35,5.5],[40,2.5],[42,-2],[40,-6.5],[36,-9.5],[33.5,-13.5],[34,-18],[31.5,-22.5],[25,-25]]}];
for(const p of PISTES){p.s=cr(p.pts,8);let a=[1e9,1e9],b=[-1e9,-1e9];for(const q of p.s){a=[Math.min(a[0],q[0]),Math.min(a[1],q[1])];b=[Math.max(b[0],q[0]),Math.max(b[1],q[1])];}p.bb=[a[0]-p.w-4,a[1]-p.w-4,b[0]+p.w+4,b[1]+p.w+4];}
function pisteAt(pi,t){const s=PISTES[pi].s;const f=t*(s.length-1),i=Math.min(s.length-2,Math.floor(f)),u=f-i;const a=s[i],b=s[i+1];return{p:[mix(a[0],b[0],u),mix(a[1],b[1],u)],d:norm([b[0]-a[0],0,b[1]-a[1]])};}
function segDist(px,pz,a,b){const vx=b[0]-a[0],vz=b[1]-a[1];const t=clamp(((px-a[0])*vx+(pz-a[1])*vz)/(vx*vx+vz*vz),0,1);return Math.hypot(px-a[0]-vx*t,pz-a[1]-vz*t);}
function pisteDist(x,z){let best={d:1e9,i:-1};PISTES.forEach((p,i)=>{if(x<p.bb[0]||z<p.bb[1]||x>p.bb[2]||z>p.bb[3])return;for(let k=0;k<p.s.length-1;k++){const d=segDist(x,z,p.s[k],p.s[k+1])-p.w;if(d<best.d)best={d,i};}});return best;}
// off-piste lines: no grooming, no markers; they raise the avalanche risk
const OFFPS=[
 {label:'Off-piste',lift:0,w:1.4,pts:[[24.5,15.5],[31,14],[38,12.5],[43,14.5],[45,20],[45,27],[46,34],[50,41],[51,47]]},
 {label:'North Couloir',lift:4,w:1.4,pts:[[63,-20],[57,-18],[51,-16],[47,-11],[47,-4],[49,3],[49.5,10],[49.5,20],[50,28],[53,34],[58,37]]},
 {label:'East Back Bowl',lift:1,w:1.5,pts:[[88,23],[97,20],[104,26],[106,36],[103,48],[99,62],[89,62],[78,56]]},
 {label:'West Trees',lift:2,w:1.4,pts:[[-18,30],[-24,35],[-27.5,43],[-26.5,51],[-22,59],[-14,67],[-4,71],[5,70]]}];
for(const o of OFFPS){o.s=cr(o.pts,8);let a=[1e9,1e9],b=[-1e9,-1e9];for(const q of o.s){a=[Math.min(a[0],q[0]),Math.min(a[1],q[1])];b=[Math.max(b[0],q[0]),Math.max(b[1],q[1])];}o.bb=[a[0]-4,a[1]-4,b[0]+4,b[1]+4];}
const OFFP=OFFPS[0];
function offDist(x,z){let d=1e9;for(const o of OFFPS){if(x<o.bb[0]||z<o.bb[1]||x>o.bb[2]||z>o.bb[3])continue;for(let k=0;k<o.s.length-1;k++)d=Math.min(d,segDist(x,z,o.s[k],o.s[k+1]));}return d;}
// lift kinds: seats per carrier, speed (m/s), carrier spacing, cable height over the ground, side offset of each cable
const LIFT_TYPES={
 chair:{kind:'chair',label:'chairlift',seats:4,speed:3.2,gap:3,cable:4.4,end:2.4,off:.85,span:5.5},
 chair2:{kind:'chair',label:'double chair',seats:2,speed:2.8,gap:2.6,cable:4.0,end:2.4,off:.6,span:5},
 gondola:{kind:'gondola',label:'gondola',seats:6,speed:5,gap:8,cable:7.5,end:3.6,off:1.4,span:9},
 tbar:{kind:'tbar',label:'T-bar',seats:2,speed:2.4,gap:4.5,cable:3.2,end:3.0,off:.6,span:5}};
const LIFTS=[
 {name:'Summit Express',type:'chair',A:[51.5,49.5],B:[19.5,19.5],col:C.azure},
 {name:'East Peak lift',type:'chair',A:[72,50],B:[84,22],col:C.red},
 {name:'West Bowl double',type:'chair2',A:[8,65],B:[-14,30],col:C.green},
 {name:'North Gondola',type:'gondola',A:[62,40],B:[62,-14],col:C.yellow},
 {name:'Shoulder T-bar',type:'tbar',A:[72,-2],B:[66,-22],col:C.orange},
 {name:'Back Side lift',type:'chair2',A:[-17,-24],B:[6,3],col:hex('#A855F7')}];
const LIFT=LIFTS[0];
const liftDist=(x,z)=>{let d=1e9;for(const l of LIFTS)d=Math.min(d,segDist(x,z,l.A,l.B));return d;};
// the flat ground round the new lifts' stations
const liftPad=(x,z)=>{for(let i=1;i<LIFTS.length;i++){const l=LIFTS[i];if(Math.hypot(x-l.B[0],z-l.B[1])<4.5||Math.hypot(x-l.A[0],z-l.A[1])<4)return true;}return false;};
// ---------- endless terrain: smooth slope pieces + stepped bricks only where steep ----------
const G0=-48,GS=160,CQ=0.2,qc=h=>Math.round(h/CQ)*CQ;
// The railway round the island: a loop near its edge, through tunnels under the peaks, with a station by four of
// the lifts and one at the foot of the Troll Trail. TRACK starts by the village; the trains go round it clockwise, as the map shows it.
const STATIONS=[{name:'Village',icon:'🏠',a:[48,75],b:[60,75],roof:C.blue},{name:'East Peak',icon:'🏔️',a:[95,58],b:[95,46],roof:C.green},
 {name:'Troll Forest',icon:'🧌',a:[30,-32],b:[18,-32],roof:C.green},{name:'Back Side',icon:'🌲',a:[-10,-32],b:[-22,-32],roof:C.orange},{name:'West Bowl',icon:'⛷️',a:[0,78],b:[12,78],roof:hex('#A855F7')}];
const TRACK=(()=>{const P=[[40,75],[46,75],[54,75],[62,75],[68,75],[80,73],[89,67],[95,62],[95,58],[95,52],[95,46],[95,40],[96,28],[96,16],[94,2],[90,-10],[84,-20],[74,-28],
  [62,-32],[46,-32],[30,-32],[14,-32],[4,-32],[-6,-32],[-16,-32],[-22,-32],[-26,-30],[-31,-20],[-34,-6],[-34,8],[-34,22],[-33,38],[-30,52],[-24,63],[-15,72],[-6,78],[0,78],[6,78],[12,78],[18,78],[28,77],[34,76]];
 const n=P.length,s=[];
 for(let i=0;i<n;i++){const p0=P[(i-1+n)%n],p1=P[i],p2=P[(i+1)%n],p3=P[(i+2)%n];for(let j=0;j<8;j++){const t=j/8,t2=t*t,t3=t2*t,f=(a,b,c,d)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);s.push([f(p0[0],p1[0],p2[0],p3[0]),f(p0[1],p1[1],p2[1],p3[1])]);}}
 s.push([...s[0]]);const c=[0];for(let i=1;i<s.length;i++)c.push(c[i-1]+Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1]));
 const T={s,c,len:c[c.length-1]},M=Math.ceil(T.len),dl=T.len/M,pts=[];for(let i=0;i<M;i++)pts.push(pathAt(T,i*dl).p);
 const near=p=>{let bi=0,bd=1e9;pts.forEach((q,i)=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<bd){bd=d;bi=i;}});return bi;};
 const sm=(a,r)=>{const o=new Float32Array(M);for(let i=0;i<M;i++){let t=0,w=0;for(let k=-r;k<=r;k++){const ww=r+1-Math.abs(k);t+=a[(i+k+M)%M]*ww;w+=ww;}o[i]=t/w;}return o;};
 // the rails' height: the ground smoothed, then never steeper than 6% (so it cuts through the hills), level at the stations
 const g=pts.map(p=>Hf0(p[0],p[1])),gs=sm(g,8),h=new Float32Array(M);for(let i=0;i<M;i++)h[i]=Math.max(1.6,gs[i]);
 for(const st of STATIONS){st.i0=near(st.a);st.i1=near(st.b);}
 const each=(st,f)=>{for(let i=st.i0-2;i<=st.i1+2;i++)f((i+M)%M);};
 const level=()=>{for(const st of STATIONS){let m=1e9;each(st,i=>{m=Math.min(m,h[i]);});st.y=m;each(st,i=>{h[i]=m;});}};
 const grade=()=>{const k=.06*dl;for(let r=0;r<3;r++){for(let i=0;i<M;i++)h[i]=Math.min(h[i],h[(i-1+M)%M]+k);for(let i=M-1;i>=0;i--)h[i]=Math.min(h[i],h[(i+1)%M]+k);}};
 level();grade();h.set(sm(h,3));level();grade();
 // a tunnel where the ground stays well above the rails (short gaps between two are tunnel too, and very short ones a cutting)
 const g2=sm(g,2),tun=new Uint8Array(M);for(let i=0;i<M;i++)tun[i]=g2[i]-h[i]>3?1:0;
 const flip=(v,len)=>{for(let i=0;i<M;){if(tun[i]!==v){i++;continue;}let j=i;while(j<M&&tun[j]===v)j++;if(j-i<len&&i>0&&j<M)tun.fill(1-v,i,j);i=j;}};
 flip(0,14);flip(1,8);for(const st of STATIONS)each(st,i=>{tun[i]=0;});
 T.portals=[];for(let i=0;i<M;i++){const was=tun[(i-1+M)%M];if(was!==tun[i])T.portals.push({d:(i-.5)*dl,into:tun[i]?1:-1});}
 // each station: which way the trains go through it, the platform's side (toward the middle of the island), where the
 // engine stops (so the wagons stand along the platform), and the ground it levels
 for(const st of STATIONS){const L=Math.hypot(st.b[0]-st.a[0],st.b[1]-st.a[1]),d=[(st.b[0]-st.a[0])/L,(st.b[1]-st.a[1])/L];
  let sd=[d[1],-d[0]];const m=[(st.a[0]+st.b[0])/2,(st.a[1]+st.b[1])/2];if(sd[0]*(32-m[0])+sd[1]*(32-m[1])<0)sd=[-sd[0],-sd[1]];
  Object.assign(st,{L,dir:d,side:sd,mid:m,yaw:Math.atan2(d[0],d[1]),stop:st.i1*dl-1});
  const box=(o0,o1,e)=>{const q=[st.a,st.b].flatMap(p=>[o0,o1].map(o=>[p[0]+sd[0]*o,p[1]+sd[1]*o]));return[Math.min(...q.map(p=>p[0]))-e,Math.max(...q.map(p=>p[0]))+e,Math.min(...q.map(p=>p[1]))-e,Math.max(...q.map(p=>p[1]))+e];};
  st.rect=box(0,4.6,.5);st.plat=box(.8,2.4,0);}
 // a lookup on the 1 m grid: how far to the rails, their height there, and 0 over a tunnel (else 1)
 const N1=GS+1,QD=new Float32Array(N1*N1).fill(99),QH=new Float32Array(N1*N1),QW=new Float32Array(N1*N1);
 pts.forEach((p,i)=>{for(let x=Math.ceil(p[0]-8);x<=p[0]+8;x++)for(let z=Math.ceil(p[1]-8);z<=p[1]+8;z++){if(x<G0||z<G0||x>G0+GS||z>G0+GS)continue;
  const dd=Math.hypot(x-p[0],z-p[1]),k=(x-G0)*N1+(z-G0);if(dd<QD[k]){QD[k]=dd;QH[k]=h[i];QW[k]=tun[i]?0:1;}}});
 return Object.assign(T,{M,dl,pts,h,tun,Q:{QD,QH,QW}});})();
function trackQ(x,z){if(x<G0||z<G0||x>=G0+GS||z>=G0+GS)return null;const xi=Math.floor(x),zi=Math.floor(z),u=x-xi,v=z-zi,N1=GS+1,k=(xi-G0)*N1+(zi-G0),{QD,QH,QW}=TRACK.Q;
 const a=(1-u)*(1-v),b=u*(1-v),c=(1-u)*v,e=u*v,d=QD[k]*a+QD[k+N1]*b+QD[k+1]*c+QD[k+N1+1]*e;if(d>8)return null;
 return{d,h:QH[k]*a+QH[k+N1]*b+QH[k+1]*c+QH[k+N1+1]*e,w:QW[k]*a+QW[k+N1]*b+QW[k+1]*c+QW[k+N1+1]*e};}
const trackIdx=d=>{const M=TRACK.M,f=(((d%TRACK.len)+TRACK.len)%TRACK.len)/TRACK.dl,i=Math.floor(f)%M;return[i,(i+1)%M,f-Math.floor(f)];};
const thAt=d=>{const[i,j,u]=trackIdx(d);return mix(TRACK.h[i],TRACK.h[j],u);};
const tunAt=d=>{const[i,j,u]=trackIdx(d);return TRACK.tun[u<.5?i:j];};
const trackAt=d=>pathAt(TRACK,((d%TRACK.len)+TRACK.len)%TRACK.len);
const inRect=(r,x,z,e=0)=>x>r[0]-e&&x<r[1]+e&&z>r[2]-e&&z<r[3]+e;
const stationAt=(x,z,e=0)=>STATIONS.findIndex(st=>inRect(st.rect,x,z,e));
const onRails=(x,z,r)=>{const T=trackQ(x,z);return!!T&&T.d<r&&T.w>.5;};
const inFine=(x,z)=>x>=G0&&z>=G0&&x<G0+GS&&z<G0+GS;
const CH=new Float32Array((GS+1)*(GS+1));const ci=(i,j)=>(i-G0)*(GS+1)+(j-G0);
const PBOX=[G0,G0,G0+GS,G0+GS];// (pisteDist rejects per piste by its own box)
for(let i=G0;i<=G0+GS;i++)for(let j=G0;j<=G0+GS;j++){let h=Hf(i,j);
 // (a run's ground is smoothed, but not over the open rail bed, 4.1: the bore's width TUN_W and 1.5 m; that would spread a
 // tunnel's hill over its mouth)
 const tq=trackQ(i,j);if(i>PBOX[0]&&i<PBOX[2]&&j>PBOX[1]-6&&j<PBOX[3]&&!(tq&&tq.w>=.5&&tq.d<4.1)&&pisteDist(i,j).d<1.2){let s=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)s+=Hf(i+a*1.2,j+b*1.2);h=s/9;}
 CH[ci(i,j)]=qc(h);}
const CELL=new Array(GS*GS);const cid=(x,z)=>(x-G0)*GS+(z-G0);
const village=(x,z)=>x>=44&&z>=47&&x<70&&z<70;
function grad(x,z){return Math.hypot(Hf(x+1,z)-Hf(x-1,z),Hf(x,z+1)-Hf(x,z-1))/2;}
for(let x=G0;x<G0+GS;x++)for(let z=G0;z<G0+GS;z++){
 const c=[CH[ci(x,z)],CH[ci(x+1,z)],CH[ci(x,z+1)],CH[ci(x+1,z+1)]];const mn=Math.min(...c),mx=Math.max(...c);
 const cx=x+.5,cz=z+.5;let t='snow';
 const pd=(cx>PBOX[0]-3&&cx<PBOX[2]+3&&cz>PBOX[1]-8&&cz<PBOX[3]+3)?pisteDist(cx,cz):{d:9,i:-1};
 let steep=mx-mn>1.5&&!(pd.d<0.3);/* groomed runs stay a smooth ramp, never brick steps */const g=grad(cx,cz);const outcrop=!steep&&pd.d>1.5&&g>0.75&&fbm(x*.3,z*.3)>0.62;
 if(pd.d<0&&!steep)t='piste';else if(steep||outcrop)t='rock';
 if(village(x,z)||onRails(cx,cz,1.4)||stationAt(cx,cz)>=0)t='path';if(x>=23&&x<29&&z>=57&&z<62)t='ice';
 if(Math.hypot(cx-SUMMIT[0]-1.5,cz-SUMMIT[1]-1.5)<5.5||liftPad(cx,cz)){t='path';steep=false;}
 if(outcrop&&!village(x,z)&&!liftPad(cx,cz)&&Math.hypot(cx-SUMMIT[0]-1.5,cz-SUMMIT[1]-1.5)>=5.5)steep=true;
 const colH=steep?Math.max(PL,Math.round((c[0]+c[1]+c[2]+c[3])/4/PL)*PL+(outcrop?PL:0)):0;
 CELL[cid(x,z)]={t,steep,flat:mx-mn<0.01,colH,mn,c,snowCap:steep&&fbm(x*.21+4,z*.21)>0.45,pi:pd.i};}
// Penguin Island (sky.js): a little island of its own in the sky, east of the resort (everything beyond SKY.x). Its ground:
// where it ends (m: metres inside the edge), and how high it is: a hill, a pond, and flat places for the dock and castle
const SKY={c:[136,44],r:17.5,y:32,x:113,dock:[75,64.5],top:[144,40],pond:[137,52]};
const skyIn=(x,z,m=0)=>{const a=x-SKY.c[0],b=z-SKY.c[1],d=Math.hypot(a,b);if(d>21)return false;const t=Math.atan2(b,a);return d<SKY.r+1.1*Math.sin(3*t+1)+.7*Math.sin(5*t)-m;};
const onSky=(x,z)=>x>SKY.x&&skyIn(x,z,-1.5);
const skyIce=(x,z)=>x>SKY.x&&Math.hypot(x-SKY.pond[0],z-SKY.pond[1])<5.2;
function skyH(x,z){const a=x-SKY.c[0],b=z-SKY.c[1],s=(e,f,d)=>{const u=clamp((d-e)/(f-e),0,1);return u*u*(3-2*u);};
 let h=SKY.y+5.4*Math.exp(-((x-SKY.top[0])**2+(z-SKY.top[1])**2)/20)+.3*Math.sin(a*.5+1)*Math.cos(b*.45)+.3;
 h=mix(h,SKY.y,s(8,5.3,Math.hypot(x-SKY.pond[0],z-SKY.pond[1])));h=mix(h,SKY.y+.25,s(5,3,Math.hypot(a+13.2,b-2)));return mix(h,SKY.y+.35,s(7.5,5,Math.hypot(a+2.5,b+10)));}
// may someone on the snow be here? (m: metres from the edge of the island they are on)
const openAt=(x,z,m)=>x>SKY.x?skyIn(x,z,m-1):G.world!=='isle'||isleIn(x,z,m);
const cellAt=(x,z)=>{if(inFine(x,z))return CELL[cid(x,z)];if(!onSky(x+.5,z+.5))return null;const h=skyH(x+.5,z+.5);return{t:skyIce(x+.5,z+.5)?'ice':'snow',steep:false,flat:false,colH:0,mn:h,c:[h,h,h,h],pi:-1};};
const studded=c=>c&&(c.steep||(c.flat&&(c.t==='snow'||c.t==='rock')));
function surfAt(x,z){if(x>SKY.x&&onSky(x,z))return skyH(x,z);const xi=Math.floor(x),zi=Math.floor(z);const c=cellAt(xi,zi);if(!c)return qc(rawH(x,z));if(c.steep)return c.colH;
 const u=x-xi,v=z-zi;const[a,b,d,e]=c.c;return(u+v<=1)?a+(b-a)*u+(d-a)*v:e+(d-e)*(1-u)+(b-e)*(1-v);}
const hAt=(x,z)=>surfAt(x,z)+(studded(cellAt(Math.floor(x),Math.floor(z)))?0.12:0);
// mesh helpers
// (the land round the resort and the floating island's cliffs go in layers of their own: ⚙️ World shows one or the other)
const TM=[],FARM=[],ISLM=[];let TMT=TM;
const FAR={...mkStore(),T:{...mkStore(),list:[]}},ISLE={...mkStore(),T:{...mkStore(),list:[]}};
function tri(a,b,c,col,m){let n=norm(cross(sub(b,a),sub(c,a)));if(n[1]<0){n=scl(n,-1);const t=b;b=c;c=t;}for(const p of[a,b,c])TMT.push(p[0],p[1],p[2],n[0],n[1],n[2],col[0],col[1],col[2],m[0],m[1],m[2]);}
function quad(a,b,c,d,col,m,nrm){for(const[p,q,r]of[[a,b,c],[a,c,d]]){for(const pt of[p,q,r])TMT.push(pt[0],pt[1],pt[2],nrm[0],nrm[1],nrm[2],col[0],col[1],col[2],m[0],m[1],m[2]);}}
const jit=(c,x,z,k=.035)=>{const f=1-k+k*2*h2(x*.73,z*1.31);return[c[0]*f,c[1]*f,c[2]*f];};
function capStyle(t,x,z){if(t==='piste')return[C.piste,MAT(0.3,0,2)];if(t==='rock')return[jit(((x*7+z*3)%5===0)?C.rock2:C.rock,x,z,.06),MAT(0.3)];
 if(t==='ice')return[C.ice,MAT(1,0,3)];if(t==='path')return[C.path,MAT(0.3,0,1)];return[jit(C.snow,x,z,.05),MAT(0.35,0,1)];}
// The floating island: the resort's own ground in a rounded square with a wobbly edge, the land round it cut away
const isleR=(x,z)=>Math.pow(((x-32)/80)**6+((z-32)/80)**6,1/6);
const isleLim=(x,z)=>1-(1.5+6*fbm(x*.06+1.7,z*.06+4.2))/80;
const isleIn=(x,z,m=0)=>isleR(x,z)<isleLim(x,z)-m/80;
// The tunnels are hollow: over the bore (TUN_W either side of the rails, up to the lining's roof) the hillside is cut
// open where it comes lower than the roof (at the mouths), and brick columns stop above it; buildRailway lines it.
const TUN_W=2.6,TUN_H=2.95,TUN_ROOF=.4;
// the crystal cave (cave.js): where under North Peak the tunnel opens into a chamber, in metres along the track. There
// are ten metres of hollow mountain or more over the rails all the way
const CAVE=[158,186],inCave=d=>d>CAVE[0]&&d<CAVE[1];
// (mouth: the cells the portal crosses, a corner over the tunnel and the middle not: opened too, with a floor at the rails)
function tunnelTop(x,z,o=null){const q=trackQ(x+.5,z+.5);if(!q||q.d>=TUN_W+.4)return null;const top=q.h+TUN_H+TUN_ROOF;if(q.w<.5)return top;
 for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]]){const r=trackQ(x+a,z+b);if(r&&r.w<.5){if(o)o.mouth=q.h;return top;}}return null;}
function buildTerrain(o){
 for(let x=G0;x<G0+GS;x++)for(let z=G0;z<G0+GS;z++){const c=CELL[cid(x,z)];const[cc,m]=capStyle(c.t,x,z);
  const inI=!o.game||isleIn(x+.5,z+.5);TMT=inI?TM:FARM;TGT=inI?SC:FAR;
  const mo={},tt=tunnelTop(x,z,mo);if(tt!=null&&(c.steep?c.colH-PL<tt:Math.min(...c.c)<tt)){// (the bore and its roof take this cell)
   if(mo.mouth!=null)W.box([x+.5,mo.mouth-.15,z+.5],[1,.2,1],C.dgrey,MAT(.2));continue;}
  if(c.steep){const h=c.colH,base=Math.max(Math.min(c.mn,h)-2.5,tt??-1e9);const cap=c.snowCap?jit(C.snow,x,z):cc,cm=c.snowCap?MAT(.35,0,1):m;
   const rc=((x*7+z*3)%5===0)?C.rock2:C.rock;W.box([x+.5,(h-PL+base)/2,z+.5],[1,h-PL-base,1],rc,MAT(0.3));W.box([x+.5,h-PL/2,z+.5],[1,PL,1],cap,cm);
   if(!o.noStuds)for(const[a,b]of[[.25,.25],[.75,.25],[.25,.75],[.75,.75]])W.stud([x+a,h+.06,z+b],[.3,.12,.3],cap,cm);continue;}
  const P=(i,j)=>[i,CH[ci(i,j)],j];const A=P(x,z),B=P(x+1,z),D=P(x,z+1),E=P(x+1,z+1);
  tri(A,B,E,cc,m);tri(A,E,D,cc,m);
  if(c.flat&&(c.t==='snow'||c.t==='rock')&&!o.noStuds)for(const[a,b]of[[.25,.25],[.75,.25],[.25,.75],[.75,.75]])W.stud([x+a,A[1]+.06,z+b],[.3,.12,.3],cc,m);
  // skirts toward lower brick-column neighbours
  for(const[dx,dz,p,q,nrm]of[[1,0,B,E,[1,0,0]],[-1,0,A,D,[-1,0,0]],[0,1,D,E,[0,0,1]],[0,-1,A,B,[0,0,-1]]]){const nb=cellAt(x+dx,z+dz);if(!nb||!nb.steep)continue;const nh=nb.colH;
   if(p[1]<=nh+.01&&q[1]<=nh+.01)continue;const pb=[p[0],Math.min(p[1],nh),p[2]],qb=[q[0],Math.min(q[1],nh),q[2]];
   const band=.35;const pm=[p[0],Math.max(pb[1],p[1]-band),p[2]],qm=[q[0],Math.max(qb[1],q[1]-band),q[2]];
   quad(p,q,qm,pm,cc,m,nrm);quad(pm,qm,qb,pb,C.rock,MAT(.3),nrm);}}
 // far ring (coarse slope pieces) so the world never ends
 if(o.game){TMT=FARM;TGT=FAR;}
 const S=4,F0=-200,F1=264;for(let x=F0;x<F1;x+=S)for(let z=F0;z<F1;z+=S){if(x>=G0&&z>=G0&&x<G0+GS&&z<G0+GS)continue;
  const P=(i,j)=>[i,qc(rawH(i,j)),j];const A=P(x,z),B=P(x+S,z),D=P(x,z+S),E=P(x+S,z+S);const g=(Math.max(A[1],B[1],D[1],E[1])-Math.min(A[1],B[1],D[1],E[1]))/S;
  const col=g>0.85?jit(C.rock,x,z,.06):jit(C.snow,x,z);const m=g>0.85?MAT(.3):MAT(.35,0,1);tri(A,B,E,col,m);tri(A,E,D,col,m);
  const hc=(A[1]+E[1])/2;if(!o.noFarTrees&&hc<12&&g<0.45&&fbm(x*.05+3,z*.05)>0.48&&h2(x,z)<0.55)for(let k=0;k<3;k++){const tx=x+S*h2(x+k,z),tz=z+S*h2(z,x+k);tree(tx,qc(rawH(tx,tz))-.1,tz,1.3+h2(tx,tz)*0.8);}}
 TMT=TM;TGT=SC;if(o.game)buildIsle();
}
// the island's sides: brick rows under the snow's edge, then smaller and smaller steps of rock below, icicles of
// stone under them, and clouds drifting round
function buildIsle(){TGT=ISLE;TMT=ISLM;const RH=1.2,B0=-6,rk=(x,z)=>!inFine(x,z)||!isleIn(x+.5,z+.5);
 const GREY=[hex('#8C939C'),hex('#7B828B'),hex('#9AA1A9')],DIRT=[hex('#8A5A3B'),hex('#7A4E33'),hex('#946545')],DEEP=[hex('#6B4A35'),hex('#5E4130'),hex('#76523A')];
 for(let x=G0;x<G0+GS;x++)for(let z=G0;z<G0+GS;z++){if(rk(x,z))continue;const c=CELL[cid(x,z)];
  for(const[dx,dz,a,b,n]of[[1,0,[x+1,z],[x+1,z+1],[1,0,0]],[-1,0,[x,z],[x,z+1],[-1,0,0]],[0,1,[x,z+1],[x+1,z+1],[0,0,1]],[0,-1,[x,z],[x+1,z],[0,0,-1]]]){
   if(!rk(x+dx,z+dz))continue;
   const ha=c.steep?c.colH:CH[ci(a[0],a[1])],hb=c.steep?c.colH:CH[ci(b[0],b[1])];
   let r0;if(c.steep)r0=Math.ceil((Math.min(c.mn,c.colH)-2.5)/RH)*RH;
   else{r0=Math.floor(Math.min(ha,hb)/RH)*RH;const[cc,m]=capStyle(c.t,x,z);
    const P=[a[0],ha,a[1]],Q=[b[0],hb,b[1]],Pm=[a[0],Math.max(r0,ha-.3),a[1]],Qm=[b[0],Math.max(r0,hb-.3),b[1]],Pb=[a[0],r0,a[1]],Qb=[b[0],r0,b[1]];
    quad(P,Q,Qm,Pm,cc,m,n);quad(Pm,Qm,Qb,Pb,C.rock,MAT(.3),n);}
   const mx=(a[0]+b[0])/2-n[0]*.28,mz=(a[1]+b[1])/2-n[2]*.28,sz=n[0]?[.6,RH,1]:[1,RH,.6];
   for(let y=r0;y>B0+.01;y-=RH){const k=Math.round(y/RH),pal=y>1.5?GREY:DIRT;W.box([mx,y-RH/2,mz],sz,jit(pal[((x*3+z*5+k)%3+3)%3],x+k,z,.05),MAT(.35));}}}
 // the steps below, in 4 m blocks: only each step's rim (nothing inside is ever seen)
 const S=4,R=mulberry32(77);let low=null;
 for(let k=1;k<=5;k++){const yT=B0-(k-1)*3,inK=(x,z)=>isleR(x,z)<isleLim(x,z)-k*.11-.04*fbm(x*.1+k,z*.1);const cells=[];
  for(let x=G0;x<G0+GS;x+=S)for(let z=G0;z<G0+GS;z+=S){const cx=x+S/2,cz=z+S/2;if(!inK(cx,cz))continue;cells.push([cx,cz]);
   if(inK(cx+S,cz)&&inK(cx-S,cz)&&inK(cx,cz+S)&&inK(cx,cz-S)&&k<5)continue;
   const pal=k<3?DIRT:DEEP;W.box([cx,yT-1.5,cz],[S,3,S],jit(pal[((cx*7+cz*3+k)%3+3)%3|0],cx,cz,.06),MAT(.35));}
  low={cells,y:yT-3};}
 // stone icicles under the bottom step
 for(let i=0;i<14&&low.cells.length;i++){const[cx,cz]=low.cells[Math.floor(R()*low.cells.length)],h=3+R()*7,w=1.6+R()*2.2;
  W.cone([cx+(R()-.5)*2,low.y-h/2,cz+(R()-.5)*2],[w,h,w],DEEP[i%3],MAT(.35),rX(Math.PI));}
 // clouds round the edge, a little below it
 for(let i=0;i<18;i++){const a=i/18*Math.PI*2+R()*.25,rr=1.02+R()*.16,ux=Math.cos(a),uz=Math.sin(a),f=Math.pow(Math.abs(ux)**6+Math.abs(uz)**6,1/6);
  const cx=32+ux/f*80*rr,cz=32+uz/f*80*rr,cy=-3-R()*12,s=.8+R()*.9;
  for(let j=0;j<7;j++){const sz=(1.6+R()*2.4)*s;W.sph([cx+(R()-.5)*8*s,cy+(R()-.3)*1.6*s,cz+(R()-.5)*8*s],[sz*1.5,sz,sz*1.4],C.white,MAT(.05,.15),I3,false);}}
 TGT=SC;TMT=TM;}
const TREES=[];function tree(x,y,z,s=1){TREES.push([x,z,s]);const v=rnd()<.5?0:1,T=TGT.T,o=TGT;
 if(T){T.list.push(x,y,z,s,v);TGT=T;}treeParts(new Grp([x,y,z]),s,v);TGT=o;}
// one tree's pieces (v: which green); the renderer also bakes its far picture from these
const TREEW=.7,TREEV=[-.6,2.2];
function treeParts(g,s,v){const c=v?C.pine2:C.pine;
 g.cyl([0,.25*s,0],[.24*s,.5*s,.24*s],C.trunk,MAT(.4));
 g.cone([0,.85*s,0],[1.3*s,.85*s,1.3*s],c,MAT(.55));g.cone([0,1.3*s,0],[1.0*s,.75*s,1.0*s],c,MAT(.55));g.cone([0,1.72*s,0],[.68*s,.62*s,.68*s],c,MAT(.55));
 g.cone([0,1.98*s,0],[.34*s,.32*s,.34*s],C.white,MAT(.4,0,1));
 g.cyl([0,1.35*s,0],[.62*s,.06*s,.62*s],C.white,MAT(.4,0,1));g.cyl([0,.92*s,0],[.9*s,.06*s,.9*s],C.white,MAT(.4,0,1));}
// the Troll Forest (troll.js): thick trees on both sides of the Troll Trail, and the troll's own clearing
const TROLL_AT=[32.5,-1.5];
const trollWood=(()=>{const s=PISTES[PISTES.length-1].s;return(x,z)=>{if(x<20||x>50||z<-27||z>14||Math.hypot(x-TROLL_AT[0]-1.6,z-TROLL_AT[1]-1)<5.6)return 0;let d=1e9;for(const p of s)d=Math.min(d,Math.hypot(p[0]-x,p[1]-z));return d<11?1:0;};})();
const trollRoom=(x,z)=>Math.hypot(x-TROLL_AT[0]-1.6,z-TROLL_AT[1]-1)<5.6||Math.hypot(x-33.2,z+13)<3.8||Math.hypot(x-34.4,z+17)<3.8||Math.hypot(x-SKY.dock[0],z-SKY.dock[1])<5;// (and room for the snow tunnel, and the balloons' dock)
function buildTrees(){for(let x=G0;x<G0+GS;x++)for(let z=G0;z<G0+GS;z++){const c=CELL[cid(x,z)];if(c.t!=='snow'||c.steep)continue;const cx=x+.5,cz=z+.5;
 if(surfAt(cx,cz)>19)continue;if(c.mn+2<surfAt(cx,cz))continue;
 if(pisteDist(cx,cz).d<0.9)continue;if(liftDist(cx,cz)<2.2)continue;if(LIFTS.some(l=>Math.hypot(cx-l.A[0],cz-l.A[1])<8||Math.hypot(cx-l.B[0],cz-l.B[1])<5.5))continue;if(HUTS.some(h=>cx>h[0]-1.5&&cz>h[1]-1.5&&cx<h[0]+h[2]+1.5&&cz<h[1]+h[3]+1.5))continue;
 if(Math.hypot(cx-RS[0],cz-RS[1])<6.5)continue;if(offDist(cx,cz)<2.2)continue;if(cx>32&&cx<44&&cz>53&&cz<66)continue;if(cx>21&&cx<31&&cz>55&&cz<63)continue;if(village(x,z))continue;if(onRails(cx,cz,3.2))continue;if(stationAt(cx,cz,2)>=0)continue;if(trollRoom(cx,cz))continue;
 const out=!(x>=0&&z>=0&&x<N&&z<N)&&Math.hypot(cx-EPEAK[0],cz-EPEAK[1])>34;
 if((fbm(x*.16+5,z*.16+1)>(out?0.5:0.47)&&h2(x*1.3,z*.7)<(out?0.38:0.42))||(trollWood(cx,cz)&&h2(x*1.3,z*.7)<.34)){TGT=isleIn(cx,cz)?SC:FAR;tree(cx+rr(-.15,.15),hAt(cx,cz)-.05,cz+rr(-.15,.15),0.8+rnd()*0.45);TGT=SC;}}}
// ---------- people ----------
function figure(p,yaw,o={}){const s=o.scale||1,k=v=>v.map(x=>x*s);const g=new Grp(p,m3mul(rY(yaw),o.R||I3));
 const J=o.jacket||pick(JACK),Pn=o.pants||pick(PANTS),Sk=o.skin||pick(SKIN),Hm=o.helmet||pick(HELM),Bt=o.boot||hex('#2A2D33'),P=MAT(.62);
 const pose=o.pose||'stand';const hipY=pose==='kneel'?.3:.5;const hide=o.fps;
 if(pose==='sit'){for(const sx of[-1,1]){g.box(k([sx*.095,.5,.16]),k([.17,.16,.38]),Pn,P);g.box(k([sx*.095,.27,.31]),k([.17,.42,.16]),Pn,P);g.box(k([sx*.095,.05,.36]),k([.18,.1,.28]),Bt,P);}}
 else if(pose==='kneel'){for(const sx of[-1,1]){g.box(k([sx*.095,.2,0]),k([.17,.3,.17]),Pn,P);g.box(k([sx*.095,.08,-.2]),k([.17,.16,.42]),Pn,P);}}
 else{const sp=o.spread||0;for(const sx of[-1,1]){g.box(k([sx*(.095+sp),.27,0]),k([.17,.46,.2]),Pn,P);g.box(k([sx*(.095+sp),.05,.03]),k([.18,.1,.28]),Bt,P);}}
 const lean=o.lean??(pose==='ski'?.3:0);const u=g.sub(k([0,hipY,0]),rX(lean));const hands=[];
 if(!hide){u.box(k([0,.04,0]),k([.38,.08,.22]),Pn,P);u.box(k([0,.3,0]),k([.42,.44,.24]),J,P);
  if(o.stripe)u.box(k([0,.3,.121]),k([.42,.07,.01]),o.stripe,P);
  if(o.cross){u.box(k([0,.33,-.125]),k([.2,.06,.01]),C.white,P);u.box(k([0,.33,-.125]),k([.06,.2,.01]),C.white,P);}
  if(o.backpack)u.box(k([0,.3,-.18]),k([.32,.36,.12]),o.backpack,P);}
 const arm=o.arms||(pose==='ski'?[[-.75,.18],[-.75,.18]]:pose==='sit'?[[-.6,.05],[-.6,.05]]:[[.05,.08],[.05,.08]]);
 [[-1,arm[0]],[1,arm[1]]].forEach(([sx,a])=>{const sh=k([sx*.25,.47,0]);const R=m3mul(rX(a[0]),rZ(sx*a[1]));const L=.36*s;
  if(!hide)u.box(add(sh,m3v(R,[0,-L/2,0])),[.12*s,L,.14*s],J,P,R);const hd=add(sh,m3v(R,[0,-L-.04*s,0]));if(!hide)u.sph(hd,k([.13,.13,.13]),o.glove||hex('#20242B'),P);hands.push(u.at(hd));});
 if(!hide){u.cyl(k([0,.56,0]),k([.12,.08,.12]),Sk,P);u.cyl(k([0,.74,0]),k([.3,.3,.3]),Sk,MAT(.5));
  const hw=o.head||(pose==='ski'||o.skis?'helmet':pick(['beanie','hair','beanie']));
  if(hw==='helmet'){u.sph(k([0,.86,0]),k([.37,.31,.38]),Hm,MAT(.9));u.box(k([0,.8,.15]),k([.3,.09,.06]),o.goggle||hex('#F59E0B'),MAT(1));}
  else{u.box(k([-.06,.77,.151]),k([.035,.05,.01]),C.black,MAT(.8));u.box(k([.06,.77,.151]),k([.035,.05,.01]),C.black,MAT(.8));u.box(k([0,.685,.151]),k([.09,.018,.01]),C.black,MAT(.8));
   if(hw==='beanie'){const bc=o.beanie||pick(JACK);u.cyl(k([0,.9,0]),k([.31,.15,.31]),bc,MAT(.3));u.sph(k([0,1.0,0]),k([.12,.12,.12]),C.white,MAT(.2));}
   else u.sph(k([0,.86,-.02]),k([.33,.22,.34]),o.hair||pick(HAIR),MAT(.7));}
  if(o.hat)hatOn(u,o.hat,k,o.jacket||J);}
 if(o.skis){const sc=o.skiCol||pick(SKIC);const y=pose==='sit'?.0:.015,zo=pose==='sit'?.3:.05;for(const sx of[-1,1]){g.box(k([sx*.1,y,zo]),k([.09,.03,1.3]),sc,MAT(.95));g.box(k([sx*.1,y+.04,zo+.68]),k([.09,.03,.14]),sc,MAT(.95),rX(-.5));}}
 if(o.board){g.box(k([0,.02,0]),k([1.2,.03,.3]),o.board,MAT(.95));}
 if(o.poles&&pose!=='sit'){hands.forEach((hd,i)=>{const sx=i?1:-1;wbeam(hd,g.at(k([sx*.32,o.poleUp||0,-.3+(o.poleFwd||0)])),.035*s,C.dgrey,MAT(.9),'cyl');});}
 return{g,u,hands};}
// silly hats (TOYS.hat puts them on): on top of whatever the guest already wears
function hatOn(u,h,k,col){const y=1.0;if(typeof SEASONS!=='undefined'&&SEASONS.hat(u,h,k))return;// (the seasons' own)
 if(h==='party'){u.cone(k([0,y+.2,0]),k([.3,.42,.3]),col,MAT(.7,.2));u.cyl(k([0,y+.08,0]),k([.27,.05,.27]),C.white,MAT(.5));u.sph(k([0,y+.44,0]),k([.12,.12,.12]),C.yellow,MAT(.4,.4));}
 else if(h==='crown'){const m=MAT(.95,.7);u.cyl(k([0,y+.02,0]),k([.36,.12,.36]),C.yellow,m);for(let i=0;i<5;i++){const a=i/5*Math.PI*2;u.box(k([Math.sin(a)*.15,y+.14,Math.cos(a)*.15]),k([.08,.14,.08]),C.yellow,m,rY(a));}u.sph(k([0,y+.03,.18]),k([.07,.07,.04]),C.red,MAT(1,1));}
 else if(h==='top'){u.cyl(k([0,y-.02,0]),k([.52,.04,.52]),C.black,MAT(.7));u.cyl(k([0,y+.18,0]),k([.33,.4,.33]),C.black,MAT(.7));u.cyl(k([0,y+.04,0]),k([.34,.07,.34]),C.red,MAT(.6));}
 else if(h==='antlers'){for(const sx of[-1,1]){u.beam(k([sx*.12,y-.05,0]),k([sx*.32,y+.3,-.02]),.05*k([1])[0],C.wood,MAT(.6),'cyl');u.beam(k([sx*.24,y+.15,0]),k([sx*.14,y+.34,0]),.045*k([1])[0],C.wood,MAT(.6),'cyl');}u.sph(k([0,.74,.17]),k([.1,.1,.1]),C.red,MAT(.9,.9));}}
const rider=(p,yaw,o={})=>{if(!o.R){const f=[Math.sin(yaw),0,Math.cos(yaw)];const dh=surfAt(p[0]+f[0]*.5,p[2]+f[2]*.5)-surfAt(p[0]-f[0]*.5,p[2]-f[2]*.5);o=Object.assign({R:rX(Math.atan2(-dh,1)*.85)},o);p=[p[0],p[1]+.04,p[2]];}return figure(p,yaw,Object.assign({pose:'ski',skis:true,poles:true},o));};
// a double-pole push: arms swing forward with the poles lifted (first 40%), plant ahead and pull back past the hips.
// s is 1 with the arms right forward, 0 right back; lift is how far the pole tips are off the snow
function poleStroke(ph){const e=t=>t*t*(3-2*t);const s=ph<.4?e(ph/.4):1-e((ph-.4)/.6);return{s,lift:ph<.4?Math.sin(ph/.4*Math.PI)*.25:0,pull:ph<.4?0:Math.sin((ph-.4)/.6*Math.PI)};}
// the skier's arms, poles and back for a push of strength k at phase ph, blended over the gliding pose
function pushPose(k,ph){const S=poleStroke(ph),a=mix(.35,-1.35,S.s);
 return{arms:[[mix(-.75,a,k),.18],[mix(-.75,a,k),.18]],poleFwd:k*mix(-.45,.75,S.s),poleUp:k*S.lift,lean:.32+k*.22*S.pull};}
function ring(c,r,col,e=1.6,n=28,cast=false){for(let i=0;i<n;i++){const a=i/n*Math.PI*2;W.box([c[0]+Math.cos(a)*r,c[1],c[2]+Math.sin(a)*r],[.07,.035,2*Math.PI*r/n*1.02],col,MAT(.8,e),rY(-a),cast);}}
function marker(p,col,e=1.4){const R=m3mul(rY(Math.PI/4),rX(Math.atan(Math.SQRT1_2)));W.box(p,[.32,.32,.32],col,MAT(.9,e),m3mul(rZ(Math.PI/4),rX(Math.PI/4)),false);}
function bang(p,col){W.box(add(p,[0,.28,0]),[.14,.42,.14],col,MAT(.9,1.8),I3,false);W.box(add(p,[0,-.08,0]),[.14,.14,.14],col,MAT(.9,1.8),I3,false);}
// ---------- structures ----------
let LIFTL=[];function liftPath(li=0){const LF=LIFTS[li],T=LIFT_TYPES[LF.type];const A=[LF.A[0],0,LF.A[1]],B=[LF.B[0],0,LF.B[1]];const dir=norm(sub(B,A)),perp=[dir[2],0,-dir[0]];const pts=[];
 pts.push(add([A[0],0,A[2]],[0,hAt(A[0],A[2])+T.end,0]));const n=Math.max(3,Math.round(len(sub(B,A))/T.span));for(let i=1;i<n;i++){const t=i/n;const x=mix(A[0],B[0],t),z=mix(A[2],B[2],t);pts.push([x,hAt(x,z)+T.cable,z]);}
 pts.push([B[0],hAt(B[0],B[2])+T.end,B[2]]);return{A,B,dir,perp,pts,T};}
function buildLift(o,li=0){const L=liftPath(li),LF=LIFTS[li],T=L.T,kind=T.kind;const{dir,perp,pts}=L;const yaw=Math.atan2(dir[0],dir[2]);
 for(let i=1;i<pts.length-1;i++){const p=pts[i];const base=hAt(p[0],p[2]);const g=new Grp([p[0],0,p[2]],rY(yaw));const h=p[1]-base;
  if(kind==='gondola'){for(const sx of[-1,1])g.beam([sx*1.1,base,0],[sx*.3,p[1]-.2,0],.24,C.yellow,MAT(.8));for(let k=1;k<4;k++)g.box([0,base+h*k/4,0],[2.2*(1-k/4)+.6,.12,.16],C.yellow,MAT(.8));
   g.box([0,p[1]+.05,0],[T.off*2+.6,.24,.3],C.dgrey,MAT(.85));g.box([0,base+.2,0],[2.8,.4,.9],C.concrete,MAT(.3));}
  else if(kind==='tbar'){g.cyl([0,(base+p[1])/2,0],[.16,h,.16],C.dgrey,MAT(.85));g.box([0,p[1]+.05,0],[T.off*2+.3,.12,.14],C.dgrey,MAT(.85));g.box([0,base+.1,0],[.45,.2,.45],C.concrete,MAT(.3));}
  else{g.box([0,(base+p[1])/2,0],[.28,h,.28],C.metal,MAT(.85));g.box([0,p[1]+.05,0],[T.off*2+.2,.16,.2],C.metal,MAT(.85));g.box([0,base+.15,0],[.6,.3,.6],C.concrete,MAT(.3));}
  if(o.golden)g.sph([0,p[1]+.3,0],[.14,.14,.14],C.warm,MAT(.5,3),I3,false);}
 for(const side of[-1,1]){const off=scl(perp,side*T.off);for(let i=0;i<pts.length-1;i++)wbeam(add(pts[i],off),add(pts[i+1],off),kind==='gondola'?.07:.05,C.black,MAT(.6));}
 // stations
 for(const[end,isBase]of[[L.A,true],[L.B,false]]){const h=hAt(end[0],end[2]);const g=new Grp([end[0],h,end[2]],rY(yaw));const back=isBase?-1:1;
  if(kind==='gondola'){g.box([0,.35,0],[5.2,.7,6.4],C.concrete,MAT(.3));for(const sx of[-1,1]){g.box([sx*2.45,2.1,0],[.3,2.8,6],LF.col,MAT(.8));g.box([sx*2.47,2.2,0],[.34,1.1,4.6],C.glass,MAT(1,o.golden?.5:0,3));}
   g.box([0,2.1,back*2.9],[4.6,2.8,.3],LF.col,MAT(.8));g.cyl([0,3.7,0],[2.9,.24,2.9],C.dgrey,MAT(.8));g.box([0,4.1,0],[5.8,.3,6.8],C.dgrey,MAT(.6));g.box([0,4.32,0],[5.4,.2,6.4],C.white,MAT(.5,0,1));
   g.box([0,4.9,back*3.1],[3.6,.9,.12],C.white,MAT(.6));g.box([0,4.9,back*3.17],[3.2,.5,.04],LF.col,MAT(.7));}
  else if(kind==='tbar'){g.box([0,.2,0],[2.2,.4,2.6],C.concrete,MAT(.3));g.cyl([0,T.end/2,0],[.22,T.end,.22],C.dgrey,MAT(.85));g.cyl([0,T.end,0],[T.off*2+.4,.12,T.off*2+.4],C.dgrey,MAT(.8));
   const hut=new Grp(g.at([2.2,0,back*.8]),rY(yaw));hut.box([0,.9,0],[1.5,1.8,1.5],C.wood,MAT(.45));hut.box([0,1.95,0],[1.9,.3,1.9],LF.col,MAT(.7));hut.box([0,2.15,0],[1.7,.15,1.7],C.white,MAT(.4,0,1));hut.box([-.76,1.1,0],[.04,.6,.8],o.golden?C.warm:C.glass,MAT(1,o.golden?1:0,3));}
  else{const w=T.off*2+1.3;g.box([0,.3,0],[w+1.3,.6,3.6],C.concrete,MAT(.3));g.cyl([0,2.4,isBase?-.3:.3],[T.off*2+.2,.16,T.off*2+.2],C.dgrey,MAT(.8));
   for(const sx of[-1,1])for(const sz of[-1,1])g.box([sx*w/2,1.4,sz*1.4],[.2,1.6,.2],C.metal,MAT(.8));
   g.box([0,2.85,0],[w+.2,.22,4],LF.col,MAT(.8));g.box([0,3.05,0],[w-.4,.2,3.4],C.white,MAT(.5,0,1));
   g.box([0,1.4,isBase?1.2:-1.2],[1.4,1.5,1.0],C.yellow,MAT(.7));g.box([0,1.6,isBase?1.71:-1.71],[1.0,.6,.04],C.glass,MAT(1,o.golden?.5:0,3));}}
 LIFTL[li]=L;return L;}
// the houses' footprints: what a driven vehicle stops at (drive.js)
const HOUSES=[];const houseHit=(x,z,r=0)=>HOUSES.some(h=>x>h[0]-r&&x<h[0]+h[2]+r&&z>h[1]-r&&z<h[1]+h[3]+r);
function house(x0,z0,w,d,y,o){// walls brick rows, windows on +x and +z faces, pitched roof ridge along x
 HOUSES.push([x0,z0,w,d]);
 const rows=5,bh=.5;const cx=x0+w/2,cz=z0+d/2;const wc=o.wall||C.wood,wc2=o.wall2||C.wood2;
 for(let r=0;r<rows;r++){const yy=y+bh/2+r*bh,c=r%2?wc:wc2;
  W.box([cx,yy,z0+.15],[w,bh,.3],c,MAT(.45));W.box([cx,yy,z0+d-.15],[w,bh,.3],c,MAT(.45));W.box([x0+.15,yy,cz],[.3,bh,d-.6],c,MAT(.45));W.box([x0+w-.15,yy,cz],[.3,bh,d-.6],c,MAT(.45));}
 const gm=MAT(1,o.glow?0.9:0.05,3),gc=o.glow?C.warm:C.glass;
 for(let i=0;i<o.winZ;i++){const x=x0+(i+.5)*w/o.winZ;W.box([x,y+1.15,z0+d-.15],[.8,.9,.34],gc,gm);W.box([x,y+.66,z0+d-.1],[1.0,.08,.42],C.white,MAT(.5));W.box([x,y+1.62,z0+d-.1],[1.0,.06,.38],C.white,MAT(.5));}
 for(let i=0;i<o.winX;i++){const z=z0+(i+.5)*d/o.winX;if(o.door===i){W.box([x0+w-.12,y+.8,z],[.36,1.6,.8],hex('#3B2414'),MAT(.6));continue;}W.box([x0+w-.15,y+1.15,z],[.34,.9,.8],gc,gm);W.box([x0+w-.1,y+.66,z],[.42,.08,1.0],C.white,MAT(.5));}
 const top=y+rows*bh,a=o.pitch||.62,half=d/2+.35,sl=half/Math.cos(a);
 for(const sd of[-1,1]){const R=rX(sd*a);const c=[cx,top+half*Math.tan(a)/2+.1,cz+sd*half/2];W.box(c,[w+.6,.22,sl],o.roof||C.roof,MAT(.7),R);
  W.box(add(c,m3v(R,[0,.17,0])),[w+.4,.14,sl-.1],C.white,MAT(.35,0,1),R);}
 for(let k=0;k<6;k++){const hh=half*Math.tan(a);const ww=(d-.2)*(1-k/6);if(ww<.3)break;for(const xx of[x0+.15,x0+w-.15])W.box([xx,top+(k+.5)*hh/6,cz],[.3,hh/6,ww],k%2?wc:wc2,MAT(.45));}
 return top;}
function buildRailway(o){const T=TRACK;
 // sleepers and rails (through the tunnels too: they're hollow, and the trains are ridden through them)
 for(let d=0;d<T.len;d+=.6){const a=trackAt(d);W.box([a.p[0],thAt(d)+.02,a.p[1]],[1.5,.2,.28],C.wood,MAT(.4),rY(Math.atan2(a.d[0],a.d[1])));}
 for(let d=0;d<T.len;d+=2){const a=trackAt(d),b=trackAt(d+2),ya=thAt(d)+.18,yb=thAt(d+2)+.18;
  for(const sd of[-1,1]){const na=[a.d[1]*sd*.5,-a.d[0]*sd*.5],nb=[b.d[1]*sd*.5,-b.d[0]*sd*.5];wbeam([a.p[0]+na[0],ya,a.p[1]+na[1]],[b.p[0]+nb[0],yb,b.p[1]+nb[1]],.11,C.metal,MAT(.9));}}
 // the tunnel mouths: brick pillars, a red arch with snow on it, and the dark inside
 for(const pt of T.portals){const a=trackAt(pt.d),g=new Grp([a.p[0],thAt(pt.d),a.p[1]],rY(Math.atan2(a.d[0],a.d[1])+(pt.into<0?Math.PI:0)));
  for(const sx of[-1,1]){for(let r=0;r<6;r++)g.box([sx*1.4,.25+r*.5,0],[.6,.5,1],r%2?C.grey:C.dgrey,MAT(.4));g.box([sx*.95,2.8,0],[.4,.4,1],C.grey,MAT(.4));}
  g.box([0,3.2,0],[3.4,.5,1],C.red,MAT(.6));g.box([0,3.5,0],[3.6,.14,1.1],C.white,MAT(.35,0,1));}
 // inside: a gravel bed, stone walls and a roof (snow on top where it shows at the mouths), a lamp every 10 m
 let lampN=0;for(let d=0;d<T.len;d+=2){if(!tunAt(d+1)||(typeof CRYSTALS!=='undefined'&&inCave(d+1)))continue;const a=trackAt(d+1),y=thAt(d+1),g=new Grp([a.p[0],y,a.p[1]],rY(Math.atan2(a.d[0],a.d[1]))),cx=(TUN_W+1.1)/2;
  g.box([0,-.25,0],[2.3,.4,2.15],C.dgrey,MAT(.2));
  for(const sx of[-1,1]){g.box([sx*cx,(TUN_H-.6)/2,0],[TUN_W-1.1,TUN_H+.6,2.15],d%4?C.grey:C.dgrey,MAT(.35));}
  g.box([0,TUN_H+TUN_ROOF/2,0],[2*TUN_W,TUN_ROOF,2.15],C.dgrey,MAT(.35));g.box([0,TUN_H+TUN_ROOF+.06,0],[2*TUN_W,.12,2.15],C.snow,MAT(.35,0,1));
  if((lampN++)%5===0){g.box([-1.06,2.3,0],[.12,.22,.4],C.warm,MAT(.5,1.6),I3,false);if(o.game)lit(g.at([-.8,2.2,0]),6);}}
 // the stations: a platform with a yellow edge, benches, lamps and a sign, and a little house behind
 STATIONS.forEach((st,si)=>{const g=new Grp([st.mid[0],st.y,st.mid[1]],rY(st.yaw)),lx=sub(g.at([1,0,0]),g.p),sx=Math.sign(lx[0]*st.side[0]+lx[2]*st.side[1]),L=st.L,py=.35;
  g.box([sx*1.6,py/2,0],[1.6,py,L-1],C.concrete,MAT(.3));g.box([sx*.9,py+.01,0],[.15,.02,L-1],C.yellow,MAT(.5));
  for(const bz of[-3.4,3.4]){g.box([sx*2.0,py+.25,bz],[.4,.08,1.4],C.wood2,MAT(.4));g.box([sx*2.22,py+.5,bz],[.08,.4,1.4],C.wood2,MAT(.4));for(const sz of[-.6,.6])g.box([sx*2.0,py+.12,bz+sz],[.36,.24,.08],C.dgrey,MAT(.8));}
  for(const lz of[-5.2,5.2]){g.cyl([sx*2.2,py+1.2,lz],[.1,2.4,.1],C.dgrey,MAT(.8));g.sph([sx*2.2,py+2.45,lz],[.34,.34,.34],C.warm,MAT(.5,o.golden?3:1.2),I3,false);if(o.game)lit(g.at([sx*2.2,py+2.2,lz]),6);}
  // the sign: a yellow board with a little red engine on both faces
  for(const sz of[-1.1,1.1])g.box([sx*1.9,py+1.3,sz],[.1,2.6,.1],C.dgrey,MAT(.8));g.box([sx*1.9,py+2.5,0],[.12,.7,2.6],C.yellow,MAT(.6));
  for(const f of[-1,1]){g.box([sx*1.9+f*.07,py+2.45,-.3],[.04,.3,.8],C.red,MAT(.6));g.box([sx*1.9+f*.07,py+2.55,.25],[.04,.45,.3],C.red,MAT(.6));}
  stationHouse(g.sub([sx*3.6,0,0],sx>0?I3:rY(Math.PI)),{wall:si%2?C.wood:C.red,wall2:si%2?C.wood2:hex('#B91C1C'),roof:st.roof,glow:o.golden});});}
// a station house in its own frame: the track side at x=-1, 6 m long along z
function stationHouse(g,o){const rows=5,bh=.5,W2=1,L2=3;
 for(let r=0;r<rows;r++){const yy=bh/2+r*bh,c=r%2?o.wall:o.wall2;
  g.box([-W2+.15,yy,0],[.3,bh,2*L2],c,MAT(.45));g.box([W2-.15,yy,0],[.3,bh,2*L2],c,MAT(.45));g.box([0,yy,-L2+.15],[2*W2-.6,bh,.3],c,MAT(.45));g.box([0,yy,L2-.15],[2*W2-.6,bh,.3],c,MAT(.45));}
 const gm=MAT(1,o.glow?0.9:0.05,3),gc=o.glow?C.warm:C.glass;
 for(const z of[-1.8,1.8]){g.box([-W2+.12,1.15,z],[.34,.9,.9],gc,gm);g.box([-W2+.08,.66,z],[.42,.08,1.1],C.white,MAT(.5));}
 g.box([-W2+.1,.8,0],[.36,1.6,.8],hex('#3B2414'),MAT(.6));
 const top=rows*bh,a=.55,half=W2+.35,sl=half/Math.cos(a),hh=half*Math.tan(a);
 for(const sd of[-1,1]){const R=rZ(-sd*a),c=[sd*half/2,top+hh/2+.1,0];g.box(c,[sl,.22,2*L2+.6],o.roof,MAT(.7),R);g.box(add(c,[0,.17,0]),[sl-.1,.14,2*L2+.4],C.white,MAT(.35,0,1),R);}
 for(let k=0;k<6;k++){const ww=(2*W2-.2)*(1-k/6);for(const zz of[-L2+.15,L2-.15])g.box([0,top+(k+.5)*hh/6,zz],[ww,hh/6,.3],k%2?o.wall:o.wall2,MAT(.45));}}
function buildVillage(o){
 const y=2.4;
 // lodge restaurant
 const top=house(52,54,7,6,y,{winZ:4,winX:3,door:1,glow:o.golden});
 W.box([57.6,top+1.6,55.6],[.55,1.8,.55],C.grey,MAT(.3));W.box([57.6,top+2.55,55.6],[.7,.15,.7],C.white,MAT(.3,0,1));
 if(!o.noSmoke)for(let i=0;i<6;i++){const s=.35+i*.17;W.sph([57.6+i*.32+Math.sin(i)*.15,top+2.9+i*.55,55.6-i*.12],[s,s*.85,s],hex('#E9EDF1'),MAT(.1,.08),I3,false);}
 // terrace
 W.box([61.4,y+.1,57],[4.4,.2,6.4],C.tan,MAT(.35));
 for(let z=54.1;z<=60.1;z+=1)W.cyl([63.45,y+.6,z],[.1,.8,.1],C.wood,MAT(.5));W.box([63.45,y+1.02,57.1],[.1,.08,6.2],C.wood,MAT(.5));
 const tables=[[60.6,55.4],[62.2,57.2],[60.6,59.0],[62.2,60.0]];const tY=y+.2;
 tables.forEach(([tx,tz],ti)=>{W.cyl([tx,tY+.32,tz],[.1,.64,.1],C.dgrey,MAT(.8));W.cyl([tx,tY+.66,tz],[.95,.06,.95],C.white,MAT(.7));
  W.cyl([tx,tY+1.2,tz],[.05,1.1,.05],C.metal,MAT(.8));W.cone([tx,tY+1.85,tz],[1.9,.42,1.9],ti%2?C.red:C.white,MAT(.6));
  const n=2+(ti%2);for(let i=0;i<n;i++){const a=i/n*Math.PI*2+ti;const px=tx+Math.sin(a)*.72,pz=tz+Math.cos(a)*.72;const yaw=a+Math.PI;
   W.box([px,tY+.39,pz],[.4,.06,.4],C.wood,MAT(.5),rY(yaw));W.box([px-Math.sin(a)*.2,tY+.6,pz-Math.cos(a)*.2],[.4,.4,.05],C.wood,MAT(.5),rY(yaw));
   figure([px,tY+.0,pz],yaw,{pose:'sit',arms:[[-1.1,.05],[-.7,.05]]});
   W.cyl([tx+Math.sin(a)*.3,tY+.72,tz+Math.cos(a)*.3],[.09,.12,.09],i%2?C.white:C.yellow,MAT(.8));W.cyl([tx+Math.sin(a+.5)*.25,tY+.7,tz+Math.cos(a+.5)*.25],[.22,.02,.22],C.white,MAT(.8));}});
 figure([61.4,tY,58.2],-Math.PI/2,{pose:'stand',jacket:C.white,pants:C.black,arms:[[-1.4,.1],[.05,.08]],head:'hair'});W.box([61.0,tY+1.0,58.25],[.5,.03,.4],C.dgrey,MAT(.8));
 // ski patrol hut
 W.box([46.5,y+.9,58.5],[3,1.8,3],C.red,MAT(.6));W.box([46.5,y+1.95,58.5],[3.4,.3,3.4],C.white,MAT(.4,0,1));
 W.box([46.5,y+1.15,60.02],[.9,.9,.05],C.white,MAT(.5));W.box([46.5,y+1.15,60.06],[.62,.18,.04],C.green,MAT(.6));W.box([46.5,y+1.15,60.06],[.18,.62,.04],C.green,MAT(.6));
 W.box([48.02,y+.7,58.5],[.05,1.3,.8],hex('#3B2414'),MAT(.6));W.box([48.02,y+1.2,57.4],[.06,.6,.8],o.golden?C.warm:C.glass,MAT(1,o.golden?1:0,3));
 snowmobile([49.2,y,59.3],Math.PI*.15);
 // magic carpet + kids
 const mc0=[36.5,0,61],mc1=[36.5,0,55.5];W.box([36.5,(hAt(36.5,61)+hAt(36.5,55.5))/2+.05,58.25],[.7,.12,5.6],C.dgrey,MAT(.5),rX(Math.atan2(hAt(36.5,55.5)-hAt(36.5,61),5.5)));
 if(!o.game){for(let i=0;i<3;i++){const z=60-i*1.6;figure([36.5,mix(hAt(36.5,61),hAt(36.5,55.5),(61-z)/5.5)+.12,z],Math.PI,{scale:.68,skis:true,pose:'stand',head:'helmet'});}
 for(let i=0;i<4;i++)W.cone([39.5+(i%2)*1.4,hAt(39.5,57)+.25,55.5+i*1.5],[.35,.5,.35],C.orange,MAT(.8));
 rider([40.2,hAt(40.2,58)+.0,58],Math.PI*.85,{scale:.68,lean:.15});rider([39,hAt(39,60.5),60.5],Math.PI*1.1,{scale:.68,lean:.1});
 figure([41.4,hAt(41.4,59.4),59.4],-Math.PI*.6,{jacket:C.red,pants:C.black,skis:true,head:'beanie',beanie:C.red,arms:[[-1.3,.2],[.05,.08]]});}
 // lamp posts
 for(const[lx,lz]of[[50,52],[51,61],[44,55],[58,52.5]]){W.cyl([lx,y+1.1,lz],[.1,2.2,.1],C.dgrey,MAT(.8));W.sph([lx,y+2.3,lz],[.32,.32,.32],C.warm,MAT(.6,o.golden?3:0.3),I3,false);if(o.game)lit([lx,y+2.1,lz]);}
 // flags
 for(const[fx,fz,fc]of[[50.5,54,C.red],[50.5,55.4,C.yellow],[50.5,56.8,C.azure]]){W.cyl([fx,y+1.6,fz],[.07,3.2,.07],C.metal,MAT(.8));W.box([fx+.45,y+2.85,fz],[.9,.55,.03],fc,MAT(.6),rY(Math.PI/2));}
 // pond skaters + benches
 const PY=surfAt(25.5,59.5);for(let i=0;i<4;i++){const a=i*1.7;figure([26+Math.cos(a)*1.8,PY,59.5+Math.sin(a)*1.6],a+Math.PI/2,{arms:[[-.3,.9],[-.3,.9]],lean:.2,head:'beanie'});}
 W.box([26,PY+.4,63.2],[2,.12,.5],C.wood,MAT(.5));W.box([26,PY+.7,63.45],[2,.5,.08],C.wood,MAT(.5));figure([25.6,PY,63.1],Math.PI,{pose:'sit',head:'hair'});
}
// chalets and huts: [x0, z0, w, d] (trees keep clear of them)
const HUTS=[[44.5,63,4,3.5],[50,65,4.5,3.5],[64.5,65.5,4.5,3.5],[38.5,64,4,3.5],[11,67.5,4,3.2],[75,57,4.5,3.5],[-16.5,24,3.6,3]];
function snowCannon(x,z,yaw){const hy=hAt(x,z);W.cyl([x,hy+.5,z],[.12,1,.12],C.dgrey,MAT(.8));const g=new Grp([x,hy+1.1,z],m3mul(rY(yaw),rX(-.35)));
 g.cyl([0,0,0],[.75,.6,.75],C.yellow,MAT(.85),rX(Math.PI/2));g.cyl([0,0,.33],[.55,.04,.55],C.dgrey,MAT(.8),rX(Math.PI/2));
 const sr=mulberry32((x*31+z*7)|0);for(let i=0;i<50;i++){const t=sr();const p=g.at([(sr()-.5)*t*1.6,(sr()-.2)*t*1.2,.6+t*4.5]);const s=.08+t*.22;W.sph(p,[s,s,s],C.white,MAT(.1,.25),I3,false);}}
function buildExtras(o){
 const walls=[[C.wood,C.wood2],[hex('#8E2F25'),hex('#A23A2C')],[hex('#5C4A3A'),hex('#6E5945')],[C.cream,hex('#E2D6BC')]];
 HUTS.forEach(([x0,z0,w,d],i)=>{let y=1e9;for(const[a,b]of[[0,0],[w,0],[0,d],[w,d]])y=Math.min(y,surfAt(x0+a,z0+b));
  W.box([x0+w/2,y-.4,z0+d/2],[w+.2,1,d+.2],C.concrete,MAT(.3));
  house(x0,z0,w,d,y,{winZ:2,winX:2,door:i%2,glow:o.golden,wall:walls[i%4][0],wall2:walls[i%4][1],roof:i%3?C.roof:C.dgrey});});
 // a lamp and a flag in the lift's colour at each new base station
 LIFTS.forEach((l,i)=>{if(!i)return;const p=add([l.A[0],0,l.A[1]],scl(LIFTL[i].perp,2.6)),y=hAt(p[0],p[2]);
  W.cyl([p[0],y+1.6,p[2]],[.07,3.2,.07],C.metal,MAT(.8));W.box([p[0]+.45,y+2.85,p[2]],[.9,.55,.03],l.col,MAT(.6),rY(Math.PI/2));
  const q=add(p,scl(LIFTL[i].dir,-2)),yq=hAt(q[0],q[2]);W.cyl([q[0],yq+1.1,q[2]],[.1,2.2,.1],C.dgrey,MAT(.8));W.sph([q[0],yq+2.3,q[2]],[.32,.32,.32],C.warm,MAT(.6,o.golden?3:0.3),I3,false);lit([q[0],yq+2.1,q[2]]);});
 for(const[lx,lz]of[[45,66],[55,68],[62,62],[68,58],[42,52]]){const y=hAt(lx,lz);W.cyl([lx,y+1.1,lz],[.1,2.2,.1],C.dgrey,MAT(.8));W.sph([lx,y+2.3,lz],[.32,.32,.32],C.warm,MAT(.6,o.golden?3:0.3),I3,false);lit([lx,y+2.1,lz]);}
 // lamp posts along the runs, every ~22 m and on alternate sides, for skiing at night
 PISTES.forEach((P,pi)=>{let acc=11+pi*3,side=pi%2?1:-1;for(let k=0;k<P.s.length-1;k++){const a=P.s[k],b=P.s[k+1],sl=Math.hypot(b[0]-a[0],b[1]-a[1]);acc+=sl;if(acc<22||k<1)continue;acc=0;side=-side;
  const d=[(b[0]-a[0])/sl,0,(b[1]-a[1])/sl],n=[d[2],0,-d[0]],x=a[0]+n[0]*side*(P.w+1.5),z=a[1]+n[2]*side*(P.w+1.5);if(!inFine(Math.floor(x),Math.floor(z)))continue;
  const y=hAt(x,z),g=new Grp([x,y,z],rY(Math.atan2(-n[0]*side,-n[2]*side)));g.cyl([0,1.5,0],[.09,3,.09],C.dgrey,MAT(.8));g.box([0,2.95,.35],[.08,.08,.8],C.dgrey,MAT(.8));g.box([0,2.85,.75],[.3,.14,.3],C.warm,MAT(.6,o.golden?3:0.3),I3,false);lit(g.at([0,2.4,1.4]),6);}});
 // trail-map boards beside each base station: a title bar in the lift's colour, a stripe per run from its top
 LIFTS.forEach((l,li)=>{const L=LIFTL[li];const p=add(add([l.A[0],0,l.A[1]],scl(L.perp,-3.2)),scl(L.dir,-1.5)),y=hAt(p[0],p[2]);const g=new Grp([p[0],y,p[2]],rY(Math.atan2(L.dir[0],L.dir[2])+Math.PI));
  for(const sx of[-1,1])g.box([sx*1.05,.9,0],[.12,1.8,.12],C.wood,MAT(.5));g.box([0,1.75,0],[2.4,1.5,.1],hex('#F8FAFC'),MAT(.5));g.box([0,2.38,.06],[2.4,.26,.04],l.col,MAT(.7));
  const runs=PISTES.filter(P=>P.lift===li||(P.also||[]).includes(li)).concat(OFFPS.filter(O=>O.lift===li).map(O=>({col:C.orange})));
  runs.forEach((P,k)=>g.box([0,2.08-k*.2,.06],[1.9,.11,.03],P.col,MAT(.7)));});
 // snow cannons along the runs
 for(const[pi,t,side]of[[0,.45,1],[3,.55,-1],[4,.5,1],[5,.4,-1],[7,.6,1],[8,.35,-1]]){const P=PISTES[pi],k=Math.floor(t*(P.s.length-2)),a=P.s[k],b=P.s[k+1];const d=norm([b[0]-a[0],0,b[1]-a[1]]),n=[d[2],0,-d[0]];
  const x=a[0]+n[0]*side*(P.w+1.2),z=a[1]+n[2]*side*(P.w+1.2);snowCannon(x,z,Math.atan2(-n[0]*side,-n[2]*side));}
}
function snowmobile(p,yaw){const g=new Grp(p,rY(yaw));g.box([0,.35,0],[.75,.38,1.5],C.red,MAT(.9));g.box([0,.62,-.2],[.5,.14,.8],C.black,MAT(.6));
 g.box([0,.7,.45],[.6,.3,.06],C.glass,MAT(1,0,3),rX(-.6));g.box([0,.12,-.3],[.6,.24,1.1],C.dgrey,MAT(.4));
 for(const sx of[-1,1]){g.box([sx*.42,.04,.75],[.12,.05,.9],C.black,MAT(.8));}g.box([0,.9,.2],[.7,.06,.06],C.dgrey,MAT(.8));}
function buildSummit(o){const h=surfAt(17.5,17.5);const y=h;
 // panorama restaurant
 const x0=10.5,z0=10.5,w=5.5,d=4.5;W.box([x0+w/2,y+.15,z0+d/2],[w,.3,d],C.concrete,MAT(.3));
 for(let r=0;r<4;r++){const yy=y+.3+.25+r*.5;W.box([x0+w/2,yy,z0+.15],[w,.5,.3],C.concrete,MAT(.35));W.box([x0+.15,yy,z0+d/2],[.3,.5,d],C.concrete,MAT(.35));}
 W.box([x0+w/2,y+1.3,z0+d-.15],[w-.2,2.0,.25],o.golden?C.warm:C.glass,MAT(1,o.golden?.9:0,3));W.box([x0+w-.15,y+1.3,z0+d/2],[.25,2.0,d-.2],o.golden?C.warm:C.glass,MAT(1,o.golden?.9:0,3));
 for(let i=0;i<=4;i++){W.box([x0+w*i/4,y+1.3,z0+d-.12],[.1,2.0,.3],C.dgrey,MAT(.8));}
 W.box([x0+w/2,y+2.42,z0+d/2],[w+.6,.25,d+.6],C.dgrey,MAT(.6));W.box([x0+w/2,y+2.65,z0+d/2],[w+.3,.25,d+.3],C.white,MAT(.35,0,1));
 // deck & viewers
 W.box([18.6,y+.15,13.3],[3.2,.3,4.4],C.tan,MAT(.35));for(let z=11.3;z<=15.4;z+=.8)W.cyl([20.1,y+.65,z],[.08,.7,.08],C.metal,MAT(.8));W.box([20.1,y+1.0,13.3],[.08,.08,4.2],C.metal,MAT(.8));
 figure([19.3,y+.3,12.3],Math.PI*.4,{head:'beanie',arms:[[-1.5,.1],[.05,.08]]});figure([19.4,y+.3,13.6],Math.PI*.3,{head:'hair'});figure([18.6,y+.3,14.6],Math.PI*.35,{head:'helmet',skis:false});
 W.cyl([19.6,y+.7,15.2],[.12,.8,.12],C.dgrey,MAT(.8));W.box([19.6,y+1.2,15.2],[.3,.22,.45],C.yellow,MAT(.8),rY(.7));
 W.cyl([13,y+2.8+1.5,12],[.07,3,.07],C.metal,MAT(.8));W.box([13.5,y+5.4,12],[1,.6,.03],C.red,MAT(.6),rY(Math.PI/2));
 // piste signs at top
 PISTES.forEach((p,i)=>{const s=p.s[1];const hh=hAt(s[0],s[1]);W.cyl([s[0]+1.6,hh+.6,s[1]-1.6],[.08,1.2,.08],C.dgrey,MAT(.8));W.box([s[0]+1.6,hh+1.25,s[1]-1.6],[.7,.4,.05],p.col,MAT(.8),rY(Math.PI/4));});
 // standing skiers at top
 rider([21,hAt(21,20.5),20.5],Math.PI*.3,{lean:0,arms:[[-.3,.15],[-.3,.15]]});rider([22.2,hAt(22.2,19.6),19.6],Math.PI*.2,{lean:0});
}
function buildMarkers(){PISTES.forEach(p=>{for(let k=2;k<p.s.length-1;k+=2){const a=p.s[k],b=p.s[k+1];const d=norm([b[0]-a[0],0,b[1]-a[1]]);const n=[d[2],0,-d[0]];
 for(const sd of[-1,1]){const x=a[0]+n[0]*sd*(p.w+.4),z=a[1]+n[2]*sd*(p.w+.4);if(!inFine(Math.floor(x),Math.floor(z)))continue;const h=hAt(x,z);W.cyl([x,h+.7,z],[.09,1.4,.09],p.col,MAT(.8));W.cyl([x,h+1.2,z],[.11,.25,.11],C.orange,MAT(.9));}}});}
function buildSkiers(){const out=[];
 const cnt=[14,12,7];PISTES.forEach((p,pi)=>{for(let i=0;i<cnt[pi];i++){const t=0.06+0.9*rnd();const s=pisteAt(pi,t);const nn=[s.d[2],0,-s.d[0]];const off=rr(-.7,.7)*p.w;
  const x=s.p[0]+nn[0]*off,z=s.p[1]+nn[2]*off;{const HS=heroSkier();if(Math.hypot(x-HS.p[0],z-HS.p[2])<3)continue;}const yaw=Math.atan2(s.d[0],s.d[2])+rr(-.6,.6);
  if(rnd()<.2)figure([x,hAt(x,z),z],yaw-Math.PI/2,{pose:'stand',board:pick(SKIC),spread:.08,arms:[[-.2,.9],[-.2,.9]],lean:.1,head:'helmet'});
  else rider([x,hAt(x,z),z],yaw,{});}});
 // snow cannon
 const sc=[26.8,0,36.4];const hy=hAt(sc[0],sc[2]);W.cyl([sc[0],hy+.5,sc[2]],[.12,1,.12],C.dgrey,MAT(.8));const g=new Grp([sc[0],hy+1.1,sc[2]],m3mul(rY(-2.4),rX(-.35)));
 g.cyl([0,0,0],[.75,.6,.75],C.yellow,MAT(.85),rX(Math.PI/2));g.cyl([0,0,.33],[.55,.04,.55],C.dgrey,MAT(.8),rX(Math.PI/2));
 const sr=mulberry32(5);for(let i=0;i<70;i++){const t=sr();const p=g.at([(sr()-.5)*t*1.6,(sr()-.2)*t*1.2,.6+t*4.5]);const s=.08+t*.22;W.sph(p,[s,s,s],C.white,MAT(.1,.25),I3,false);}
 // lift queue
 const L=liftPath();const qb=add(L.A,scl(L.dir,-3.2));const yaw=Math.atan2(L.dir[0],L.dir[2]);
 for(let i=0;i<10;i++){const r=i%2,c=Math.floor(i/2);const p=add(qb,add(scl(L.perp,(r-.5)*.9),scl(L.dir,-c*1.25)));rider([p[0],hAt(p[0],p[2]),p[2]],yaw,{lean:0,arms:[[-.35,.15],[-.35,.15]]});}
 for(let c=0;c<6;c++)for(const sd of[-1,1]){const p=add(qb,add(scl(L.perp,sd*1.0),scl(L.dir,-c*1.2+.5)));W.cyl([p[0],hAt(p[0],p[2])+.4,p[2]],[.07,.8,.07],C.dgrey,MAT(.8));}
 return out;}
function flatSpot(x0,x1,z0,z1){let best=null;for(let x=x0;x<x1;x++)for(let z=z0;z<z1;z++){let mn=1e9,mx=-1e9,ok=true;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const c=cellAt(x+i,z+j);if(c.t!=='snow'||c.steep)ok=false;const h=surfAt(x+i+.5,z+j+.5);mn=Math.min(mn,h);mx=Math.max(mx,h);}
 if(!ok)continue;const v=mx-mn+0.02*Math.hypot(x-48,z-18);if(!best||v<best.v)best={v,x,z};}return[best.x+.5,best.z+.5,hAt(best.x+.5,best.z+.5)];}
const RS=flatSpot(40,57,10,26);
function buildTracks(){
 const tracks=[[43,7,0],[47,6,1.3],[51,8,2.1]];
 for(const[x0,z0,ph]of tracks){for(let t=0;t<1;t+=0.012){const x=x0+t*9+Math.sin(t*20+ph)*1.3,z=z0+t*17;const dx=9+Math.cos(t*20+ph)*26,dz=17;const yaw=Math.atan2(dx,dz);
  W.box([x,hAt(x,z)+.02,z],[.22,.04,.36],hex('#C7D5E4'),MAT(.2),rY(yaw),false);}}}
function buildOffpiste(o){
 // powder tracks
 const tracks=[[43,7,0],[47,6,1.3],[51,8,2.1]];
 for(const[x0,z0,ph]of tracks){for(let t=0;t<1;t+=0.012){const x=x0+t*9+Math.sin(t*20+ph)*1.3,z=z0+t*17;const dx=9+Math.cos(t*20+ph)*26,dz=17;const yaw=Math.atan2(dx,dz);
  W.box([x,hAt(x,z)+.02,z],[.22,.04,.36],hex('#C7D5E4'),MAT(.2),rY(yaw),false);}}
 // freeriders
 const fr=[[50.3,22.5,.4],[44.6,13.5,-.5]];for(const[x,z,y]of fr){rider([x,hAt(x,z),z],y+.6,{lean:.35,jacket:pick(JACK)});const sr=mulberry32(x*10|0);for(let i=0;i<26;i++){const s=.08+sr()*.18;W.sph([x-1+sr()*1.0,hAt(x,z)+.15+sr()*.9,z-.6-sr()*.9],[s,s,s],C.white,MAT(.1,.2),I3,false);}}
 // rescue: fallen skier
 const fx=RS[0],fz=RS[1],fh=RS[2];
 figure([fx,fh+.2,fz],.9,{R:rX(-Math.PI/2),jacket:hex('#FACC15'),pants:C.black,head:'helmet',arms:[[-2.6,.3],[-.2,.6]]});
 W.box([fx+1.3,fh+.03,fz+.6],[.09,.03,1.3],C.yellow,MAT(.95),rY(.4));W.box([fx-.8,fh+.03,fz+1.4],[.09,.03,1.3],C.yellow,MAT(.95),rY(-.9));
 wbeam([fx+.6,fh+1.1,fz-1.1],[fx+.7,fh,fz-1.0],.035,C.dgrey,MAT(.9),'cyl');
 figure([fx+1.0,fh,fz+.6],-2.3,{pose:'kneel',jacket:C.red,pants:C.black,cross:true,head:'helmet',helmet:C.red,arms:[[-1.0,.1],[-.9,.1]]});
 // akja + snowmobile
 const ag=new Grp([fx+2.1,fh,fz+1.4],rY(.5));ag.box([0,.15,0],[.7,.3,1.8],C.orange,MAT(.9));ag.box([0,.32,0],[.55,.06,1.6],hex('#C2410C'),MAT(.6));
 snowmobile([fx+3.6,fh,fz+2.6],-2.5);
 if(o.coop){ring([fx,fh+.12,fz],1.7,C.orange,2.2,36);bang([fx,fh+2.4,fz],C.orange);
  // arriving co-op players
  const pl=[[fx-2.4,fz-2.2,C.azure,.75],[fx+2.2,fz-2.6,hex('#E879F9'),-0.4]];
  pl.forEach(([x,z,c,y],i)=>{rider([x,hAt(x,z),z],y,{lean:.25,jacket:c,stripe:C.white,backpack:i?C.red:C.orange});ring([x,hAt(x,z)+.12,z],.8,c,2.0,22);marker([x,hAt(x,z)+2.2,z],c);SC.tags.push({id:'p'+(i+2),p:[x,hAt(x,z)+2.6,z]});});
  SC.tags.push({id:'help',p:[fx,fh+3.2,fz]});}}
function clouds(){for(const[cx,cy,cz,s]of[[38,33,8,1],[-6,30,30,.85]]){const r=mulberry32(cx|0);for(let i=0;i<10;i++){const sz=(1.6+r()*2.2)*s;W.sph([cx+(r()-.5)*7*s,cy+(r()-.3)*1.5*s,cz+(r()-.5)*4*s],[sz*1.4,sz,sz*1.3],C.white,MAT(.05,.15),I3,false);}}}
function snowfall(n,box,k=1){const r=mulberry32(99);for(let i=0;i<n;i++){const x=box[0]+r()*(box[3]-box[0]),z=box[2]+r()*(box[5]-box[2]);const y=box[1]+r()*(box[4]-box[1]);const s=(.06+r()*.08)*k;W.box([x,y,z],[s,s,s],C.white,MAT(.2,.6),m3mul(rY(r()*3),rX(r()*3)),false);}}
function buildWorld(o){rnd=mulberry32(11);HOUSES.length=0;
 buildTerrain(o);buildTrees();buildMarkers();const L=LIFTS.map((_,i)=>buildLift(o,i))[0];buildVillage(o);buildSummit(o);if(o.game)buildRailway(o);if(o.game){buildTracks();buildExtras(o);if(typeof TROLL!=='undefined'){TROLL.build(o);CRYSTALS.build(o);SKYISLE.build(o);}}else{buildSkiers();buildOffpiste(o);}
 SC.mesh=TM;if(o.clouds)clouds();if(o.snow)snowfall(o.snow,o.snowBox||[0,4,0,N,34,N],o.snowSize||1);return L;}
// hero NPC on the red piste
function heroSkier(t=0.5){const s=pisteAt(0,t);const nn=[s.d[2],0,-s.d[0]];const x=s.p[0]+nn[0]*.4,z=s.p[1]+nn[2]*.4;const yaw=Math.atan2(s.d[0],s.d[2])+.25;return{p:[x,hAt(x,z),z],yaw,fwd:[Math.sin(yaw),0,Math.cos(yaw)]};}

'use strict';
const LOOKS={
 day:{sun:norm([-0.38,0.66,0.6]),sunCol:[2.55,2.45,2.25],skyTop:lin(hex('#6FA8E0')),skyHor:lin(hex('#DCEAF5')),ground:lin(hex('#D5DEE8')),amb:0.78,
  bgTop:lin(hex('#9CC4E6')),bgBot:lin(hex('#EDF3F8')),exposure:0.8,sat:1.16,con:1.07,bloomThr:1.25,bloom:0.22,ao:0.9,vig:0.35},
 golden:{sun:norm([-0.72,0.42,0.55]),sunCol:[2.9,1.65,0.85],skyTop:lin(hex('#6D7FC4')),skyHor:lin(hex('#F6B285')),ground:lin(hex('#E3C2B8')),amb:0.7,
  bgTop:lin(hex('#6E7BC0')),bgBot:lin(hex('#F7C59B')),exposure:0.95,sat:1.12,con:1.08,bloomThr:0.9,bloom:0.4,ao:0.9,vig:0.45,glow:1,tint:[1.04,0.98,0.96]},
 storm:{sun:norm([-0.35,0.75,0.55]),sunCol:[1.6,1.65,1.75],skyTop:lin(hex('#8EA6BF')),skyHor:lin(hex('#D8E0E8')),ground:lin(hex('#D9E0E7')),amb:1.0,
  bgTop:lin(hex('#9AAABB')),bgBot:lin(hex('#E3E8ED')),exposure:0.88,sat:1.1,con:1.05,bloomThr:1.2,bloom:0.3,ao:0.95,vig:0.4,glow:0.4},
};
const ISO=(L,col)=>Object.assign({},L,{fog:0.011,fogStart:428,fogCol:lin(hex(col))});
const BIG={min:[-24,-4,-24],max:[92,40,92]};
function fitOrtho(dir,bmin,bmax,asp,margin=1.05,shiftY=0){const t=scl(add(bmin,bmax),.5);const v=lookAt(add(t,norm(dir)),t,[0,1,0]);
 let a=[1e9,1e9],b=[-1e9,-1e9];for(let i=0;i<8;i++){const p=[i&1?bmax[0]:bmin[0],i&2?bmax[1]:bmin[1],i&4?bmax[2]:bmin[2]];const q=m4p(v,p);a=[Math.min(a[0],q[0]),Math.min(a[1],q[1])];b=[Math.max(b[0],q[0]),Math.max(b[1],q[1])];}
 const R=[v[0],v[4],v[8]],U=[v[1],v[5],v[9]];const hh=Math.max((b[1]-a[1])/2,(b[0]-a[0])/2/asp)*margin;
 const target=add(t,add(scl(R,(a[0]+b[0])/2),scl(U,(a[1]+b[1])/2+shiftY*hh)));return{type:'ortho',dir,target,halfH:hh};}
const ISL=[[0,-3,0],[64,30,64]];
function dollyCam(target,dir,fov,halfH){const d=halfH/Math.tan(fov*Math.PI/360);const pos=add(target,scl(norm(dir),d));return{type:'persp',pos,target,fov,near:Math.max(0.05,d-300),far:d+400};}
function fpsRig(H,eye,fwd,right,down){const jc=hex('#F97316'),gl=hex('#1F2937');
 for(const sx of[-1,1]){const hand=add(eye,add(scl(fwd,.72),add(scl(right,sx*.36),scl(down,.33))));const elbow=add(eye,add(scl(fwd,.2),add(scl(right,sx*.46),scl(down,.62))));
  wbeam(add(hand,scl(fwd,-.16)),add(hand,scl(fwd,-.34)),.13,jc,MAT(.6));W.box(add(hand,scl(fwd,-.06)),[.12,.13,.17],gl,MAT(.6),rY(H.yaw));
  const tip=add(H.p,add(scl(right,sx*.62),scl(fwd,-.15)));wbeam(add(hand,[0,.05,0]),tip,.04,C.dgrey,MAT(.95),'cyl');W.cyl(add(tip,[0,.12,0]),[.22,.03,.22],C.black,MAT(.8));}
 for(const sx of[-1,1]){const g=new Grp(add(H.p,scl(right,sx*.13)),rY(H.yaw));g.box([0,.015,.9],[.1,.03,2.5],hex('#E11D48'),MAT(.95));g.box([0,.06,2.2],[.1,.03,.16],hex('#E11D48'),MAT(.95),rX(-.5));g.box([0,.05,.9],[.04,.012,.8],C.white,MAT(.9));}
 const sr=mulberry32(4);for(let i=0;i<60;i++){const p=add(H.p,add(scl(fwd,1.2+sr()*2.2),add(scl(right,(sr()-.5)*2.6),[0,.05+sr()*.4,0])));const s=.03+sr()*.06;W.sph(p,[s,s,s],C.white,MAT(.1,.3),I3,false);}}
const SCENES={
 overview(o){buildWorld({clouds:true,snow:700});return{cam:fitOrtho([1,1.0,1],ISL[0],ISL[1],o.w/o.h,0.88,-0.07),look:ISO(LOOKS.day,'#D3E3F0'),shadowBox:BIG,shadowRes:6144,dof:{mode:0,y:0.46,w:0.11,r:9*o.w/1920}};},
 tablet(o){buildWorld({clouds:true,snow:700});return{cam:fitOrtho([1,1.0,1],ISL[0],ISL[1],o.w/o.h,0.88,-0.07),look:ISO(LOOKS.day,'#D3E3F0'),shadowBox:BIG,shadowRes:6144,dof:{mode:0,y:0.47,w:0.12,r:8*o.w/1366}};},
 wide(o){buildWorld({clouds:true,snow:700});const c=fitOrtho([1,1.0,1],ISL[0],ISL[1],o.w/o.h,1.0,-0.2);c.halfH*=0.72;return{cam:c,look:ISO(LOOKS.day,'#D3E3F0'),shadowBox:BIG,shadowRes:6144,dof:{mode:0,y:0.46,w:0.1,r:9*o.w/2520}};},
 phone(o){buildWorld({clouds:false,snow:500});return{cam:{type:'ortho',dir:[1,1,1],target:[37,9,36],halfH:23},look:ISO(LOOKS.day,'#D3E3F0'),shadowBox:BIG,shadowRes:6144,dof:{mode:0,y:0.45,w:0.08,r:7*o.w/720}};},
 golden(o){buildWorld({golden:true,clouds:false,snow:300});return{cam:{type:'ortho',dir:[1,1,1],target:[45,5,46],halfH:14},look:ISO(LOOKS.golden,'#E7B8A6'),dof:{mode:0,y:0.42,w:0.12,r:10*o.w/1920},aoRad:0.45};},
 lodge(o){buildWorld({noSmoke:false});return{cam:{type:'ortho',dir:[1,1.05,1],target:[50.5,3.4,53],halfH:8.6},look:ISO(LOOKS.day,'#D3E3F0'),dof:{mode:0,y:0.34,w:0.13,r:11*o.w/1920},aoRad:0.35};},
 rescue(o){buildWorld({coop:true,snow:1800,snowSize:.5,snowBox:[RS[0]-10,RS[2],RS[1]-10,RS[0]+10,RS[2]+14,RS[1]+10]});return{cam:{type:'ortho',dir:[1,1.1,1],target:[RS[0]+.4,RS[2]+.6,RS[1]+.2],halfH:5.2},look:ISO(LOOKS.storm,'#D5DCE3'),dof:{mode:0,y:0.48,w:0.08,r:11*o.w/1920},aoRad:0.35};},
 zoom(o){const H=heroSkier();const f=o.frame;const outer=f>=3;buildWorld({outer,snow:f<=2?600:0});
  const back=scl(H.fwd,-1);const tgt=add(H.p,[0,.8,0]);
  if(f<4){rider(H.p,H.yaw,{jacket:hex('#F97316'),stripe:C.white,helmet:C.white,lean:.32});if(f<=3)ring([H.p[0],H.p[1]+.1,H.p[2]],f===1?1.6:.9,C.azure,f===1?3.5:2.4,30);if(f<=2)marker([H.p[0],H.p[1]+(f===1?3.2:2.3),H.p[2]],C.azure,2.0);SC.tags.push({id:'hero',p:add(H.p,[0,f===1?3.6:2.6,0])});}
  const iso=norm([1,1,1]);
  if(f===1)return{cam:dollyCam(add(tgt,[0,-.3,0]),iso,3,15),look:LOOKS.day,dof:{mode:0,y:0.5,w:0.1,r:8*o.w/1920}};
  if(f===2)return{cam:dollyCam(tgt,norm(add(scl(iso,.35),scl(norm(add(back,[0,.55,0])),.65))),26,5.2),look:LOOKS.day,dof:{mode:0,y:0.5,w:0.12,r:6*o.w/1920}};
  if(f===3){const c=dollyCam(add(tgt,scl(H.fwd,1.0)),norm(add(back,[0,.5,0])),55,1.7);return{cam:c,look:Object.assign({},LOOKS.day,{fog:0.004}),dof:{mode:1,z:len(sub(c.pos,c.target)),range:35,r:5*o.w/1920},shadowBox:{min:[-2,-4,-2],max:[66,42,66]}};}
  return SCENES.fps(o,H,true);},
 fps(o,H,built){H=H||heroSkier();if(!built)buildWorld({outer:true});
  const right=norm(cross(H.fwd,[0,1,0])),pitch=-.36;const fwdD=norm([H.fwd[0]*Math.cos(pitch),Math.sin(pitch),H.fwd[2]*Math.cos(pitch)]);const down=norm(cross(fwdD,right));
  const eye=add(H.p,add([0,1.12,0],scl(H.fwd,.3)));fpsRig(H,eye,fwdD,right,scl(down,1));
  // others ahead
  const ahead=[[4,1.2,-.4],[7.5,-1.6,.5],[11,.8,.2]];ahead.forEach(([d,s,y],i)=>{const p=add(H.p,add(scl(H.fwd,d),scl(right,s)));rider([p[0],hAt(p[0],p[2]),p[2]],H.yaw+y,{jacket:i===0?hex('#0EA5E9'):undefined,stripe:i===0?C.white:undefined,lean:.32});if(i===0){ring([p[0],hAt(p[0],p[2])+.03,p[2]],.7,C.azure,2.2,22);SC.tags.push({id:'p2',p:[p[0],hAt(p[0],p[2])+2.1,p[2]]});}});
  return{cam:{type:'persp',pos:eye,target:add(eye,fwdD),fov:64,near:0.04,far:600},look:Object.assign({},LOOKS.day,{fog:0.0055,fogCol:lin(hex('#DCE8F2'))}),dof:{mode:1,z:12,range:40,r:(o.dofr??2.5)*o.w/1920},speed:(o.speed??0.18),aoRad:0.5};}
};

'use strict';
// ===== Real-time renderer: persistent GL resources, static + dynamic instance sets =====
// TAPS: the tilt-shift blur's samples (0: none); BLOOM 0: no bloom textures read. Half precision, but the
// coordinates in full (an iPad's GPU runs half precision at about twice the rate).
const FS_FINAL_RT=`#version 300 es
#ifndef TAPS
#define TAPS 24
#endif
#ifndef BLOOM
#define BLOOM 1
#endif
precision mediump float;uniform sampler2D uComp,uB1,uB2,uPosT;uniform highp vec2 uRes;
uniform float uFY,uFW,uTiltR,uTiltAmt,uFZ,uFR,uDepthR,uDepthAmt,uBloom,uExp,uSat,uCon,uVig,uGrain,uSpeed,uTime,uFade;uniform vec3 uTint;out vec4 o;
highp float hash2(highp vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 T(highp vec2 uv){
#if BLOOM
 return texture(uComp,uv).rgb+texture(uB1,uv).rgb*uBloom+texture(uB2,uv).rgb*uBloom*1.4;
#else
 return texture(uComp,uv).rgb;
#endif
}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.);}
void main(){highp vec2 uv=gl_FragCoord.xy/uRes;highp vec2 px=1./uRes;vec3 c=T(uv);
#if TAPS>0
 float c1=uTiltR*smoothstep(uFW,uFW+0.33,abs(uv.y-uFY))*uTiltAmt,c2=0.;
 if(uDepthAmt>0.){highp vec4 P=texture(uPosT,uv);highp float z=P.w==0.?1e4:-P.z;c2=uDepthR*clamp(abs(z-uFZ)/uFR,0.,1.)*uDepthAmt;}
 float coc=max(c1,c2),ws=1.-smoothstep(0.6,2.5,coc);c*=ws;
 if(coc>0.6){float rot=hash2(gl_FragCoord.xy)*6.28;for(int i=0;i<TAPS;i++){float r=sqrt((float(i)+0.5)/float(TAPS));float th=float(i)*2.39996+rot;c+=T(uv+vec2(cos(th),sin(th))*r*coc*px);ws+=1.;}}
 c/=ws;
#endif
 if(uSpeed>0.001){vec2 dir=uv-vec2(0.5,0.45);float s=dot(dir,dir)*uSpeed;vec3 acc=c;for(int i=1;i<8;i++)acc+=T(uv-dir*s*float(i)*0.07);c=mix(c,acc/8.,smoothstep(0.03,0.25,length(dir)));}
 c*=uExp*uTint;c=aces(c);float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,uSat);c=clamp((c-0.5)*uCon+0.5,0.,1.);
 vec2 vd=(uv-.5)*vec2(uRes.x/uRes.y,1.)*0.9;c*=1.-uVig*dot(vd,vd);c=pow(c,vec3(1./2.2));c+=(hash2(gl_FragCoord.xy+uTime)-0.5)*uGrain;c*=uFade;o=vec4(c,1.);}`;
const TYPES=['box','cyl','cone','sph','stud'];
// culling: fieldkit/gfx/cull.js's extractPlanes and sphereVisible (app.js hands them over before the game starts)
const CULL={planes:null,visible:null};
const planesOf=(m,P)=>CULL.planes(m,P),sphereIn=(P,c,r)=>CULL.visible(P,c[0],c[1],c[2],r);
// Far trees as flat pictures: one quad per tree, turned to the camera, from a sheet baked once from the real
// pieces (columns: four heights to look from, rows: the two greens; colour in one texture, the surface's direction
// across, up and towards the eye in the other), lit by the same sun, sky and fog as the pieces.
const BB_EL=[0,22,44,66].map(d=>d*Math.PI/180);
const FS_BAKE=`#version 300 es
precision highp float;
in vec3 vW,vN,vL,vH,vC,vM,vR0,vR1,vR2,vV;uniform vec3 uBR,uBU,uBF;
layout(location=0) out vec4 oA;layout(location=1) out vec4 oN;
void main(){vec3 N=normalize(vN);oA=vec4(vC,1.);oN=vec4(vec3(dot(N,uBR),dot(N,uBU),dot(N,uBF))*.5+.5,1.);}`;
const VS_BB=`#version 300 es
precision highp float;
layout(location=0) in vec2 aQ;layout(location=1) in vec4 iT;layout(location=2) in float iV;
uniform mat4 uVP,uView;uniform vec3 uCamPos;uniform vec3 uBox;
out highp vec3 vW;out vec3 vR,vU,vF;out highp vec3 vV;out vec2 vUV;
void main(){vec3 b=iT.xyz;float s=iT.w;vec3 d=uCamPos-b;float h=length(d.xz);vec3 F=normalize(d);
 vec3 R=h>1e-4?vec3(d.z,0.,-d.x)/h:vec3(1.,0.,0.);vec3 U=cross(F,R);
 float e=asin(clamp(F.y,0.,1.));float k=clamp(floor(e/${(22*Math.PI/180).toFixed(5)}+.5),0.,3.);
 vec3 w=b+R*(aQ.x*uBox.x*s)+U*(mix(uBox.y,uBox.z,aQ.y)*s);
 vUV=vec2((k+aQ.x*.5+.5)*.25,(iV+aQ.y)*.5);vR=R;vU=U;vF=F;vW=w;vV=(uView*vec4(w,1)).xyz;gl_Position=uVP*vec4(w,1);}`;
const FS_BB=`#version 300 es
#ifndef PCF
#define PCF 2
#endif
#ifndef GBUF
#define GBUF 3
#endif
${PREC}precision highp sampler2DShadow;
in highp vec3 vW;in vec3 vR,vU,vF;in highp vec3 vV;in vec2 vUV;
uniform sampler2D uAlb,uNrm;uniform sampler2DShadow uShadow;uniform highp mat4 uLightVP,uView;uniform float uTexel,uAmb,uFog,uFogStart;uniform highp vec3 uCamPos;uniform vec3 uFogCol;
layout(location=0) out vec4 oCol;
#if GBUF==3
layout(location=1) out vec4 oPos;layout(location=2) out vec4 oNor;
#endif
${SKYFN}${GRADE}
void main(){vec4 a=texture(uAlb,vUV);if(a.a<.5)discard;vec3 n=texture(uNrm,vUV).xyz*2.-1.;vec3 N=normalize(n.x*vR+n.y*vU+n.z*vF);
 vec3 alb=pow(a.rgb,vec3(2.2));float ndl=max(dot(N,uSun),0.);float sh=1.;
#if PCF>=0
 if(ndl>0.){vec4 lp=uLightVP*vec4(vW+N*0.06,1.);vec3 p=lp.xyz/lp.w*.5+.5;if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.&&p.z<1.)sh=texture(uShadow,vec3(p.xy,p.z-0.0015));}
#endif
 vec3 hemi=mix(uGround,uSkyTop,N.y*.5+.5);float wrap=max((dot(N,uSun)+0.25)/1.25,0.);
 vec3 col=alb*hemi*uAmb+alb*uSunCol*mix(ndl,wrap,0.25)*sh;
 if(uFog>0.){float d=max(length(vW-uCamPos)-uFogStart,0.);col=mix(col,uFogCol,1.-exp(-d*uFog));}
#if DIRECT
 oCol=vec4(grade(col),1.);
#else
 oCol=vec4(col,1.);
#endif
#if GBUF==3
 oPos=vec4(vV,1.);oNor=vec4(normalize(mat3(uView)*N),1.);
#endif
}`;
class RT{
 constructor(canvas){this.c=canvas;const gl=this.gl=canvas.getContext('webgl2',{antialias:false,powerPreference:'high-performance'});
  if(!gl)throw new Error('This browser has no WebGL2 support.');
  this.f32=!!gl.getExtension('EXT_color_buffer_float');if(!this.f32&&!gl.getExtension('EXT_color_buffer_half_float'))throw new Error('This GPU cannot render to float textures.');gl.getExtension('OES_texture_float_linear');
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
  const prog=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
   const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name.replace('[0]','')]=gl.getUniformLocation(p,a.name);}return{p,u};};
  // the post passes in half precision (the coordinates in full), as an iPad's GPU runs it at about twice the rate
  const mp=f=>f.replace('precision highp float;','precision mediump float;').replace('uniform vec2 uRes','uniform highp vec2 uRes').replace('vec2 uv=gl_FragCoord','highp vec2 uv=gl_FragCoord');
  this.P={depth:prog(VS_SCENE,FS_DEPTH),ao:prog(VS_FS,FS_SSAO),comp:prog(VS_FS,mp(FS_COMP)),bright:prog(VS_FS,mp(FS_BRIGHT)),blur:prog(VS_FS,mp(FS_BLUR))};
  // shader variants by #defines, compiled the first time a quality level needs one: what a level turns off costs nothing
  const vars=new Map();this.variant=(v,f,defs)=>{const k=f+'\n'+defs;if(!vars.has(k))vars.set(k,prog(v,f.replace('#version 300 es\n','#version 300 es\n'+defs)));return vars.get(k);};
  // a variant compiled in the background (KHR_parallel_shader_compile), for one that will be wanted soon: null until
  // it is ready, so the frame never waits for the compiler (a big shader takes a good part of a second on an old
  // tablet). Without the extension: compiled there and then, as variant() does.
  const par=gl.getExtension('KHR_parallel_shader_compile'),pend=new Map();
  this.soon=(v,f,defs)=>{const k=f+'\n'+defs;if(vars.has(k))return vars.get(k);if(!par)return this.variant(v,f,defs);
   const q=pend.get(k);
   if(!q){const p=gl.createProgram();for(const[t,src]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f.replace('#version 300 es\n','#version 300 es\n'+defs)]]){const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);gl.attachShader(p,o);}
    gl.linkProgram(p);pend.set(k,p);return null;}
   if(!gl.getProgramParameter(q,par.COMPLETION_STATUS_KHR))return null;
   pend.delete(k);if(!gl.getProgramParameter(q,gl.LINK_STATUS)){console.error(gl.getProgramInfoLog(q));return this.variant(v,f,defs);}
   const u={};const n=gl.getProgramParameter(q,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(q,i);u[a.name.replace('[0]','')]=gl.getUniformLocation(q,a.name);}
   vars.set(k,{p:q,u});return vars.get(k);};
  // three levels of detail for the round shapes (a box is a box): near, middle distance, far
  const M={box:[meshBox()],cyl:[meshCyl(12),meshCyl(7),meshCyl(5)],cone:[meshCyl(10,true),meshCyl(6,true),meshCyl(4,true)],sph:[meshSph(12,8),meshSph(7,5),meshSph(5,3)],stud:[meshCyl(8),meshCyl(6),meshCyl(4)]};this.M={};
  for(const t of TYPES)this.M[t]=M[t].map(m=>{const bp=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bp);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.P),gl.STATIC_DRAW);
   const bn=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.N),gl.STATIC_DRAW);
   const be=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,be);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(m.I),gl.STATIC_DRAW);return{bp,bn,be,count:m.I.length};});
  this.chunks=[];this.terrs=[];this.hide=new Set();this.dyn=[];this.Pc=new Float32Array(24);this.Pl=new Float32Array(24);this.stats={chunks:0,inst:0,small:0,boards:0,dyn:[0,0,0]};this.bbQ=[];
  // moving things: per kind, one instance buffer for each level of detail (vaoSh: the next coarser mesh, for the shadow map)
  for(const g of['cast','nocast'])for(const t of TYPES)for(const l of[0,1,2]){if(l===2&&t==='stud')continue;const d=this.mkVAO(t,null,gl.DYNAMIC_DRAW,l);const sv=this.mkVAO(t,null,0,Math.min(2,l+1),d.bi);d.vaoSh=sv.vao;d.countSh=sv.count;
   Object.assign(d,{cast:g==='cast',type:t,group:g,lod:l,inst:0,cap:0,f:new Float32Array(21*64)});this.dyn.push(d);}
  const K=[];const kr=mulberry32(3);for(let i=0;i<16;i++){const v=norm([kr()*2-1,kr()*2-1,kr()*0.9+0.1]);let s=i/16;s=0.15+0.85*s*s;K.push(...scl(v,s*(0.5+0.5*kr())));}this.K=new Float32Array(K);
  this.size=[0,0];this.shRes=0;}
 // lod: which mesh; bi0: an instance buffer to share (a static square draws one buffer with any of its meshes)
 mkVAO(t,data,usage,lod=0,bi0=null){const gl=this.gl,ms=this.M[t],m=ms[Math.min(lod,ms.length-1)];const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,m.bp);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,m.bn);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
  const bi=bi0||gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bi);if(data)gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),usage);
  for(let k=0;k<7;k++){gl.enableVertexAttribArray(2+k);gl.vertexAttribPointer(2+k,3,gl.FLOAT,false,84,k*12);gl.vertexAttribDivisor(2+k,1);}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.be);gl.bindVertexArray(null);return{vao,bi,count:m.count,box:t==='box'?1:0,inst:data?data.length/21:0};}
 // The static scene in 32 m squares: each gets its own instance buffers and bounds, so a frame draws only the squares
 // in view (and, for the shadow map, the ones in the light's box), each at the detail its size on screen calls for.
 // trees: the store's tree list, for squares of trees (CH 16) that draw as flat pictures when far
 setStatic(store,mesh,tag=null,trees=null,CH=32){const gl=this.gl,cells=new Map();
  for(const g of['cast','nocast'])for(const t of TYPES){const d=store[g][t];for(let o=0;o<d.length;o+=21){const key=Math.floor(d[o]/CH)+','+Math.floor(d[o+2]/CH);
   let c=cells.get(key);if(!c){c={lists:{},min:[1e9,1e9,1e9],max:[-1e9,-1e9,-1e9]};cells.set(key,c);}(c.lists[g+'|'+t]||(c.lists[g+'|'+t]=[])).push(o);
   const r=0.5*Math.hypot(d[o+3],d[o+4],d[o+5]);for(let i=0;i<3;i++){c.min[i]=Math.min(c.min[i],d[o+i]-r);c.max[i]=Math.max(c.max[i],d[o+i]+r);}}}
  for(const c of cells.values()){const ch={c:scl(add(c.min,c.max),.5),r:len(sub(c.max,c.min))/2,lod:0,items:[],tag};
   // pieces largest first, so a frame can draw only the leading ones big enough to see (sz: each one's largest side)
   for(const key in c.lists){const[g,t]=key.split('|'),src=store[g][t],big=o=>Math.max(Math.abs(src[o+3]),Math.abs(src[o+4]),Math.abs(src[o+5]));
    const idx=c.lists[key].sort((a,b)=>big(b)-big(a)),f=new Float32Array(idx.length*21),sz=new Float32Array(idx.length);idx.forEach((o,i)=>{sz[i]=big(o);for(let j=0;j<21;j++)f[i*21+j]=src[o+j];});
    const bi=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bi);gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW);
    ch.items.push({type:t,cast:g==='cast',box:t==='box'?1:0,inst:idx.length,sz,vaos:[0,1,2].map(l=>this.mkVAO(t,null,0,l,bi))});}
   this.chunks.push(ch);c.ch=ch;}
  if(trees)this.treeBoards(cells,trees,CH);
  // the ground in tiles of 24 m, row by row (parts: each one's run of corners and its bounding sphere), so a frame
  // draws only the tiles in view, the runs of neighbours together
  if(mesh&&mesh.length){const TS=24,tiles=new Map();
   for(let i=0;i<mesh.length;i+=36){const k=Math.floor((mesh[i+2]+mesh[i+14]+mesh[i+26])/3/TS)*4096+Math.floor((mesh[i]+mesh[i+12]+mesh[i+24])/3/TS);let t=tiles.get(k);if(!t)tiles.set(k,t=[]);t.push(i);}
   const out=new Float32Array(mesh.length),parts=[];let n=0;
   for(const k of[...tiles.keys()].sort((a,b)=>a-b)){const first=n/12,mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
    for(const i of tiles.get(k)){for(let j=0;j<36;j++)out[n+j]=mesh[i+j];for(let v=0;v<36;v+=12)for(let a=0;a<3;a++){const x=mesh[i+v+a];if(x<mn[a])mn[a]=x;if(x>mx[a])mx[a]=x;}n+=36;}
    const c=[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2];parts.push({first,count:n/12-first,c,r:Math.hypot(mx[0]-c[0],mx[1]-c[1],mx[2]-c[2])});}
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW);
   for(const[l,off]of[[0,0],[1,12],[7,24],[8,36]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,48,off);}gl.bindVertexArray(null);this.terrs.push({vao,count:mesh.length/12,tag,parts});}}
 // each square of trees gets its trees as pictures too (a tree's pieces all stand at its x,z: the same square)
 treeBoards(cells,T,CH){const gl=this.gl;if(!this.bbQuad){this.bakeTrees();const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,0,1,0,-1,.42,1,.42,-.32,1,.32,1]),gl.STATIC_DRAW);this.bbQuad=b;}
  const by=new Map();for(let i=0;i<T.length;i+=5){const k=Math.floor(T[i]/CH)+','+Math.floor(T[i+2]/CH);if(!by.has(k))by.set(k,[]);by.get(k).push(T[i],T[i+1],T[i+2],T[i+3],T[i+4]);}
  // all of them in one buffer, square by square in rows (bb: a square's first board and count), so the squares in view
  // next to each other draw as one (frame: the runs)
  const keys=[...by.keys()].filter(k=>{const c=cells.get(k);return c&&c.ch;}).sort((a,b)=>{const[ax,az]=a.split(',').map(Number),[bx,bz]=b.split(',').map(Number);return az-bz||ax-bx;});
  let n=0;for(const k of keys)n+=by.get(k).length;if(!n)return;const all=new Float32Array(n);n=0;
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.bbQuad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const b=gl.createBuffer(),grp=this.bbG=(this.bbG||0)+1;for(const k of keys){const a=by.get(k);all.set(a,n);cells.get(k).ch.bb={vao,buf:b,grp,first:n/5,n:a.length/5};n+=a.length;}
  gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,all,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,20,0);gl.vertexAttribDivisor(1,1);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,20,16);gl.vertexAttribDivisor(2,1);
  for(let l=3;l<9;l++)gl.disableVertexAttribArray(l);gl.bindVertexArray(null);}
 // the sheet of tree pictures: each green from each height, drawn from the real pieces with an orthographic camera
 bakeTrees(){const gl=this.gl,TW=64,TH=128,NW=BB_EL.length*TW,NH=2*TH;
  const mk=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,NW,NH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);return t;};
  const A=mk(),Nm=mk(),db=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,db);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,NW,NH);
  const f=this.fbo([A,Nm],db);gl.viewport(0,0,NW,NH);
  // (the empty parts in the trees' own green and a facing normal, so the smaller mip levels fade to the right colour)
  gl.clearBufferfv(gl.COLOR,0,[...C.pine,0]);gl.clearBufferfv(gl.COLOR,1,[.5,.5,1,0]);gl.clear(gl.DEPTH_BUFFER_BIT);
  const p=this.variant(VS_SCENE,FS_BAKE,'');gl.useProgram(p.p);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  const made=[];
  for(let v=0;v<2;v++){const st=mkStore(),o=TGT;TGT=st;treeParts(new Grp([0,0,0]),1,v);TGT=o;
   const parts=[];for(const g of['cast','nocast'])for(const t of TYPES){const d=st[g][t];if(d.length){const m=this.mkVAO(t,d,gl.STATIC_DRAW,0);parts.push(m);made.push(m);}}
   BB_EL.forEach((e,k)=>{const F=[0,Math.sin(e),Math.cos(e)],R=[1,0,0],U=cross(F,R);
    const VP=m4mul(ortho(-TREEW,TREEW,TREEV[0],TREEV[1],0.1,20),lookAt(scl(F,10),[0,0,0],[0,1,0]));
    gl.viewport(k*TW,v*TH,TW,TH);gl.uniformMatrix4fv(p.u.uVP,false,VP);gl.uniformMatrix4fv(p.u.uView,false,VP);gl.uniform3fv(p.u.uBR,R);gl.uniform3fv(p.u.uBU,U);gl.uniform3fv(p.u.uBF,F);
    for(const m of parts){gl.bindVertexArray(m.vao);gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,m.inst);}});}
  gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(f);gl.deleteRenderbuffer(db);for(const m of made){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.bi);}
  for(const t of[A,Nm]){gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,4);gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}
  this.bbTex=[A,Nm];}
 // this frame's moving things; frame() sorts them by detail once it knows the camera
 setDynamic(store){this.dynStore=store;}
 // each moving piece by the pixels a metre covers where it is (the same levels as the static squares): pieces too
 // small to see are left out, far ones get the coarser meshes, the farthest lose their studs
 sortDynamic(pos,kpx,bias,smallPx,P=null,margin=0){const gl=this.gl,S=this.stats,store=this.dynStore,B={};S.dyn=[0,0,0];S.dynOut=0;if(!store)return;
  for(const d of this.dyn){d.inst=0;B[d.group+'|'+d.type+'|'+d.lod]=d;}
  for(const g of['cast','nocast'])for(const t of TYPES){const a=store[g][t],bs=[0,1,2].map(l=>B[g+'|'+t+'|'+l]);
   for(let o=0;o<a.length;o+=21){const ppm=kpx/Math.max(1,Math.hypot(a[o]-pos[0],a[o+1]-pos[1],a[o+2]-pos[2]));
    const big=Math.max(Math.abs(a[o+3]),Math.abs(a[o+4]),Math.abs(a[o+5]));if(big*ppm<smallPx){S.small++;continue;}
    // (out of view: left out; margin: room for a shadow cast into view)
    if(P&&!CULL.visible(P,a[o],a[o+1],a[o+2],big+margin)){S.dynOut++;continue;}
    const l=ppm>20*bias?0:ppm>6*bias?1:2,d=bs[l];if(!d){S.small++;continue;}
    if((d.inst+1)*21>d.f.length){const f=new Float32Array(d.f.length*2);f.set(d.f);d.f=f;}
    for(let j=0;j<21;j++)d.f[d.inst*21+j]=a[o+j];d.inst++;S.dyn[l]++;}}
  // (new storage every frame, not written over: the GPU may still be drawing last frame's from it, and an old
  // iPad's driver then held the page until it was done, so the game's time and the GPU's added up)
  for(const d of this.dyn){if(!d.inst)continue;gl.bindBuffer(gl.ARRAY_BUFFER,d.bi);gl.bufferData(gl.ARRAY_BUFFER,d.f.subarray(0,d.inst*21),gl.STREAM_DRAW);}}
 tex(w,h,ifmt,fmt,type,filter){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
 fbo(ts,depth){const gl=this.gl,f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);ts.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0));
  if(depth)gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);gl.drawBuffers(ts.map((_,i)=>gl.COLOR_ATTACHMENT0+i));return f;}
 targets(IW,IH){if(this.res&&this.size[0]===IW&&this.size[1]===IH)return;const gl=this.gl;
  if(this.res)for(const t of this.res.tex)gl.deleteTexture(t);
  const F=[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT];const R={};R.col=this.tex(IW,IH,...F,gl.LINEAR);R.pos=this.f32?this.tex(IW,IH,gl.RGBA32F,gl.RGBA,gl.FLOAT,gl.NEAREST):this.tex(IW,IH,...F,gl.NEAREST);R.nor=this.tex(IW,IH,...F,gl.NEAREST);
  const rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,IW,IH);R.fScene=this.fbo([R.col,R.pos,R.nor],rb);R.fScene1=this.fbo([R.col],rb);
  R.AW=Math.max(1,IW>>1);R.AH=Math.max(1,IH>>1);R.ao=this.tex(R.AW,R.AH,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);R.fAO=this.fbo([R.ao]);
  R.comp=this.tex(IW,IH,...F,gl.LINEAR);R.fComp=this.fbo([R.comp]);
  R.B1W=Math.max(1,IW>>2);R.B1H=Math.max(1,IH>>2);R.B2W=Math.max(1,IW>>4);R.B2H=Math.max(1,IH>>4);
  R.b1a=this.tex(R.B1W,R.B1H,...F,gl.LINEAR);R.b1b=this.tex(R.B1W,R.B1H,...F,gl.LINEAR);R.b2a=this.tex(R.B2W,R.B2H,...F,gl.LINEAR);R.b2b=this.tex(R.B2W,R.B2H,...F,gl.LINEAR);
  R.f1a=this.fbo([R.b1a]);R.f1b=this.fbo([R.b1b]);R.f2a=this.fbo([R.b2a]);R.f2b=this.fbo([R.b2b]);
  R.tex=[R.col,R.pos,R.nor,R.ao,R.comp,R.b1a,R.b1b,R.b2a,R.b2b];this.res=R;this.size=[IW,IH];
  // white AO texture for when SSAO is off
  if(!this.white){this.white=this.tex(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.NEAREST);gl.bindTexture(gl.TEXTURE_2D,this.white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));}}
 shadow(res){if(this.shRes===res)return;const gl=this.gl;this.shRes=res;if(this.shTex)gl.deleteTexture(this.shTex);
  const t=this.shTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,res,res,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  this.shF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.shF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);}
 // P: the frustum planes to cull the static squares by; lod(square): its detail (2: the far one, without the studs);
 // px: the fewest pixels a piece must cover to be drawn (a square's pieces are largest first: draw the leading run)
 drawAll(u,castOnly,P,lod,px=0){const gl=this.gl,S=this.stats;let box=-1;   // (uBox: set only when it changes)
  for(const ch of this.chunks){if(ch.tag&&this.hide.has(ch.tag))continue;if(P&&!sphereIn(P,ch.c,ch.r))continue;const l=lod?lod(ch):0;if(!castOnly)S.chunks++;const min=px/ch.ppm;
   // (far trees: as pictures, after the pieces; the shadow map keeps the pieces)
   if(ch.bb&&!castOnly&&l>=2){if(u){this.bbQ.push(ch);S.boards+=ch.bb.n;}continue;}
   for(const d of ch.items){if(castOnly&&(!d.cast||d.type==='stud'))continue;if(l>=2&&d.type==='stud')continue;const v=d.vaos[l];
    let n=d.inst;if(min>0&&d.sz[n-1]<min){let a=0,b=n;while(a<b){const m=(a+b)>>1;if(d.sz[m]>=min)a=m+1;else b=m;}n=a;}
    if(!castOnly){S.inst+=n;S.small+=d.inst-n;}if(!n)continue;
    if(u&&u.uBox&&box!==d.box){gl.uniform1i(u.uBox,box=d.box);}gl.bindVertexArray(v.vao);gl.drawElementsInstanced(gl.TRIANGLES,v.count,gl.UNSIGNED_SHORT,0,n);}}
  for(const d of this.dyn){if(!d.inst||(castOnly&&(!d.cast||d.type==='stud')))continue;if(!castOnly)S.inst+=d.inst;if(u&&u.uBox&&box!==d.box){gl.uniform1i(u.uBox,box=d.box);}gl.bindVertexArray(castOnly?d.vaoSh:d.vao);gl.drawElementsInstanced(gl.TRIANGLES,castOnly?d.countSh:d.count,gl.UNSIGNED_SHORT,0,d.inst);}
  for(const t of this.terrs){if(t.tag&&this.hide.has(t.tag))continue;if(u&&u.uBox&&box!==0){gl.uniform1i(u.uBox,box=0);}gl.bindVertexArray(t.vao);gl.vertexAttrib3f(2,0,0,0);gl.vertexAttrib3f(3,1,1,1);gl.vertexAttrib3f(4,1,0,0);gl.vertexAttrib3f(5,0,1,0);gl.vertexAttrib3f(6,0,0,1);
   if(!P){gl.drawArrays(gl.TRIANGLES,0,t.count);continue;}
   let s=-1,e=0;for(const q of t.parts){if(!sphereIn(P,q.c,q.r))continue;if(s>=0&&q.first===e)e+=q.count;else{if(s>=0)gl.drawArrays(gl.TRIANGLES,s,e-s);s=q.first;e=q.first+q.count;}}
   if(s>=0)gl.drawArrays(gl.TRIANGLES,s,e-s);}
  gl.bindVertexArray(null);}
 // cam:{pos,target,up,fov,near,far} L: look, F: fx {shadowRes,shCenter,shHalf,ao,aoRad,tilt:{y,w,r,amt},depth:{z,range,r,amt},speed,time,fade}
 frame(cam,L,F,IW,IH){const gl=this.gl,OW=this.c.width,OH=this.c.height;this.targets(IW,IH);const R=this.res;
  const view=lookAt(cam.pos,cam.target,cam.up||[0,1,0]),proj=persp(cam.fov*Math.PI/180,OW/OH,cam.near,cam.far);const VP=m4mul(proj,view),inv=m4inv(VP);this.VP=VP;
  // each square's detail from how many pixels a metre covers there (a higher bias: lower detail sooner)
  // (ppm: the true pixels a metre covers, for leaving out pieces smaller than F.smallPx pixels; the quality raises that)
  planesOf(VP,this.Pc);const kpx=IH/(2*Math.tan(cam.fov*Math.PI/360)),bias=Math.pow(2,F.lodBias||0);this.stats.chunks=0;this.stats.inst=0;this.stats.small=0;this.stats.boards=0;this.bbQ.length=0;
  for(const ch of this.chunks){const ppm=ch.ppm=kpx/Math.max(1,len(sub(ch.c,cam.pos))-ch.r);ch.lod=ppm>20*bias?0:ppm>6*bias?1:2;}
  this.sortDynamic(cam.pos,kpx,bias,F.smallPx||0,this.Pc,F.shadows===false?0.5:10);
  // shadow
  this.shadow(F.shadowRes);const SS=this.shRes;const c=F.shCenter,h=F.shHalf;const lv0=lookAt(add(c,scl(L.sun,150)),c,[0,1,0]);
  const unit=2*h/SS;let q=m4p(lv0,c);const snap=[Math.round(q[0]/unit)*unit-q[0],Math.round(q[1]/unit)*unit-q[1]];
  const lp=ortho(-h+snap[0],h+snap[0],-h+snap[1],h+snap[1],150-90,150+90);const LVP=m4mul(lp,lv0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.shF);gl.viewport(0,0,SS,SS);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);
  // (no shadows: the map stays cleared, so everything is lit)
  if(F.shadows!==false){planesOf(LVP,this.Pl);gl.useProgram(this.P.depth.p);gl.uniformMatrix4fv(this.P.depth.u.uVP,false,LVP);gl.uniformMatrix4fv(this.P.depth.u.uView,false,lv0);gl.enable(gl.CULL_FACE);this.drawAll(null,true,this.Pl,ch=>Math.min(2,ch.lod+1),(F.smallPx||0)*2);gl.disable(gl.CULL_FACE);}gl.disable(gl.POLYGON_OFFSET_FILL);
  // scene: colour, position and normal for ambient occlusion and depth blur; colour alone without them (thin)
  const thin=!F.ao&&!(F.depth&&F.depth.amt>0);
  // straight to the screen when nothing comes after the scene (no bloom, no blur, no speed lines; the canvas its size)
  const direct=!!F.direct&&thin&&F.bloom===false&&!(F.taps>0)&&!(F.speed>0.001)&&IW===OW&&IH===OH;this.direct=direct;
  const gb=`#define GBUF ${thin?1:3}\n#define DIRECT ${direct?1:0}\n`;
  gl.bindFramebuffer(gl.FRAMEBUFFER,direct?null:thin?R.fScene1:R.fScene);gl.viewport(0,0,IW,IH);gl.clearColor(0,0,0,direct?1:0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const setSky=u=>{gl.uniform3fv(u.uSkyTop,L.skyTop);gl.uniform3fv(u.uSkyHor,L.skyHor);gl.uniform3fv(u.uGround,L.ground);gl.uniform3fv(u.uSun,L.sun);gl.uniform3fv(u.uSunCol,L.sunCol);};
  const setGrade=u=>{if(!direct)return;gl.uniform1f(u.uExp,L.exposure??0.85);gl.uniform3fv(u.uTint,L.tint||[1,1,1]);gl.uniform1f(u.uSat,L.sat??1.12);gl.uniform1f(u.uCon,L.con??1.05);gl.uniform1f(u.uVig,L.vig??0.35);gl.uniform1f(u.uFade,F.fade??1);gl.uniform2f(u.uGRes,IW,IH);};
  let p;
  // the lamps' light only at night (and only on levels that can afford it): by day the variant without it
  // (the variant with the lamps' light: compiled in the background while it is still day, and used once it is ready)
  const sd=gb+`#define PCF ${F.shadows===false?-1:F.pcf??2}\n`,lampDefs=F.lampN?sd+`#define LAMPS ${F.lampN}\n`:null;
  let nl=F.lamps&&(L.lampK||0)>0.01?F.lamps.length/4:0;
  const pl=lampDefs?this.soon(VS_SCENE,FS_SCENE,lampDefs):null;if(!pl)nl=0;
  gl.enable(gl.DEPTH_TEST);this.lite=direct&&F.shadows===false&&!nl&&!G.noLite;p=nl?pl:this.lite?this.variant(VS_LITE,FS_LITE,sd):this.variant(VS_SCENE,FS_SCENE,sd+`#define LAMPS 0\n`);const u=p.u;gl.useProgram(p.p);setSky(u);setGrade(u);
  if(nl){gl.uniform4fv(u.uLamp,F.lamps);gl.uniform1f(u.uLampK,L.lampK*1.1);}
  gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uView,false,view);gl.uniformMatrix4fv(u.uLightVP,false,LVP);gl.uniform3fv(u.uCamPos,cam.pos);gl.uniform3fv(u.uCamDir,norm(sub(cam.target,cam.pos)));gl.uniform1i(u.uOrtho,0);
  gl.uniform1f(u.uTexel,1/SS);gl.uniform1f(u.uAmb,L.amb);gl.uniform1f(u.uFog,L.fog||0);gl.uniform3fv(u.uFogCol,L.fogCol||L.skyHor);gl.uniform1f(u.uGlow,L.glow||0);gl.uniform1f(u.uFogStart,L.fogStart||0);gl.uniform1f(u.uGlowBase,L.glowBase??1);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.shTex);gl.uniform1i(u.uShadow,0);gl.enable(gl.CULL_FACE);this.drawAll(u,false,this.Pc,ch=>ch.lod,F.smallPx||0);gl.disable(gl.CULL_FACE);   // (back faces left out: orient(), gput)
  if(this.bbQ.length){const b=this.variant(VS_BB,FS_BB,sd),v=b.u;gl.useProgram(b.p);setSky(v);setGrade(v);
   gl.uniformMatrix4fv(v.uVP,false,VP);gl.uniformMatrix4fv(v.uView,false,view);gl.uniformMatrix4fv(v.uLightVP,false,LVP);gl.uniform3fv(v.uCamPos,cam.pos);gl.uniform3f(v.uBox,TREEW,TREEV[0],TREEV[1]);
   gl.uniform1f(v.uTexel,1/SS);gl.uniform1f(v.uAmb,L.amb);gl.uniform1f(v.uFog,L.fog||0);gl.uniform3fv(v.uFogCol,L.fogCol||L.skyHor);gl.uniform1f(v.uFogStart,L.fogStart||0);gl.uniform1i(v.uShadow,0);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.bbTex[0]);gl.uniform1i(v.uAlb,1);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.bbTex[1]);gl.uniform1i(v.uNrm,2);
   // (runs of neighbours in the shared buffer: one draw each, from the run's first board)
   this.bbQ.sort((a,b)=>a.bb.grp-b.bb.grp||a.bb.first-b.bb.first);
   let run=null;const flush=()=>{if(!run)return;gl.bindVertexArray(run.vao);gl.bindBuffer(gl.ARRAY_BUFFER,run.buf);gl.vertexAttribPointer(1,4,gl.FLOAT,false,20,run.first*20);gl.vertexAttribPointer(2,1,gl.FLOAT,false,20,run.first*20+16);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,6,run.n);run=null;};
   for(const ch of this.bbQ){const q=ch.bb;if(run&&run.vao===q.vao&&run.first+run.n===q.first)run.n+=q.n;else{flush();run={vao:q.vao,buf:q.buf,first:q.first,n:q.n};}}flush();gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);}
  // the sky last, at the far plane: shaded only where nothing was drawn
  gl.depthFunc(gl.LEQUAL);gl.depthMask(false);p=this.variant(VS_SKY,FS_SKY,gb);gl.useProgram(p.p);setSky(p.u);setGrade(p.u);gl.uniformMatrix4fv(p.u.uInvVP,false,inv);gl.uniform2f(p.u.uRes,IW,IH);gl.uniform1i(p.u.uOrtho,0);gl.uniform3fv(p.u.uBgTop,L.bgTop);gl.uniform3fv(p.u.uBgBot,L.bgBot);gl.uniform1f(p.u.uStars,L.stars||0);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.depthMask(true);gl.depthFunc(gl.LESS);gl.disable(gl.DEPTH_TEST);
  if(direct)return VP;
  const pass=(p,f,w,h,srcs,set)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,w,h);gl.useProgram(p.p);srcs.forEach(([n,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(p.u[n],i);});gl.uniform2f(p.u.uRes,w,h);set&&set(p.u);gl.drawArrays(gl.TRIANGLES,0,3);};
  if(F.ao)pass(this.P.ao,R.fAO,R.AW,R.AH,[['uPos',R.pos],['uNor',R.nor]],u=>{gl.uniform3fv(u.uK,this.K);gl.uniformMatrix4fv(u.uProj,false,proj);gl.uniform1f(u.uRad,F.aoRad);});
  // (without ambient occlusion there is nothing to put on the colour: the passes after read it as it is)
  if(F.ao)pass(this.P.comp,R.fComp,IW,IH,[['uCol',R.col],['uAO',R.ao]],u=>gl.uniform1f(u.uAOStr,L.ao??0.85));const src=F.ao?R.comp:R.col;
  const bloom=F.bloom!==false;
  if(bloom){pass(this.P.bright,R.f1a,R.B1W,R.B1H,[['uSrc',src]],u=>{gl.uniform2f(u.uSrcRes,IW,IH);gl.uniform1f(u.uThr,L.bloomThr??1.1);});
  pass(this.P.blur,R.f1b,R.B1W,R.B1H,[['uSrc',R.b1a]],u=>gl.uniform2f(u.uDir,1.5/R.B1W,0));pass(this.P.blur,R.f1a,R.B1W,R.B1H,[['uSrc',R.b1b]],u=>gl.uniform2f(u.uDir,0,1.5/R.B1H));
  pass(this.P.bright,R.f2a,R.B2W,R.B2H,[['uSrc',R.b1a]],u=>{gl.uniform2f(u.uSrcRes,R.B1W,R.B1H);gl.uniform1f(u.uThr,0);});
  pass(this.P.blur,R.f2b,R.B2W,R.B2H,[['uSrc',R.b2a]],u=>gl.uniform2f(u.uDir,1.5/R.B2W,0));pass(this.P.blur,R.f2a,R.B2W,R.B2H,[['uSrc',R.b2b]],u=>gl.uniform2f(u.uDir,0,1.5/R.B2H));}
  const T=F.tilt,D=F.depth;
  pass(this.variant(VS_FS,FS_FINAL_RT,`#define TAPS ${F.taps??24}\n#define BLOOM ${bloom?1:0}\n`),null,OW,OH,[['uComp',src],['uB1',R.b1a],['uB2',R.b2a],['uPosT',thin?src:R.pos]],u=>{gl.uniform1f(u.uFY,T.y);gl.uniform1f(u.uFW,T.w);gl.uniform1f(u.uTiltR,T.r);gl.uniform1f(u.uTiltAmt,T.amt);
   gl.uniform1f(u.uFZ,D.z);gl.uniform1f(u.uFR,D.range);gl.uniform1f(u.uDepthR,D.r);gl.uniform1f(u.uDepthAmt,D.amt);gl.uniform1f(u.uBloom,bloom?(L.bloom??0.2):0);gl.uniform1f(u.uExp,L.exposure??0.85);gl.uniform1f(u.uSat,L.sat??1.12);
   gl.uniform1f(u.uCon,L.con??1.05);gl.uniform1f(u.uVig,L.vig??0.35);gl.uniform1f(u.uGrain,0.01);gl.uniform1f(u.uSpeed,F.speed||0);gl.uniform1f(u.uTime,F.time%100);gl.uniform1f(u.uFade,F.fade??1);gl.uniform3fv(u.uTint,L.tint||[1,1,1]);});
  return VP;}
}

'use strict';
// ===== Ski resort: playable prototype =====
const $=id=>document.getElementById(id);
const grng=mulberry32(2024),gr=(a,b)=>a+(b-a)*grng(),gpick=a=>a[Math.floor(grng()*a.length)];
const NAMES=['Lina','Mika','Jo','Sami','Noor','Theo','Ines','Kai','Ava','Luca','Maya','Elias','Zoe','Finn','Lea','Omar','Nora','Ivo','Rosa','Tariq','Yuki','Emil','Ada','Hugo','Saga','Leon','Mira','Aron','Juno','Pia','Malik','Iris','Oskar','Lumi','Dario','Vera','Kofi','Alma','Niko','Ella'];
const LOOKSG={day:Object.assign({},LOOKS.day,{fogCol:lin(hex('#D3E3F0')),glowBase:0.12,glow:0}),golden:Object.assign({},LOOKS.golden,{fogCol:lin(hex('#E7B8A6'))}),snow:Object.assign({},LOOKS.storm,{fogCol:lin(hex('#D5DCE3')),glowBase:0.4})};
// ---------- the day: a 12-minute loop shared by everyone playing together ----------
// CYC seconds a day: seven minutes of daylight, a long golden evening, two and a half minutes of night under the stars
// with the lamps lit, and a quick dawn. DAYK maps a second of the loop to the clock (minutes; past 1440 is tomorrow).
const CYC=720,DAYK=[[0,420],[420,1020],[510,1200],[660,1770],[720,1860]];
function clockAt(s){s=((s%CYC)+CYC)%CYC;for(let i=1;i<DAYK.length;i++)if(s<=DAYK[i][0]){const a=DAYK[i-1],b=DAYK[i];return mix(a[1],b[1],(s-a[0])/(b[0]-a[0]))%1440;}return 420;}
// what the time button skips to next (a second of the loop), by what time it is now
const TIMES={evening:{s:440,icon:'🌅',label:'Evening'},night:{s:522,icon:'🌙',label:'Night'},morning:{s:8,icon:'🌄',label:'Morning'}};
function nextTime(s){return s<400||s>=700?'evening':s<505?'night':'morning';}
const LK0={glow:0,glowBase:1,tint:[1,1,1],stars:0,lampK:0,fog:0,fogStart:0};
const full=L=>Object.assign({},LK0,L);
const LBLUE=full({sun:[0,1,0],sunCol:[0.2,0.17,0.3],skyTop:lin(hex('#2A3170')),skyHor:lin(hex('#C9867E')),ground:lin(hex('#8C8FB0')),amb:1.05,bgTop:lin(hex('#2A3170')),bgBot:lin(hex('#C9867E')),
  exposure:1.05,sat:1.08,con:1.05,bloomThr:0.7,bloom:0.45,ao:0.9,vig:0.45,glow:1.1,glowBase:1,fogCol:lin(hex('#7A6E92')),stars:0.25,lampK:0.75,tint:[0.98,0.98,1.04]});
const LNIGHT=full({sun:[0,1,0],sunCol:[0.1,0.14,0.28],skyTop:lin(hex('#0B1433')),skyHor:lin(hex('#2B3D6E')),ground:lin(hex('#4A5A86')),amb:0.8,bgTop:lin(hex('#0B1433')),bgBot:lin(hex('#2B3D6E')),
  exposure:0.95,sat:1.0,con:1.06,bloomThr:0.6,bloom:0.55,ao:0.9,vig:0.55,glow:1.3,glowBase:1,fogCol:lin(hex('#1C2A52')),stars:1,lampK:1,tint:[0.95,0.98,1.08]});
const DAYLOOK={clear:{D:full(LOOKSG.day),G:full(LOOKSG.golden),B:LBLUE,N:LNIGHT},
 snow:{D:full(LOOKSG.snow),G:full(Object.assign({},LOOKSG.golden,{sunCol:[1.3,0.95,0.7],skyTop:lin(hex('#8C8FAA')),skyHor:lin(hex('#DDBCB0')),ground:lin(hex('#D2C6C4')),amb:0.95,fogCol:lin(hex('#CDB9B4')),glow:0.8,bloom:0.35})),
  B:full(Object.assign({},LBLUE,{sunCol:[0.22,0.22,0.32],skyTop:lin(hex('#3A4266')),skyHor:lin(hex('#7C7E9C')),ground:lin(hex('#6E7494')),amb:1.1,fogCol:lin(hex('#6E7392')),stars:0})),
  N:full(Object.assign({},LNIGHT,{sunCol:[0.08,0.1,0.18],skyTop:lin(hex('#151B33')),skyHor:lin(hex('#3A4566')),ground:lin(hex('#4A5478')),amb:0.85,fogCol:lin(hex('#2C3654')),stars:0}))}};
// the look through the day: night, the blue hour, golden light, full day (clock minutes)
const DAYKEYS=[[0,'N'],[330,'N'],[375,'B'],[420,'G'],[510,'D'],[960,'D'],[1050,'G'],[1125,'B'],[1185,'N'],[1440,'N']];
function blendLook(a,b,t){const o={};for(const k in a){const x=a[k],y=b[k]??x;o[k]=Array.isArray(x)?x.map((v,i)=>mix(v,y[i],t)):typeof x==='number'?mix(x,y,t):x;}return o;}
function lookAtClock(m,set){for(let i=1;i<DAYKEYS.length;i++)if(m<=DAYKEYS[i][0]){const a=DAYKEYS[i-1],b=DAYKEYS[i];return blendLook(set[a[1]],set[b[1]],ease(clamp((m-a[0])/(b[0]-a[0]),0,1)));}return set.N;}
// the sun from the east in the morning to the west in the evening; the moon across the night sky
function sunAt(m){const h=m/60;if(h>=6&&h<19){const u=(h-6)/13,el=0.06+Math.pow(Math.sin(Math.PI*u),0.7)*0.7,th=mix(40,-60,u)*Math.PI/180;return norm([Math.sin(th)*Math.cos(el),Math.sin(el),Math.cos(th)*Math.cos(el)]);}
 const v=((h+5)%24)/11,el=0.35+Math.sin(Math.PI*clamp(v,0,1))*0.5,th=mix(60,-60,v)*Math.PI/180;return norm([Math.sin(th)*Math.cos(el),Math.sin(el),Math.cos(th)*Math.cos(el)]);}
function dayLook(m,snowK){const a=lookAtClock(m,DAYLOOK.clear),L=snowK>0.001?blendLook(a,lookAtClock(m,DAYLOOK.snow),snowK):a;L.sun=sunAt(m);return L;}
// night: guests head for bed, the lamps and headlamps come on (19:30 to 6:30)
const isNightAt=m=>m>=1170||m<390;
// the nearest lamps to where the camera looks, and the headlamps of whoever is skiing in the dark
let LAMPF=null;
function pickLamps(focus){const n=Q.lamps;if(!n)return null;if(!LAMPF||LAMPF.length!==n*4)LAMPF=new Float32Array(n*4);LAMPF.fill(0);
 const cand=[];const d2=p=>(p[0]-focus[0])**2+(p[2]-focus[2])**2;
 const sel=G.sel&&G.sel.ctrl&&G.k>0.5?G.sel:null;
 if(sel){const f=[Math.sin(sel.yaw),0,Math.cos(sel.yaw)],p=add(sel.pos,scl(f,3.2));cand.push([p[0],sel.pos[1]+1.6,p[2],6.5,-1]);}
 for(const L of LAMPS){const d=d2(L);if(d<4900)cand.push([L[0],L[1],L[2],L[3],d]);}
 for(const g of G.guests){if(!g.lampOn||g===sel||g.state!=='ski')continue;const d=d2(g.pos);if(d>900)continue;const f=[Math.sin(g.yaw),0,Math.cos(g.yaw)],p=add(g.pos,scl(f,2.2));cand.push([p[0],g.pos[1]+1.3,p[2],3.6,d+40]);}
 SNOW.lights(cand,d2);PATROL.lights(cand,d2);TOYS.lights(cand,d2);cand.sort((a,b)=>a[4]-b[4]);for(let i=0;i<Math.min(n,cand.length);i++)for(let j=0;j<4;j++)LAMPF[i*4+j]=cand[i][j];return LAMPF;}
// Quality, set by the governor in app.js (fieldkit/quality) or by the ⚙️ choice: a render scale on the device's pixel
// budget, an effect level 0-8 (fieldkit's GPU steps: shadows finer to none, ambient occlusion, bloom, and a detail
// bias that drops the meshes and studs sooner), and a CPU level 0-3 (how many guests ski, how detailed the far ones
// are, how much snow falls). Everything else reads Q.
const Q={lamps:12,scale:1,fx:0,cpu:0,shadowRes:2048,shadows:true,ao:true,bloom:true,lodBias:0,smallPx:1,pcf:2,taps:24,figBias:0,crowd:180,snow:1,fxCap:900,desktop:true};
// (lowfx: no live blur behind the panels; Safari redoes it every frame over the moving picture, a large cost on an old iPad)
function setQuality(scale,fx,cpu,desktop=Q.desktop){document.body&&document.body.classList.toggle('lowfx',fx>=7);Object.assign(Q,{scale,fx,cpu,desktop,
  lamps:fx>=7?0:fx>=4?6:12,shadowRes:fx>=5?1024:fx>=1?(desktop?2048:1024):(desktop?4096:2048),shadows:fx<7,ao:fx<2,bloom:fx<4,lodBias:fx>=8?3:fx>=6?2:fx>=3?1:0,smallPx:fx>=8?2.5:fx>=6?2:fx>=3?1.5:1,pcf:fx>=5?0:fx>=3?1:2,taps:fx>=8?0:fx>=6?8:fx>=3?12:24,
  figBias:cpu>=3?2:cpu>=1?1:0,crowd:cpu>=3?80:cpu>=2?120:180,snow:cpu>=3?0.3:cpu>=1?0.6:1,fxCap:cpu>=2?400:900});}
setQuality(1,2,0);
const ease=t=>t*t*(3-2*t);
const ISO_PITCH=Math.asin(1/Math.sqrt(3));
let rt,G;

// ---------- paths ----------
function mkPath(s,w,name,col){const c=[0];for(let i=1;i<s.length;i++)c.push(c[i-1]+Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1]));return{s,c,len:c[c.length-1],w,name,col};}
function pathAt(P,d){d=clamp(d,0,P.len);let i=1;while(i<P.c.length-1&&P.c[i]<d)i++;const a=P.s[i-1],b=P.s[i],u=(d-P.c[i-1])/Math.max(1e-6,P.c[i]-P.c[i-1]);
 const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return{p:[mix(a[0],b[0],u),mix(a[1],b[1],u)],d:[dx/l,dz/l]};}
function polyMk(P){const c=[0];for(let i=1;i<P.length;i++)c.push(c[i-1]+len(sub(P[i],P[i-1])));return{P,c,len:c[c.length-1]};}
function polyAt(Q,d){let i=1;while(i<Q.c.length-1&&Q.c[i]<d)i++;const u=clamp((d-Q.c[i-1])/(Q.c[i]-Q.c[i-1]),0,1);return vmix(Q.P[i-1],Q.P[i],u);}

// ---------- setup ----------
function setup(){
 TELEMETRY.mark('app.js to the load event');
 buildWorld({game:true,golden:true});TELEMETRY.mark('world built');
 rt=new RT($('c'));TELEMETRY.mark('renderer');rt.setStatic(SC,TM);rt.setStatic(FAR,FARM,'far');rt.setStatic(ISLE,ISLM,'isle');for(const[S,tag]of[[SC,null],[FAR,'far'],[ISLE,'isle']])rt.setStatic(S.T,null,tag,S.T.list,16);TELEMETRY.mark('world to the GPU');for(const S of[SC,FAR,ISLE,SC.T,FAR.T,ISLE.T])for(const k of['cast','nocast'])for(const t of TYPES)S[k][t]=[];for(const S of[SC,FAR,ISLE])S.T.list=[];TM.length=FARM.length=ISLM.length=0;
 const lifts=LIFTL.map((L,li)=>{const yawL=Math.atan2(L.dir[0],L.dir[2]);
  const T=L.T;const up=polyMk(L.pts.map(p=>add(p,scl(L.perp,T.off)))),dn=polyMk(L.pts.map(p=>add(p,scl(L.perp,-T.off))).reverse());const loop=up.len+dn.len;
  const nCh=Math.floor(loop/T.gap);const chairs=[];for(let i=0;i<nCh;i++)chairs.push({s:i*loop/nCh,base:i*loop/nCh,riders:[],li,ci:i});
  return{li,name:LIFTS[li].name,col:LIFTS[li].col,T,L,yawL,up,dn,loop,chairs,queue:[],qb:add(L.A,scl(L.dir,-3.2)),topOut:add(L.B,scl(L.dir,2.4))};});
 const paths=PISTES.map(p=>Object.assign(mkPath(p.s,p.w,p.label,p.col),{lifts:[p.lift,...(p.also||[])],diff:p.diff,st:p.st??-1,slow:p.slow||0}));for(const o of OFFPS)paths.push(Object.assign(mkPath(o.s,o.w,o.label,C.orange),{lifts:[o.lift],diff:4,off:true}));
 // where a run ends, the nearest lift is where its skiers queue next
 for(const P of paths){const e=P.s[P.s.length-1];let bd=1e9;LIFTS.forEach((l,i)=>{const d=Math.hypot(l.A[0]-e[0],l.A[1]-e[1]);if(d<bd){bd=d;P.toLift=i;}});}
 // tree spatial hash for collisions
 const TH=new Map();for(const t of TREES){const k=Math.floor(t[0])+','+Math.floor(t[1]);if(!TH.has(k))TH.set(k,[]);TH.get(k).push(t);}
 G={world:(()=>{try{return localStorage.getItem('brickslope.world')==='land'?'land':'isle';}catch{return'isle';}})(),view:(()=>{try{return localStorage.getItem('brickslope.view')==='first'?'first':'third';}catch{return'third';}})(),vk:1,t:0,clock:9*60+40,dayOff:112,dayS:null,snowK:0,night:false,lifts,paths,guests:[],TH,mode:'iso',k:0,sel:null,hover:null,
  iso:{target:[34,hAt(34,36),36],yaw:Math.PI/4,yawGoal:Math.PI/4,halfH:30,halfGoal:22},look:JSON.parse(JSON.stringify(LOOKSG.day)),lookName:'day',
  pl:{v:0,lookYaw:0,lookPitch:0,crash:0,steer:0,brake:0,push:0,roll:0},assists:0,stars:0,crowd:Q.crowd,toastT:0,keys:{},fps:60};
 G.door=[59.4,2.4,57];
 for(let i=0;i<180;i++)G.guests.push(newGuest(i));
 // spread them over activities
 G.guests.forEach((g,i)=>{const r=grng();if(r<0.58){startSki(g,Math.floor(grng()*paths.length),grng()*0.9);}else if(r<0.72){const lf=gpick(lifts);joinQueue(g,lf.li);g.pos=slotPos(lf,lf.queue.length-1);}else if(r<0.84){g.state='inside';g.timer=gr(2,30);g.pos=[...G.door];}else{const lf=gpick(lifts),c=gpick(lf.chairs);if(c.s<lf.up.len&&c.riders.length<lf.T.seats-1){c.riders.push(g);g.state='lift';g.chair=c;g.lift=lf.li;}else startSki(g,Math.floor(grng()*paths.length),grng()*0.5);}});
 for(let i=0;i<10;i++){const g=G.guests[i*17+3];if(g.state!=='ski')continue;goTrain(g,i%STATIONS.length);g.pos=[...g.spot];g.state='platform';}
}
function newGuest(i){const board=grng()<0.18;const skill=grng();
 return{id:i,name:NAMES[i%NAMES.length]+(i>=NAMES.length?' '+String.fromCharCode(65+Math.floor(i/NAMES.length)):''),skill,board,
  app:{jacket:gpick(JACK),pants:gpick(PANTS),skin:gpick(SKIN),helmet:gpick(HELM),skiCol:gpick(SKIC),board:board?gpick(SKIC):null,goggle:grng()<.5?hex('#F59E0B'):hex('#38BDF8'),glove:hex('#20242B'),stripe:grng()<.3?C.white:null,head:'helmet',backpack:grng()<.2?gpick(JACK):null},
  pos:[50,2.4,52],yaw:0,state:'idle',v:0,d:0,path:0,phase:grng()*6.28,freq:gr(.25,.5),timer:0,target:null,fallT:0,ctrl:false};}
// A skier's turns: across the run and back like a real one, not a wiggle down the middle. cu: how far from the middle
// (metres, along the run's left normal), cth: the heading off the way down, cs: the side it is heading for. Beginners
// and children cross nearly the whole width at a steep angle and turn slowly; good skiers make shorter, quicker turns
// nearer the fall line. Fastest straight down, slower across. A group's followers ski in the leader's tracks (trk: the
// last 40 m of where it went, every half metre).
const trkAt=(t,d)=>{let i=1;while(i<t.length-1&&t[i][0]<d)i++;const a=t[i-1],b=t[i],k=clamp((d-a[0])/Math.max(1e-6,b[0]-a[0]),0,1);return a[1]+(b[1]-a[1])*k;};
function carve(g,P,dt,k){const half=Math.max(.6,P.w*.82);
 if(g.cT===undefined||G.t-g.cT>.3||g.cP!==P){// a new run, or back on the skis: from where it stands, for the other side
  const a=pathAt(P,clamp(g.d,0,P.len)),n=[-a.d[1],a.d[0]];g.cu=clamp((g.pos[0]-a.p[0])*n[0]+(g.pos[2]-a.p[1])*n[1],-half,half);g.cs=g.cu>0?-1:1;g.cth=0;g.cP=P;g.trk=[];}
 g.cT=G.t;
 // (each crossing takes about Tc seconds, 3 for a beginner, 1.4 for the best: the angle follows from that, the width used
 // and the speed, at most 70 degrees; the turn itself about a third of it)
 const s=g.skill||0,h=(g.id*.618)%1,wide=clamp(.95-s*.35+(h-.5)*.15,.5,.95),Tc=3-1.6*s+(h-.5)*.6,lim0=half*wide,vk=Math.max(.5,g.v*k),
  thMax=Math.asin(clamp(2*lim0/(.7*vk*Tc),.12,.94)),rate=2*thMax/(.35*Tc);
 const L=g.grp&&g.rank>0?g.grp.m[0]:null,T=L&&L.state==='ski'&&L.path===g.path&&L.trk&&L.trk.length>1&&L.trk[0][0]<=g.d&&L.trk[L.trk.length-1][0]>g.d+.5?L.trk:null;
 if(T){const u0=trkAt(T,g.d),u1=trkAt(T,g.d+.5);g.cth=Math.atan2(u1-u0,.5);}
 else{const lim=lim0,ahead=g.v*Math.sin(g.cth)*Math.abs(g.cth)/rate*.5;
  if(g.cs>0&&g.cu+ahead>=lim)g.cs=-1;else if(g.cs<0&&g.cu+ahead<=-lim)g.cs=1;
  g.cth+=clamp(g.cs*thMax-g.cth,-rate*dt,rate*dt);}
 const v=g.v*(.7+.35*Math.cos(g.cth))*k;g.d+=v*Math.cos(g.cth)*dt;
 if(T)g.cu+=(trkAt(T,g.d)-g.cu)*Math.min(1,dt*4);else g.cu=clamp(g.cu+v*Math.sin(g.cth)*dt,-half,half);
 if(!L){const t=g.trk;if(!t.length||g.d-t[t.length-1][0]>=.5){t.push([g.d,g.cu]);if(t.length>80)t.shift();}}}
function startSki(g,pi,frac=0){g.state='ski';g.path=pi;const P=G.paths[pi];g.d=frac*P.len;g.v=[2.1,2.6,2.6,2.6,3][P.diff]+g.skill*3.6;const a=pathAt(P,g.d);g.pos=[a.p[0],hAt(a.p[0],a.p[1]),a.p[1]];g.yaw=Math.atan2(a.d[0],a.d[1]);}
// the queue is 4 abreast, one row per chair
function slotPos(lf,j){const L=lf.L;const r=j%4,c=Math.floor(j/4);const p=add(lf.qb,add(scl(L.perp,(r-1.5)*.85),scl(L.dir,-c*1.25)));return[p[0],hAt(p[0],p[2]),p[2]];}
function unqueue(g){for(const lf of G.lifts){const i=lf.queue.indexOf(g);if(i>=0)lf.queue.splice(i,1);}}
function joinQueue(g,li=g.lift||0){if(g.lift!==li)unqueue(g);g.lift=li;g.state='queue';const Q=G.lifts[li].queue;if(!Q.includes(g))Q.push(g);}
// at the bottom of a run: usually the nearest lift, but a long queue sends guests walking to another one
function nextLift(p){let bi=0,bs=1e9;G.lifts.forEach((lf,i)=>{const sc=Math.hypot(lf.L.A[0]-p[0],lf.L.A[2]-p[2])/6+lf.queue.length/2+grng()*5;if(sc<bs){bs=sc;bi=i;}});return bi;}
function nearestLift(p){let bi=0,bd=1e9;LIFTS.forEach((l,i)=>{const d=Math.hypot(l.A[0]-p[0],l.A[1]-p[2]);if(d<bd){bd=d;bi=i;}});return bi;}
function stepTo(g,t,speed,dt){const d=[t[0]-g.pos[0],0,t[2]-g.pos[2]];const l=Math.hypot(d[0],d[2]);if(l<0.05)return true;const s=Math.min(l,speed*dt);
 g.pos=[g.pos[0]+d[0]/l*s,0,g.pos[2]+d[2]/l*s];g.pos[1]=hAt(g.pos[0],g.pos[2]);const ty=Math.atan2(d[0],d[2]);g.yaw=angLerp(g.yaw,ty,Math.min(1,dt*8));return l<0.3;}
const angLerp=(a,b,t)=>{let d=((b-a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;return a+d*t;};

// ---------- what guests want ----------
// Every guest gets cold, hungry, tired and needs the loo, a little at a time (faster on a windy chair, in falling
// snow, at night or lying in the snow after a fall). At the bottom of a run a guest who wants something badly goes
// to do something about it: a cocoa stand for cold and hunger, else the lodge or the nearest hut. At night most go to
// bed; the night owls ski on under the lamps with headlamps. A bubble over a guest shows what they want.
const NEEDS=['cold','hungry','tired','loo'],NEED_E={cold:'🥶',hungry:'🍔',tired:'😴',loo:'🚻',bed:'🌙'};
const NEED_W={cold:'🥶 Cold',hungry:'🍔 Hungry',tired:'😴 Tired',loo:'🚻 Needs the loo'};
// (from the guest's own number, not the shared random stream, so every device builds the same 180 guests as before)
function needsOf(g){if(!g.need){const r=mulberry32(g.id*977+5);g.need={cold:r()*.75,hungry:r()*.75,tired:r()*.5,loo:r()*.7};g.owl=r()<.3;}return g.need;}
function topNeed(g){const N=needsOf(g);let k=null,v=0;for(const n of NEEDS)if(N[n]>v){v=N[n];k=n;}return{k,v};}
function feel(g,e){g.mood={e,t:2.6};}
function needStep(g,dt){const N=needsOf(g),st=g.state,inn=st==='inside';g.lampOn=G.night&&!inn&&st!=='train';
 if(g.mood&&(g.mood.t-=dt)<=0)g.mood=null;
 if(inn){N.cold-=dt*.05;N.hungry-=dt*.05;N.tired-=dt*.035;N.loo-=dt*.2;}
 else if(st!=='toy'){// (at the cocoa stand toys.js warms them up)
  N.cold+=dt*.0022*(st==='lift'?2:1)*(G.lookName==='snow'?1.8:1)*(G.night?1.5:1)*(st==='fallen'?3:1);
  N.hungry+=dt*.0014;N.loo+=dt*.0011;
  if(st==='ski'){const P=G.paths[g.path];N.tired+=dt*(.002*(1+(P?P.diff:0)*.4)+(G.night?.002:0));}else if(st==='lift'||st==='train')N.tired-=dt*.001;else N.tired+=dt*.0006;}
 for(const n of NEEDS)N[n]=clamp(N[n],0,1);}
// the lodge's door and each hut's
function doorsOf(){if(!G.doors){G.doors=[G.door,...HUTS.map(([x0,z0,w,d],i)=>{const x=x0+w+.5,z=z0+(i%2+.5)*d/2;return[x,hAt(x,z),z];}),...BUILD.doors()];}return G.doors;}// (and the igloo's, once it is built)
function goInside(g,why,maxD=60){let best=null,bd=G.night?1e9:maxD;for(const d of doorsOf()){const k=Math.hypot(d[0]-g.pos[0],d[2]-g.pos[2]);if(k<bd){bd=k;best=d;}}
 if(!best)return false;unqueue(g);g.door=best;g.goal=why;g.state='toLodge';return true;}
// the bottom of a run: bed, something wanted badly, now and then a break anyway, else the next lift
function afterRun(g,P){if(GROUPS.afterRun(g))return;const t=topNeed(g);
 if(G.night&&!g.owl&&goInside(g,'bed'))return;
 if(t.v<.6&&SKISCHOOL.wants(g))return;
 if(t.v>.7){if((t.k==='cold'||t.k==='hungry')&&TOYS.visitNear&&TOYS.visitNear(g,45,t.k)){g.goal=t.k;return;}if(goInside(g,t.k))return;}
 if(P.st>=0&&!G.night&&grng()<.6&&roomAt(P.st)){goTrain(g,P.st);return;}// (the Troll Trail ends at a train stop)
 if(grng()<(P.toLift<2?0.1:0.04)&&goInside(g,null,40))return;
 joinQueue(g,nextLift(g.pos));}
function leaveInside(g){const d=g.door||G.door,main=d===G.door;g.pos=[d[0]+.6,hAt(d[0]+.6,d[2]),d[2]];g.door=null;g.goal=null;feel(g,'😊');
 if(main){joinQueue(g,grng()<0.6?0:1);if(grng()<0.12&&roomAt(0))goTrain(g,0);}else joinQueue(g,nextLift(g.pos));}
// dusk and dawn: a word for the player; the lodge's sleepers come out in their own time in the morning
function nightfall(on){if(G.t<2)return;toast(on?tr('🌙 Good night! The lamps are on.'):tr('🌄 Good morning!'));emit(on?'night':'morning',null);}
// what to say about what a guest wants (the card)
function wantsText(g){if(g.ctrl||g.remote)return'';const N=needsOf(g),w=NEEDS.filter(n=>N[n]>=.5).sort((a,b)=>N[b]-N[a]).slice(0,2);return w.length?w.map(n=>tr(NEED_W[n])).join(' · '):tr('😊 Happy');}
// the bubble over a guest: a feeling just had, where they are going, or what they want badly
function bubbleOf(g){if(g.mood)return g.mood.e;if(g.ctrl||g.remote||g.hiding)return null;if(g.state==='toLodge'&&g.goal)return NEED_E[g.goal];if(g.state==='toSchool')return'🎓';if(g.state==='toy'&&g.toy&&g.toy.phase==='walk')return{cocoa:'☕',bonfire:'🔥',speaker:'🎶'}[g.toy.t.kind]||'☕';
 if(['ski','queue','toQueue','lift','toPiste','fallen'].includes(g.state)){const t=topNeed(g);if(t.v>=.75)return NEED_E[t.k];}return null;}

// ---------- simulation ----------
function simulate(dt){G.t+=dt;
 // the lifts run on a clock: the server's when playing together (so every device has its chairs in the same places
 // and a friend's skier sits in a real chair), else this device's own
 const shared=NET.clock();G.liftT=shared!=null?shared:(G.liftT||0)+dt;
 // the time of day runs on the same clock (plus the shared offset the time button moves); a jump plays as a quick
 // time-lapse, the sun racing across the sky, rather than a cut
 const tgt=((((G.liftT+G.dayOff)%CYC)+CYC)%CYC);if(G.dayS==null)G.dayS=tgt;else{const d=((tgt-G.dayS)%CYC+CYC)%CYC;G.dayS=d>CYC-4?tgt:(G.dayS+Math.min(d,dt*(1+Math.min(110,d*3))))%CYC;}
 G.clock=clockAt(G.dayS);const wasNight=G.night;G.night=isNightAt(G.clock);if(G.night!==wasNight)nightfall(G.night);
 // lift
 // (less the time a lift has stood still: liftfix.js, from the same clock, so every device agrees)
 for(const lf of G.lifts){const up=lf.up.len,speed=lf.T.speed,run=G.liftT-LIFTFIX.lost(lf.li,G.liftT);for(const c of lf.chairs){const prev=c.s;c.s=(c.base+speed*run)%lf.loop;
  if(prev<up&&c.s>=up){for(const g of c.riders){g.chair=null;g.pos=add(lf.topOut,scl(lf.L.perp,(grng()-.5)*1.6));g.pos[1]=hAt(g.pos[0],g.pos[2]);g.yaw=lf.yawL;
    if(g.ctrl){g.state='player';G.pl.v=0.5;const s0=G.paths[pickPath(g,lf.li)].s[1];g.yaw=Math.atan2(s0[0]-g.pos[0],s0[1]-g.pos[2]);toast(tr('⛷️ Off you go!'));emit('top',g.pos);WISHES.note('lift',1,lf.li);if(G.guests.some(o=>o.lead===g&&o.tagLift))WISHES.note('crew');}else{g.state='toPiste';g.path=GROUPS.path(g,lf.li)??pickPath(g,lf.li);GROUPS.top(g);}}c.riders=[];}
  if(c.s<prev){// passed the base: board
   // the first guests already standing in the queue board; anyone still walking up keeps their place
   if(c.friends)for(const[fg,f]of c.friends)if(G.t-f.t>0.5)c.friends.delete(fg);
   for(let j=0;j<lf.queue.length&&c.riders.length+(c.friends?c.friends.size:0)<lf.T.seats;){const g=lf.queue[j];if(!g.ready&&!g.ctrl){j++;continue;}lf.queue.splice(j,1);g.state='lift';g.chair=c;g.ready=false;c.riders.push(g);}}}
  lf.queue.forEach((g,j)=>{g.slot=j;});}
 railStep(dt);
 let fallen=0;for(const g of G.guests)if(g.state==='fallen')fallen++;
 if(G.crowd!==Q.crowd){const grow=Q.crowd>G.crowd;G.crowd=Q.crowd;if(grow)for(const g of G.guests)if(g.state==='inside'&&g.id<G.crowd)g.timer=gr(1,20);}
 for(const g of G.guests){if(g.id>=G.crowd&&!g.ctrl&&!g.remote&&!g.hiding&&['ski','toPiste','toQueue','queue','toLodge','fallen','toy','idle','toTrain','platform','boarding','school','toSchool','sled','regroup','lost','tag','event','sky'].includes(g.state)){unqueue(g);leaveTrain(g);g.toy=null;g.holding=false;g.help=false;g.lead=null;g.state='inside';g.pos=[...G.door];g.timer=1e9;}
  if(g.ctrl&&G.mode==='fps'&&['ski','toPiste','toQueue','toLodge','idle','toy','sled','regroup','lost','tag','event'].includes(g.state)){unqueue(g);g.toy=null;g.ev=null;g.arms=null;g.holding=false;g.help=false;g.lead=null;g.lostNext=false;G.pl.v=g.state==='ski'?g.v:0;g.state='player';}
  if(g.ctrl&&g.state==='player')continue;if(g.remote)continue;// (a friend rides it: net.js moves it)
  needStep(g,dt);
  switch(g.state){
   case 'ski':{const P=G.paths[g.path];const prevPos=g.pos;carve(g,P,dt,SNOW.speedK(g,P));if(g.d>=P.len){const sj=nearStation(g.pos,32);if(sj>=0&&!g.ctrl&&!g.grp&&!G.night&&topNeed(g).v<.7&&grng()<0.12&&roomAt(sj)){goTrain(g,sj);break;}if(g.ctrl)joinQueue(g,nextLift(g.pos));else afterRun(g,P);break;}
    const a=pathAt(P,g.d);const n=[-a.d[1],a.d[0]];const off=g.cu;const x=a.p[0]+n[0]*off,z=a.p[1]+n[1]*off;
    g.pos=[x,hAt(x,z),z];const mv=[x-prevPos[0],z-prevPos[2]];if(Math.hypot(mv[0],mv[1])>1e-4)g.yaw=angLerp(g.yaw,Math.atan2(mv[0],mv[1]),Math.min(1,dt*10));
    const pf=[0.0008,0.0012,0.0035,0.006,0.012][P.diff];if(!g.ctrl&&fallen<6&&grng()<pf*Math.min(3,(1+2*needsOf(g).tired)*SNOW.fallK(g,P))*dt){// (tired, bumps, powder: at most three times as likely)
g.state='fallen';g.fallT=0;fallen++;}break;}
   case 'toQueue':case 'queue':{const lf=G.lifts[g.lift||0];if(!lf.queue.includes(g))lf.queue.push(g);g.state='queue';const s=slotPos(lf,lf.queue.indexOf(g));g.ready=stepTo(g,s,2.2,dt);if(g.ready)g.yaw=angLerp(g.yaw,lf.yawL,Math.min(1,dt*6));break;}
   case 'toLodge':{if(stepTo(g,g.door||G.door,2.0,dt)){g.state='inside';g.timer=gr(12,30);}break;}
   // (asleep through the night unless a night owl: out again in the morning, a few at a time)
   case 'inside':{if(g.id>=G.crowd)break;if(G.night&&!g.owl){g.timer=Math.max(g.timer,2+g.id%40);break;}g.timer-=dt;if(g.timer<=0&&topNeed(g).v<.3){const d=g.door;leaveInside(g);GROUPS.out(g,d);}break;}
   case 'lift':{if(!g.chair){g.state='toQueue';break;}const c=g.chair,fr=c.friends&&c.friends.size?c.friends:null;
    if(!fr){seatOn(g,c,c.riders.indexOf(g),c.riders.length);break;}
    // friends sit where their devices put them; this device's riders take the seats left over
    const taken=new Set([...fr.values()].map(f=>f.seat));let k=c.riders.indexOf(g),seat=0;for(;seat<8;seat++){if(taken.has(seat))continue;if(k--<=0)break;}
    seatOn(g,c,seat,Math.max(G.lifts[c.li].T.seats,seat+1));break;}
   case 'toPiste':{const P=G.paths[g.path];const s=P.s[0];if((g.holding||stepTo(g,[s[0],0,s[1]],2.4,dt))&&!GROUPS.hold(g,dt))startSki(g,g.path,0);break;}
   case 'toTrain':{if(stepTo(g,g.spot,2.2,dt))g.state='platform';onPlat(g);break;}
   case 'platform':{const st=STATIONS[g.st];g.yaw=angLerp(g.yaw,Math.atan2(-st.side[0],-st.side[1]),Math.min(1,dt*4));g.pos[1]=st.y+.35;
    if(!g.ctrl&&(g.wait+=dt)>100)joinQueue(g,nearestLift(g.pos));break;}
   case 'boarding':{const t=TRAINS[g.train],st=STATIONS[g.st];if(!t||!t.S||t.S.at!==g.st){g.state='platform';leaveTrain(g);break;}
    if(stepTo(g,doorAt(g.train,t.riders.indexOf(g),st),2.6,dt))g.state='train';onPlat(g);break;}
   case 'train':break;// (railStep keeps them in their seats)
   // (up again after a while, unless the ski patrol is on its way: then they wait for it)
   case 'fallen':{g.fallT+=dt;if(g.fallT>55&&!g.patrolBy){g.state='ski';}break;}
   case 'buried':case 'scripted':case 'toy':case 'hidden':case 'carried':case 'school':case 'toSchool':case 'sled':case 'regroup':case 'lost':case 'tag':case 'event':case 'sky':break;// (missions.js, toys.js, patrol.js, skischool.js, sleds.js, groups.js, events.js and sky.js move these)
   case 'idle':default:{g.state='toQueue';}
  }}
}
// a run from the top of lift li that suits the guest's skill
// (weighted by the snow: fresh corduroy, or powder for the good skiers; beginners and children mostly take the green ones)
function pickPath(g,li=0){const c=[],all=[];G.paths.forEach((P,i)=>{if(!P.lifts.includes(li)||P.closed>G.t)return;all.push(i);if(g.skill>=[0,0,.4,.6,.75][P.diff])c.push(i);});let from=c.length?c:all;
 // (every run from here roped off: one anyway, so nobody is stuck at the top)
 if(!from.length)G.paths.forEach((P,i)=>{if(P.lifts.includes(li))from.push(i);});
 let tot=0;const w=from.map(i=>{const v=SNOW.appeal(g,G.paths[i])*(g.skill<.35&&G.paths[i].diff===0?3:1);tot+=v;return v;});let r=grng()*tot;for(let k=0;k<from.length;k++){if((r-=w[k])<=0)return from[k];}return from[from.length-1];}
// a rider in seat i of n on chair c (a friend's skier too: net.js seats it in the chair their device reports)
function seatOn(g,c,i,nr){const cp=chairPos(c),kind=G.lifts[c.li].T.kind;g.yaw=cp.fy;
 if(kind==='gondola')g.pos=cp.g.at([(i%2-.5)*.6,-2.62,(Math.floor(i/2)-1)*.45]);
 else if(kind==='tbar'){const q=cp.g.at([(i-(nr-1)/2)*.5,0,-.2]);g.pos=[q[0],hAt(q[0],q[2]),q[2]];}
 else g.pos=cp.g.at([(i-(nr-1)/2)*.42,-1.16-.42,.05]);}
function chairPos(c){const lf=G.lifts[c.li],up=lf.up.len;let p,fy;if(c.s<up){p=polyAt(lf.up,c.s);fy=lf.yawL;}else{p=polyAt(lf.dn,c.s-up);fy=lf.yawL+Math.PI;}
 // a stopped lift: the chairs (and whoever sits in them) swing on the cable
 const sw=LIFTFIX.sway(c.li)*Math.sin(G.t*2.3+c.ci*1.7);return{p,fy,g:new Grp(p,sw?m3mul(rY(fy),rX(sw)):rY(fy))};}

// ---------- player ----------
function playerFwd(g){return[Math.sin(g.yaw),0,Math.cos(g.yaw)];}
function treeHit(x,z){const xi=Math.floor(x),zi=Math.floor(z);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=G.TH.get((xi+i)+','+(zi+j));if(!a)continue;for(const t of a)if(Math.hypot(t[0]-x,t[1]-z)<0.32*t[2]+0.2)return true;}return false;}
function updatePlayer(g,dt){const P=G.pl;const K=G.keys;g.walking=!!P.walk;
 const steer=clamp((K.ArrowLeft||K.KeyA?1:0)-(K.ArrowRight||K.KeyD?1:0)+(P.joyX+(P.padX||0))*-1,-1,1);
 const jy=P.joyY+(P.padY||0);const brake=Math.max(K.ArrowDown||K.KeyS?1:0,jy>0.25?Math.min(1,jy):0,P.btnBrake?1:0,P.padBrake||0),push=Math.max(K.ArrowUp||K.KeyW?1:0,jy<-0.25?Math.min(1,-jy):0,P.btnPush?1:0);
 P.steer=mix(P.steer,steer,Math.min(1,dt*8));P.brake=brake;
 if(P.sled){SLEDS.step(g,dt,steer,push,brake);return;}
 if(P.walk){walkStep(g,dt,steer,push,brake);return;}
 // the arms and poles: a stroke about 1.4 times a second while pushing, finishing the stroke it is in when let go
 const pk=P.crash>0?0:push;P.pushK=mix(P.pushK||0,pk,Math.min(1,dt*(pk>(P.pushK||0)?10:4)));if(P.pushK>0.02||pk)P.pushPh=((P.pushPh||0)+dt*1.4)%1;else P.pushPh=0;
 if(P.crash>0){P.crash-=dt;P.v=0;return;}
 // the slope over a couple of metres, not brick by brick, so speed changes smoothly
 const f=playerFwd(g);const slope=clamp((groundAvg(g.pos[0]-f[0],g.pos[2]-f[2])-groundAvg(g.pos[0]+f[0]*1.5,g.pos[2]+f[2]*1.5))/2.5,-1.2,1.4);P.slope=slope;
 let a=9.8*0.5*slope-0.5-brake*8-0.011*P.v*P.v;if(push)a+=4.5*push*clamp((6-P.v)/2.5,0,1);
 // at ski school (skischool.js): a gentle glide down the beginners' slope, which is almost flat
 const les=SKISCHOOL.cruise(g);if(les)a=(les.v+push*1.2-P.v)*2-brake*8;
 // at the bottom of a lift (not pushing): the skier glides to a stop there, so its button stays to be pressed
 else if(!push&&nearLiftBase(g.pos,10)!=null)a=Math.min(a,-2.5-P.v*0.4);// pushing fades out toward 6 m/s instead of switching off (no speed flutter)
 P.v=clamp(P.v+a*dt,0,KID.vmax);
 g.yaw+=P.steer*(2.1-Math.min(P.v,16)*0.06)*dt;
 // hands off the steering: the skis gently follow the run
 if(les&&Math.abs(steer)<0.05)g.yaw=angLerp(g.yaw,les.yaw,Math.min(1,dt*2.6));
 else if(Math.abs(steer)<0.05&&P.v>1.5&&!(P.jy>0.3)){const to=runAhead(g.pos,f);if(to){g.yaw=angLerp(g.yaw,to.yaw,Math.min(1,dt*KID.assist*to.k));if(to.slow&&P.v>to.slow)P.v+=(to.slow-P.v)*Math.min(1,dt*2.5);}}
 const air=(P.jy||0)>0.6;// in the air over a jump: nothing to bump into
 // trees and rock steps ahead: the skier curves round them, smoothly and without stopping
 if(!air&&P.v>0.3){const look=1.4+P.v*0.4;if(!clearAhead(g,g.yaw,look)){const a=freeTurn(g,look);
  if(a!=null){g.yaw=angLerp(g.yaw,g.yaw+a,Math.min(1,dt*(3+P.v*0.4)));P.v*=Math.exp(-dt*0.5);}else P.v*=Math.exp(-dt*2.5);}}
 let fw=playerFwd(g),nx=g.pos[0]+fw[0]*P.v*dt,nz=g.pos[2]+fw[2]*P.v*dt;if(g.pos[0]<SKY.x){nx=clamp(nx,G0+2,G0+GS-2);nz=clamp(nz,G0+2,G0+GS-2);}
 // on the island, its edge is a soft wall: the skier slows and slides along it
 if(!openAt(nx,nz,2.5)){if(openAt(nx,g.pos[2],2.5))nz=g.pos[2];else if(openAt(g.pos[0],nz,2.5))nx=g.pos[0];else{nx=g.pos[0];nz=g.pos[2];}P.v*=Math.exp(-dt*4);}
 // right up against one: slide along it the way that is open, a little slower
 if(!air&&blockedAt(g,nx,nz)){const step=Math.hypot(nx-g.pos[0],nz-g.pos[2]);let moved=false;
  for(const a of[0.35,-0.35,0.7,-0.7,1.05,-1.05,1.4,-1.4]){const y=g.yaw+(P.steer<0?-a:a),x=g.pos[0]+Math.sin(y)*step,z=g.pos[2]+Math.cos(y)*step;
   if(!blockedAt(g,x,z)){nx=x;nz=z;g.yaw=angLerp(g.yaw,y,Math.min(1,dt*8));moved=true;break;}}
  if(!moved){nx=g.pos[0];nz=g.pos[2];g.yaw+=dt*2.5;}P.v*=Math.exp(-dt*(moved?1.2:3));
  if(treeHit(g.pos[0]+fw[0]*.7,g.pos[2]+fw[2]*.7)&&G.t-(G.bumpT||0)>1.5){G.bumpT=G.t;TOYS.bump(g,true);}}
 // stuck (pushing or on a slope, and not moving for a second and a half: a pit, a corner between steps and trees):
 // a hop to the nearest open snow round about, downhill if there is a choice
 const mv=Math.hypot(nx-g.pos[0],nz-g.pos[2]);P.stuckT=(push>0.2||slope>0.15)&&mv<0.3*dt&&!air?(P.stuckT||0)+dt:0;
 if(P.stuckT>1.5){P.stuckT=0;let best=null,bh=1e9;
  for(let r=1;r<=4&&!best;r+=0.75)for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=g.pos[0]+Math.sin(a)*r,z=g.pos[2]+Math.cos(a)*r;
   if(treeHit(x,z)||inHouse(x,z)||!openAt(x,z,2.5)||Math.abs(hAt(x,z)-g.pos[1])>2.5)continue;const h=hAt(x,z);if(h<bh){bh=h;best=[x,z,a];}}
  if(best){nx=best[0];nz=best[1];g.yaw=best[2];P.v=1.5;TOYS.puff([nx,hAt(nx,nz)+.3,nz],10,1.6,2);}}
 const hn=hAt(nx,nz);
 g.pos=[nx,g.pos[1]+(hn-g.pos[1])*Math.min(1,dt*14),nz];
 P.roll=mix(P.roll,-P.steer*Math.min(P.v/10,1)*KID.roll,Math.min(1,dt*3));
 // spring look back to centre when not dragging
 if(!P.dragging){P.lookYaw*=Math.pow(0.4,dt);P.lookPitch*=Math.pow(0.4,dt);}
}
// what the skier can't ski through: a tree, or a step up of more than a brick or two
function blockedAt(g,x,z){return treeHit(x,z)||hAt(x,z)-g.pos[1]>0.75;}
// ---------- walking: skis off, to wander about and explore ----------
// The stick (or ◀ ▶) turns, Go (▲) walks, a little slower uphill; Stop stands still. On foot you climb a brick step or
// two, but not through trees or into houses. The lift puts the skis back on.
const BLDS=()=>G.blds||(G.blds=[...HUTS.map(([x0,z0,w,d])=>[x0-.3,z0-.3,x0+w+.3,z0+d+.3]),[51.7,53.7,59.2,60.3],[44.8,56.8,48.2,60.2]]);
const inHouse=(x,z)=>BLDS().some(b=>x>b[0]&&x<b[2]&&z>b[1]&&z<b[3]);
function walkBlocked(g,x,z){return treeHit(x,z)||hAt(x,z)-g.pos[1]>1.3||inHouse(x,z);}
function walkStep(g,dt,steer,push,brake){const P=G.pl;P.pushK=0;P.pushPh=0;P.roll=mix(P.roll,0,Math.min(1,dt*4));P.slope=0;
 const f=playerFwd(g),up=clamp((groundAvg(g.pos[0]+f[0]*1.2,g.pos[2]+f[2]*1.2)-groundAvg(g.pos[0],g.pos[2]))/1.2,-1,1);
 // (on the pond's ice: slow to get going and slow to stop: a slide)
 const ice=BUILD.onIce(g.pos[0],g.pos[2])||skyIce(g.pos[0],g.pos[2]),tv=brake?0:push*(ice?3.4:2.7)*(1-Math.max(0,up)*.45);P.v=mix(P.v,tv,Math.min(1,dt*(ice?0.9:tv>P.v?5:9)));
 g.yaw+=steer*2.4*dt;
 let nx=g.pos[0]+f[0]*P.v*dt,nz=g.pos[2]+f[2]*P.v*dt;if(g.pos[0]<SKY.x){nx=clamp(nx,G0+2,G0+GS-2);nz=clamp(nz,G0+2,G0+GS-2);}
 if(!openAt(nx,nz,2.5)){nx=g.pos[0];nz=g.pos[2];}
 if(walkBlocked(g,nx,nz)){if(!walkBlocked(g,nx,g.pos[2]))nz=g.pos[2];else if(!walkBlocked(g,g.pos[0],nz))nx=g.pos[0];else{nx=g.pos[0];nz=g.pos[2];P.v*=Math.exp(-dt*6);}}
 g.pos=[nx,g.pos[1]+(hAt(nx,nz)-g.pos[1])*Math.min(1,dt*12),nz];
 if(!P.dragging){P.lookYaw*=Math.pow(0.4,dt);P.lookPitch*=Math.pow(0.4,dt);}}
// skis off or on (the 🥾 button, B): only while riding on the snow, not on a lift or a train
function setWalk(on,quiet){const g=G.sel,P=G.pl;on=!!on;if(P.walk===on&&!P.sled)return;if(on&&(!g||G.mode!=='fps'||g.state!=='player'))return;
 if(P.sled)SLEDS.drop(g);// (off the pulka: back on the rack)
 P.walk=on;if(g)g.walking=on;P.v=0;P.pushK=0;walkButton();if(!quiet){toast(on?tr('🥾 Skis off! Walk around and explore.'):tr('🎿 Skis on!'));emit('place',g&&g.pos);}}
function walkButton(){const b=$('bWalk');if(!b)return;const w=!!G.pl.walk;b.textContent=w?'🎿':'🥾';b.setAttribute('aria-pressed',String(w));b.dataset.tAria=w?'Skis on':'Walk';b.setAttribute('aria-label',tr(b.dataset.tAria));}
function clearAhead(g,yaw,look){let px=g.pos[0],pz=g.pos[2],py=g.pos[1];for(let d=.5;d<=look;d+=.5){const x=g.pos[0]+Math.sin(yaw)*d,z=g.pos[2]+Math.cos(yaw)*d,h=hAt(x,z);
  if(treeHit(x,z)||h-py>0.75)return false;px=x;pz=z;py=Math.max(h,py-1);}return true;}
// the smallest turn that clears the way, toward where the rider is steering (or the slope's way down)
function freeTurn(g,look){const P=G.pl,sd=P.steer>0.05?1:P.steer<-0.05?-1:(h2(Math.floor(g.pos[0]),Math.floor(g.pos[2]))<.5?1:-1);
 for(let a=.2;a<=1.6;a+=.2)for(const s of[sd,-sd])if(clearAhead(g,g.yaw+s*a,look))return s*a;return null;}
// the marked run under the rider: the heading toward a point a few metres down it, or null when off the runs. A slow run
// (the Troll Trail: tight bends) is followed round its bends, and holds the speed down so there is time to look around
function runAhead(p,f){let best=null;for(const P of G.paths){if(P.off)continue;for(let i=0;i<P.s.length-1;i++){const a=P.s[i],b=P.s[i+1],vx=b[0]-a[0],vz=b[1]-a[1],L2=vx*vx+vz*vz;
  const t=clamp(((p[0]-a[0])*vx+(p[2]-a[1])*vz)/L2,0,1),px=a[0]+vx*t,pz=a[1]+vz*t,d=Math.hypot(p[0]-px,p[2]-pz);if(d<P.w+4&&(!best||d<best.d)){const L=Math.sqrt(L2);best={d,P,at:P.c[i]+t*L,x:px,z:pz,dx:vx/L,dz:vz/L};}}}
 if(!best||best.dx*f[0]+best.dz*f[2]<0.2)return null;if(!best.P.slow)return{yaw:Math.atan2(best.x+best.dx*5-p[0],best.z+best.dz*5-p[2]),k:1};
 const to=best.at+4,q=pathAt(best.P,to),o=Math.max(0,to-best.P.len);return{yaw:Math.atan2(q.p[0]+best.dx*o-p[0],q.p[1]+best.dz*o-p[2]),k:2,slow:best.P.slow};}
function nearbyAction(g){if(!g||G.mode!=='fps')return null;if(g.state==='school')return SKISCHOOL.nearby(g);if(g.state==='queue')return LIFTFIX.nearby(g);if(g.state==='train'||g.state==='platform')return stopAct(g);if(['queue','lift','toTrain','platform','boarding','train','sky'].includes(g.state))return null;{const m=MISSIONS.nearby(g);if(m)return m;}
 let best=null,bd=2.8;for(const o of G.guests){if(o===g||o.state!=='fallen')continue;const d=Math.hypot(o.pos[0]-g.pos[0],o.pos[2]-g.pos[2]);if(d<bd){bd=d;best=o;}}
 if(best)return{type:'help',who:best,label:tr('🤝 Help {name}',{name:best.name})};
 {const e=EVENTS.nearby(g)||TROLL.nearby(g)||SKYISLE.nearby(g);if(e)return e;}{const k=GROUPS.nearby(g);if(k)return k;}{const t=TRASH.nearby(g);if(t)return t;}{const f=LIFTFIX.nearby(g);if(f)return f;}{const s=SLEDS.nearby(g);if(s)return s;}{const s=SKISCHOOL.nearby(g);if(s)return s;}
 {const li=nearLiftBase(g.pos,9);if(li!=null)return{type:'lift',li,label:tr('🚡 Ride the lift')};}
 {const j=nearStation(g.pos,7);if(j>=0)return{type:'train',st:j,label:tr('🚂 Take the train')};}return null;}
// the lift nearest p whose bottom station is within r metres, or null
function nearLiftBase(p,r){let best=null,bd=r;for(const lf of G.lifts){const d=Math.hypot(p[0]-lf.L.A[0],p[2]-lf.L.A[2]);if(d<bd){bd=d;best=lf.li;}}return best;}
// on the platform and on the train: where to get off, a picture and a name; a tap changes it to the stop after
function stopAct(g){const st=STATIONS[g.dest];return st?{type:'stop',label:tr('🚉 Off at: {station}',{station:`${st.icon} ${tr(st.name)}`}),run(){const n=STATIONS.length;let d=(g.dest+1)%n;if(g.state==='platform'&&d===g.st)d=(d+1)%n;g.dest=d;emit('place',null);}}:null;}
// what the button does: what is nearby, or what it showed a moment ago (a tap that lands just after the skier slid
// out of reach still counts)
function doAction(){if(G.mode==='drive'){const h=DRIVE.action();if(h)h.run();return;}const g=G.sel;let a=nearbyAction(g);if(!a&&G.lastAct&&G.t-G.lastAct.t<2&&(G.lastAct.a.type==='lift'||G.lastAct.a.type==='train'))a=G.lastAct.a;if(!a)return;G.lastAct=null;if(a.run){a.run();return;}
 if(a.type==='help'){a.who.state='ski';G.assists++;WISHES.note('help');emit('help',a.who.pos);TOYS.give(3,tr('{name} is up again!',{name:a.who.name}),a.who.pos);a.who.waveT=2.5;}
 if(a.type==='lift'){const lf=G.lifts[a.li];setWalk(false,true);unqueue(g);g.lift=a.li;g.state='queue';g.ready=true;lf.queue.unshift(g);g.pos=slotPos(lf,0);g.yaw=lf.yawL;G.pl.v=0;toast(tr('🚡 Wait for the chair…'));emit('queue',g.pos);}
 if(a.type==='train'){goTrain(g,a.st);g.dest=(a.st+1)%STATIONS.length;g.pos=[...g.spot];g.state='platform';G.pl.v=0;toast(tr('🚉 Wait for the train…'));emit('queue',g.pos);}}
function releaseToAI(g){g.ctrl=false;g.walking=false;if(SKYISLE.keep(g))return;if(['queue','lift','toTrain','platform','boarding','train','school','toSchool'].includes(g.state))return;if(SKISCHOOL.keep(g))return;
 let best=null;G.paths.forEach((P,pi)=>{P.s.forEach((s,i)=>{const d=Math.hypot(s[0]-g.pos[0],s[1]-g.pos[2]);if(!best||d<best.d)best={d,pi,dd:P.c[i]};});});
 if(best&&best.d<6){g.state='ski';g.path=best.pi;g.d=best.dd;g.v=Math.max(2.5,Math.min(G.pl.v,4+g.skill*4));}else joinQueue(g,nearestLift(g.pos));}

// ---------- camera ----------
function isoCam(){const I=G.iso;const d=[Math.sin(I.yaw)*Math.cos(ISO_PITCH),Math.sin(ISO_PITCH),Math.cos(I.yaw)*Math.cos(ISO_PITCH)];return{target:I.target,dir:d,halfH:I.halfH};}
// Calm camera for young players: limits on speed, lean and blur, and how quickly the eye follows the ground
const KID={vmax:14,roll:0.03,blur:0.12,eyeRate:1.6,follow:true,tiltRate:1.8,tilt:0.22,assist:1.2};
// the ground under the rider, averaged over about a metre and without the studs, so bricks don't jolt the view
function groundAvg(x,z){let s=0;for(const[a,b]of[[0,0],[.6,0],[-.6,0],[0,.6],[0,-.6]])s+=surfAt(x+a,z+b);return s/5;}
function eyeTarget(g){if((g.state==='lift'&&G.lifts[g.lift||0].T.kind!=='tbar')||g.state==='train'||g.state==='platform'||g.state==='sky')return g.pos[1];return groundAvg(g.pos[0],g.pos[2]);}
// once a frame, for the guest being ridden: ease the eye height and the downhill tilt toward the terrain
function updateEye(dt){const g=G.sel,P=G.pl;if(!g)return;const f=playerFwd(g);
 const onCable=(g.state==='lift'&&G.lifts[g.lift||0].T.kind!=='tbar')||g.state==='train'||g.state==='sky';
 const sl=g.state==='player'?clamp((groundAvg(g.pos[0]-f[0],g.pos[2]-f[2])-groundAvg(g.pos[0]+f[0]*1.5,g.pos[2]+f[2]*1.5))/2.5,-1,1.2):g.state==='lift'||g.state==='train'||g.state==='sky'?0:0.35;
 if(P.slS==null)P.slS=sl;P.slS+=(sl-P.slS)*(1-Math.exp(-dt*KID.tiltRate));
 const ty=eyeTarget(g);if(P.eyeY==null||Math.abs(P.eyeY-ty)>4)P.eyeY=ty;
 // ride the run's average slope at the current speed, then ease out the bumps on top of it (no lag on long slopes)
 if(P.vS==null)P.vS=P.v;P.vS+=(P.v-P.vS)*(1-Math.exp(-dt*2));
 if(g.state==='player'&&KID.follow)P.eyeY-=P.slS*P.vS*dt;
 P.eyeY+=(ty-P.eyeY)*(1-Math.exp(-dt*(onCable?20:KID.eyeRate)));
 const tp=-Math.atan(P.slS)*KID.tilt;if(P.tilt==null)P.tilt=tp;P.tilt+=(tp-P.tilt)*(1-Math.exp(-dt*KID.tiltRate));}
// ---------- riding view: third person (a camera behind the skier, the default) or first person (the skier's eyes) ----------
// G.view is the choice, G.vk glides between them (1 = behind), so switching is a move, not a cut.
function setWorld(w){G.world=w;rt.hide=new Set([w==='isle'?'far':'isle']);try{localStorage.setItem('brickslope.world',w);}catch{}document.querySelectorAll('[data-world]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.world===w)));}
function setView(v){G.view=v;try{localStorage.setItem('brickslope.view',v);}catch{}const b=$('bView');if(b)b.textContent=v==='third'?'🎥':'👀';}
// the camera behind: it turns after the skier a little late (so turns feel smooth), is pulled in where a tree or the
// slope would come between, and dragging orbits it around the skier
// inside a tree's branches (with a little room), for the camera
function inTree(q){const xi=Math.floor(q[0]),zi=Math.floor(q[2]);for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const a=G.TH.get((xi+i)+','+(zi+j));if(!a)continue;
 for(const t of a)if(Math.hypot(t[0]-q[0],t[1]-q[2])<0.7*t[2]+0.35&&q[1]<hAt(t[0],t[1])+2.3*t[2]+0.3)return true;}return false;}
// how far back the camera can be along a direction before a tree or the snow is in the way
function clearance(F,back,D){for(let s=0.8;s<=D;s+=0.35){const q=add(F,scl(back,s));if(q[1]<hAt(q[0],q[2])+0.5||inTree(q))return s-0.4;}return D;}
function updateChase(g,dt){const P=G.pl,lift=g.state==='lift'||g.state==='train';
 {const R=g.state==='train'?railEye(g):null;P.railK=clamp((P.railK||0)+(R&&R.near?dt:-dt)/1.1,0,1);}
 // (waiting on a platform: down the line, to where the train comes from, not at the station house's roof)
 const st=g.state==='platform'||g.state==='boarding'?STATIONS[g.st]:null;
 const want=(st?Math.atan2(-st.dir[0]-st.side[0]*.3,-st.dir[1]-st.side[1]*.3):g.yaw+(g.yo||0))+P.lookYaw;if(P.chYaw==null)P.chYaw=want;P.chYaw=angLerp(P.chYaw,want,1-Math.exp(-dt*(lift?1.5:3.2)));
 const D=lift?6.5:5.2,a0=clamp((lift?0.42:0.34)-P.lookPitch*0.6,0.08,1.1),F=chaseFocus(g);
 const dirAt=(a)=>[-Math.sin(P.chYaw)*Math.cos(a),Math.sin(a),-Math.cos(P.chYaw)*Math.cos(a)];
 // the usual place if it is clear; else higher up, looking down over the trees; else as far back as it can be
 let a=a0,d=clearance(F,dirAt(a0),D);
 if(d<D*0.8)for(const up of[0.3,0.6,0.9]){const a1=Math.min(1.25,a0+up),d1=clearance(F,dirAt(a1),D);if(d1>d+0.3){a=a1;d=d1;}if(d1>=D*0.8)break;}
 d=Math.max(1.4,d);
 if(P.chD==null){P.chD=d;P.chA=a;}
 P.chD+=(d-P.chD)*(1-Math.exp(-dt*(d<P.chD?10:1.5)));P.chA+=(a-P.chA)*(1-Math.exp(-dt*3));}
function chaseFocus(g){const P=G.pl,o=g.off||[0,0,0],mine=g===G.sel&&P.eyeY!=null;
 return[g.pos[0]+o[0],(mine&&g.state!=='lift'&&g.state!=='train'?P.eyeY+(P.jy||0)*0.7:g.pos[1]+o[1]+(g.jy||0))+1.1,g.pos[2]+o[2]];}
// a passenger in or by a tunnel: the camera down on the rails behind the wagon, under the roof (the usual one would be out
// on the mountain); k: how far it has glided there
function railEye(g){const t=TRAINS[g.train],n=t?t.riders.indexOf(g):-1;if(n<0||!t.S)return null;const s=t.S.s-2.5*seatCar(n)+seatZ(n);let near=false;for(let d=-5;d<=9;d+=2)if(tunAt(s+d)){near=true;break;}
 const b=s-3.6,a=trackAt(b),F=chaseFocus(g),wd=inCave(s)?1:0;return{near,eye:[a.p[0],thAt(b)+2.3+.35*wd,a.p[1]],F};}
function chaseOf(g){let C=chaseOut(g);const P=G.pl;{const S=SKYISLE.eye(g);if(S.k>.001)C={eye:vmix(C.eye,S.eye,S.k),yaw:S.yaw,pitch:mix(C.pitch,S.pitch,S.k),roll:0};}if(g.state!=='train'||!(P.railK>.001))return C;const R=railEye(g);if(!R)return C;
 const e=R.eye,F=R.F,yaw=Math.atan2(F[0]-e[0],F[2]-e[2])+P.lookYaw,pitch=-Math.atan2(e[1]-F[1]-.3,Math.hypot(F[0]-e[0],F[2]-e[2]))+.12+P.lookPitch*.6,k=ease(P.railK);
 return{eye:vmix(C.eye,e,k),yaw:angLerp(C.yaw,yaw,k),pitch:mix(C.pitch,pitch,k),roll:0};}
function chaseOut(g){const P=G.pl,yaw=P.chYaw??g.yaw,a=P.chA??0.34,d=P.chD??5.2,F=chaseFocus(g);
 const eye=add(F,[-Math.sin(yaw)*Math.cos(a)*d,Math.sin(a)*d,-Math.cos(yaw)*Math.cos(a)*d]);eye[1]=Math.max(eye[1],hAt(eye[0],eye[2])+0.5);
 // looking a little above the skier, so they sit low in the picture with the slope ahead in view
 return{eye,yaw,pitch:-Math.atan2(eye[1]-F[1],Math.hypot(eye[0]-F[0],eye[2]-F[2]))+0.16,roll:0};}
// what the screen shows while riding: between the two views
function viewEye(g){const k=G.vk;if(k<=0.001)return eyeOf(g);const C=chaseOf(g);if(k>=0.999)return C;const E=eyeOf(g),e=ease(k);
 return{eye:vmix(E.eye,C.eye,e),yaw:angLerp(E.yaw,C.yaw,e),pitch:mix(E.pitch,C.pitch,e),roll:mix(E.roll,0,e)};}
function eyeOf(g){const f=playerFwd(g);const P=G.pl;const mine=g===G.sel&&P.eyeY!=null;
 const o=g.off||[0,0,0];if(g.state==='lift'||g.state==='train')return{eye:[g.pos[0]+o[0],(mine?P.eyeY:g.pos[1]+o[1])+1.25,g.pos[2]+o[2]],yaw:g.yaw+(g.yo||0)+(g.ctrl?P.lookYaw:0),pitch:-0.12+(g.ctrl?P.lookPitch:0),roll:0};
 const sit=g.ctrl&&P.crash>0?Math.sin(Math.min(P.crash,1.8)/1.8*Math.PI)*0.25:0;
 const base=mine?[g.pos[0]+o[0],P.eyeY+(P.jy||0),g.pos[2]+o[2]]:add(g.pos,[o[0],o[1]+(g.jy||0),o[2]]);
 return{eye:add(add(base,[0,1.12*(g.app.scale||1)-sit+(g.walking?.14:0)-(g.sled?g.sled.sit?.42:-.14:0),0]),scl(f,g.walking?.12:.3)),yaw:g.yaw+(g.yo||0)+(g.ctrl?P.lookYaw:0),pitch:-0.22+(mine?P.tilt:-Math.atan(0.35)*KID.tilt)+(g.ctrl?P.lookPitch:0),roll:g.ctrl?P.roll:0};}
function camera(){const k=G.k,I=isoCam();
 let target=I.target,dir=I.dir,halfH=I.halfH,fov=2.6,up=[0,1,0];
 const drv=G.mode==='drive'||G.mode==='dleave';if(k>0&&(G.sel||drv)){const E=drv?DRIVE.eye():viewEye(G.sel);const look=[Math.sin(E.yaw)*Math.cos(E.pitch),Math.sin(E.pitch),Math.cos(E.yaw)*Math.cos(E.pitch)];
  const fovF=mix(innerWidth<innerHeight?88:70,innerWidth<innerHeight?78:64,ease(G.vk));const tF=add(E.eye,look),hF=Math.tan(fovF*Math.PI/360);const e1=ease(k),e2=ease(smooth(0.08,1,k)),e3=ease(smooth(0.3,1,k));
  target=vmix(I.target,tF,e1);dir=norm(vmix(I.dir,scl(look,-1),e2));fov=Math.exp(mix(Math.log(2.6),Math.log(fovF),e3));halfH=Math.exp(mix(Math.log(I.halfH),Math.log(hF),e1));
  const right=norm(cross(look,[0,1,0]));const upF=norm(add(cross(right,look),scl(right,-E.roll)));up=norm(vmix([0,1,0],upF,e3));}
 const dist=halfH/Math.tan(fov*Math.PI/360);let pos=add(target,scl(dir,dist));
 if(k>0&&k<1){const gh=hAt(pos[0],pos[2])+0.8*(1-k);if(pos[1]<gh)pos[1]=gh;}
 return{pos,target,up,fov,near:Math.max(0.04,dist-160),far:dist+700,dist,k};}

// ---------- dynamic drawing ----------
const DYN={cast:{box:[],cyl:[],cone:[],sph:[],stud:[]},nocast:{box:[],cyl:[],cone:[],sph:[],stud:[]}};
// The trains run on the lifts' clock (shared when playing together), on one timetable a third of a lap apart: from each
// station to the next one speeding up, rolling and slowing down, then waiting while passengers get off and on
const TRAINS=[{eng:C.red,cars:[C.blue,C.yellow,C.green]},{eng:C.green,cars:[C.orange,C.azure,C.red]},{eng:C.blue,cars:[C.red,C.yellow,C.orange]}].map(t=>Object.assign(t,{riders:Array(6).fill(null),next:0,S:null}));
// (each leg as a table: how long it takes to every quarter metre, never faster than the place allows, 2.4 m/s through the
// crystal cave, and never speeding up or braking harder than R.a)
const RAIL=(()=>{const R={dwell:10,v:4.5,slow:2.4,a:.6,dx:.25,legs:[]};let P=0;
 STATIONS.forEach((st,j)=>{const nx=STATIONS[(j+1)%STATIONS.length],L=((nx.stop-st.stop)%TRACK.len+TRACK.len)%TRACK.len,n=Math.round(L/R.dx),dx=L/n,v=new Float64Array(n+1),t=new Float64Array(n+1);
  for(let i=1;i<n;i++){const d=(st.stop+i*dx)%TRACK.len;v[i]=inCave(d)||inCave(d-6)?R.slow:R.v;}
  for(let i=1;i<=n;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]*v[i-1]+2*R.a*dx));for(let i=n-1;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]*v[i+1]+2*R.a*dx));
  for(let i=1;i<=n;i++)t[i]=t[i-1]+2*dx/(v[i]+v[i-1]);
  R.legs.push({L,dx,v,t,T:t[n]});P+=R.dwell+t[n];});
 R.period=P;return R;})();
function trainAt(k,t=G.liftT||0){const P=RAIL.period;let tt=(((t+k*P/TRAINS.length)%P)+P)%P;
 for(let j=0;j<STATIONS.length;j++){const st=STATIONS[j],lg=RAIL.legs[j];
  if(tt<RAIL.dwell)return{s:st.stop,v:0,at:j,left:RAIL.dwell-tt};tt-=RAIL.dwell;
  if(tt<lg.T){let a=0,b=lg.t.length-1;while(b-a>1){const m=(a+b)>>1;if(lg.t[m]<=tt)a=m;else b=m;}
   const u=tt-lg.t[a],acc=(lg.v[b]-lg.v[a])/Math.max(1e-6,lg.t[b]-lg.t[a]);return{s:st.stop+a*lg.dx+lg.v[a]*u+.5*acc*u*u,v:lg.v[a]+acc*u,at:-1};}tt-=lg.T;}
 return{s:STATIONS[0].stop,v:0,at:0,left:0};}
// car i of a train (0 the engine) when the engine is at s along the track
function carPose(s,i){const c=s-i*2.5,f=trackAt(c+.8).p,b=trackAt(c-.8).p,x=(f[0]+b[0])/2,z=(f[1]+b[1])/2,yaw=Math.atan2(f[0]-b[0],f[1]-b[1]);
 return{x,z,y:thAt(c)+.22,yaw,g:new Grp([x,thAt(c)+.22,z],rY(yaw))};}
// seat n: two to a wagon
const seatCar=n=>1+(n>>1),seatZ=n=>n&1?-.45:.45;
function doorAt(k,n,st){const c=carPose(TRAINS[k].S.s,seatCar(n)),z=seatZ(n);const p=c.g.at([0,0,z]);return[p[0]+st.side[0]*1.3,st.y+.35,p[2]+st.side[1]*1.3];}
function platSpot(st){const u=1.5+grng()*(st.L-3),o=1.5+grng()*.8;return[st.a[0]+st.dir[0]*u+st.side[0]*o,st.y+.35,st.a[1]+st.dir[1]*u+st.side[1]*o];}
const onPlat=g=>{const st=STATIONS[g.st];if(st&&inRect(st.plat,g.pos[0],g.pos[2]))g.pos[1]=st.y+.35;};
// a guest off to catch a train at station j, going to another one
function goTrain(g,j){unqueue(g);g.state='toTrain';g.st=j;g.dest=(j+1+Math.floor(grng()*(STATIONS.length-1)))%STATIONS.length;g.spot=platSpot(STATIONS[j]);g.wait=0;}
// a platform takes six waiting at most (a train has six seats)
const roomAt=j=>G.guests.filter(g=>(g.state==='toTrain'||g.state==='platform')&&g.st===j).length<6;
function nearStation(p,r){let bi=-1,bd=r;STATIONS.forEach((st,j)=>{const d=Math.hypot(st.mid[0]+st.side[0]*1.6-p[0],st.mid[1]+st.side[1]*1.6-p[2]);if(d<bd){bd=d;bi=j;}});return bi;}
function leaveTrain(g){for(const t of TRAINS){const n=t.riders.indexOf(g);if(n>=0)t.riders[n]=null;}}
function alight(g,k,st){g.train=null;g.pos=doorAt(k,TRAINS[k].riders.indexOf(g),st);g.yaw=Math.atan2(st.side[0],st.side[1]);
 if(g.ctrl){g.state='player';G.pl.v=0;toast(tr('🚉 Here we are!'));emit('train',g.pos);WISHES.note('train');}
 else if(st===STATIONS[0]&&grng()<.35)g.state='toLodge';else joinQueue(g,nearestLift(g.pos));}
// Where train k is now: on the timetable, unless the player drives it (its own place, t.drive) or it is behind or
// ahead of the timetable (t.off metres) since: it catches up gently while it rolls (letting no one on or off until
// it does), and it waits behind any train in its way. Driving one is this device's own: on the others it keeps
// to the timetable.
const modL=d=>((d%TRACK.len)+TRACK.len)%TRACK.len;
const TRAIN_GAP=9.5;// (engine front to the last wagon's back, and a little)
function trainState(k,dt){const t=TRAINS[k];if(t.drive)return t.drive.S;
 if(t.rem){const r=t.rem;let at=-1;if(r.v<.4)STATIONS.forEach((st,j)=>{const o=modL(r.s-st.stop);if(Math.min(o,TRACK.len-o)<3.5)at=j;});return{s:r.s,v:r.v,at,left:at>=0?5:0};}// (a friend drives it)
 const T=trainAt(k);let S=T;
 if(t.off){if(T.v>.3){const r=Math.min(Math.abs(t.off),dt*(t.off>0?2.5:T.v*.5));t.off-=Math.sign(t.off)*r;}if(Math.abs(t.off)<.05)t.off=0;
  S={s:modL(T.s-t.off),v:T.v,at:Math.abs(t.off)<.5?T.at:-1,left:T.left};}
 for(const o of TRAINS){if(o===t)continue;const os=o.drive?o.drive.S:o.S;if(!os)continue;const g=modL(os.s-S.s)-TRAIN_GAP;
  if(g<4){const h=4-g;t.off=(t.off||0)+h;S={s:modL(S.s-h),v:0,at:-1,left:0};}}
 return S;}
// free rails ahead of a train at s (to the back of the next one)
function railAhead(k,s){let m=1e9;TRAINS.forEach((o,j)=>{if(j===k)return;const os=o.drive?o.drive.S:o.S;if(os)m=Math.min(m,modL(os.s-s)-TRAIN_GAP);});return m;}
// a friend drives train k (net.js): where it is along the track on their device (st.ts, st.v), or null when they let
// go, after which it catches up with the timetable here as after our own driving
function trainRemote(k,st){const t=TRAINS[k];if(!t||t.drive)return;
 if(st){t.rem={s:modL(st.ts),v:st.v};t.off=0;return;}
 if(t.rem){let o=modL(trainAt(k).s-t.rem.s);if(o>TRACK.len/2)o-=TRACK.len;t.off=o;t.rem=null;}}
// a vehicle a friend drives, on its way to the module that has it (net.js calls this every frame while they drive it,
// and once with st null when they stop)
function vehRemote(kind,i,st,who){if(kind==='heli'||kind==='sled')PATROL.remote(kind,i,st,who);else if(kind==='cat')SNOW.remote(i,st,who);else if(kind==='train')trainRemote(i,st);}
// driving a train (drive.js): Go and Stop; stopped at a platform, the passengers get off and on
function trainVeh(k){const t=TRAINS[k],eng=()=>carPose((t.S||trainAt(k)).s,0);
 return{obj:t,icon:'🚂',hello:'🚂 You drive the train! Stop at the stations for the passengers.',
  ui:{push:'Go',pull:'Stop',keys:'▲ go · ▼ stop · E whistle · V camera · Esc back'},
  take(){const S=t.S||trainAt(k);t.drive={s:S.s,v:S.v,at:-1,S:{s:S.s,v:S.v,at:-1,left:0}};t.off=0;emit('train',this.pos());},
  abort(){t.drive=null;t.off=0;},// (another world: back on the timetable at once)
  by:()=>NET.driverOf('train',k),net(){const d=t.drive,c=eng();return{veh:4,vi:k,p:[c.x,c.y,c.z],yaw:c.yaw,ts:d.s,v:d.v};},
  release(){const d=t.drive;t.drive=null;let o=modL(trainAt(k).s-d.s);if(o>TRACK.len/2)o-=TRACK.len;t.off=o;t.S=trainState(k,0);},
  pos(){const c=eng();return[c.x,c.y,c.z];},yaw:()=>eng().yaw,
  cockpit(){const c=eng();return{eye:c.g.at([0,1.62,-.55]),yaw:c.yaw,pitch:-.12,roll:0};},
  chase:{D:8,up:1.4,a:.32,look:.06},
  // in or by a tunnel the camera stays down on the rails behind the engine, under the roof (from up the usual way
  // it would be in the hillside)
  chaseEye(){const s=(t.S||trainAt(k)).s,b=s-6;if(!tunAt(s+2)&&!tunAt(b)&&!tunAt(s-2.5))return null;const a=trackAt(b),c=eng(),e=[a.p[0],thAt(b)+2.45,a.p[1]],F=[c.x,c.y+1.3,c.z];
   const yaw=Math.atan2(F[0]-e[0],F[2]-e[2])+G.pl.lookYaw;return{eye:e,yaw,pitch:-Math.atan2(e[1]-F[1],Math.hypot(F[0]-e[0],F[2]-e[2]))+G.pl.lookPitch*.5,roll:0};},
  step(dt,inp){const d=t.drive,want=inp.down>.1?0:Math.max(0,inp.go,inp.up)*9;
   d.v=mix(d.v,want,Math.min(1,dt*(want<d.v?(inp.down>.1?2.2:.5):.45)));
   const room=railAhead(k,d.s);d.v=Math.min(d.v,Math.max(0,(room-2)*.9));// (never into the train ahead)
   d.s=modL(d.s+d.v*dt);
   let at=-1;if(d.v<.4)STATIONS.forEach((st,j)=>{const o=modL(d.s-st.stop);if(Math.min(o,TRACK.len-o)<3.5)at=j;});
   if(at>=0&&d.at!==at){toast(tr('🚉 {station}! Everyone off and on!',{station:tr(STATIONS[at].name)}));emit('train',this.pos());}
   d.at=at;d.S={s:d.s,v:d.v,at,left:at>=0?5:0};},
  sound:()=>t.drive&&t.drive.v>.5?['engine',2.2]:null,
  action(){return{label:tr('🚂 Whistle'),run:()=>emit('train',this.pos())};},
  hud(){const d=t.drive;let best=null,bd=1e9;STATIONS.forEach((st,j)=>{const o=modL(st.stop-d.s);if(o>2&&o<bd){bd=o;best=st;}});
   return best?DRIVE.arrow([best.mid[0],0,best.mid[1]],`🚉 ${tr(best.name)}`):false;}};}
// tapping a train: its card
function trainTap(x,y){let best=-1,bd=56;TRAINS.forEach((t,k)=>{if(!t.S)return;const c=carPose(t.S.s,0),s=project([c.x,c.y+1,c.z]);const d=Math.hypot(s[0]-x,s[1]-y);if(s[2]<1&&d<bd){bd=d;best=k;}});
 if(best<0)return false;const t=TRAINS[best];emit('train',t.S?trainVeh(best).pos():null);
 showVehCard({title:'🚂 Train',go:['🎮 Drive!',()=>DRIVE.start(trainVeh(best))],extra:()=>null,
  status:()=>{const S=t.S||{},by=NET.driverOf('train',best);return t.drive?tr('🎮 You are driving it'):by?tr('🎮 {friend} is driving it',{friend:by}):S.at>=0?tr('🚉 At {station}',{station:tr(STATIONS[S.at].name)}):tr('🚂 On its way');}},x,y);return true;}
function railStep(dt){
 TRAINS.forEach((t,k)=>{const S=t.S=trainState(k,dt);
  t.riders.forEach((g,n)=>{if(!g)return;if(g.remote||g.train!==k||(g.state!=='train'&&g.state!=='boarding')){t.riders[n]=null;return;}
   if(g.state==='train'){const c=carPose(S.s,seatCar(n));g.pos=c.g.at([0,.3,seatZ(n)]);g.yaw=c.yaw;}});
  if(S.at<0||G.t<t.next)return;
  const st=STATIONS[S.at];
  // first everyone for this station gets off, one at a time; then those waiting get on while there are seats
  const off=t.riders.find(g=>g&&g.state==='train'&&g.dest===S.at);
  if(off&&S.left>.8){alight(off,k,st);t.riders[t.riders.indexOf(off)]=null;t.next=G.t+.45;return;}
  if(S.left<1.6){t.riders.forEach((g,n)=>{if(g&&g.state==='boarding'){g.state='platform';t.riders[n]=null;}});return;}
  const free=t.riders.indexOf(null);if(free<0||off)return;
  const w=G.guests.find(g=>g.state==='platform'&&g.st===S.at&&g.ctrl)||G.guests.find(g=>g.state==='platform'&&g.st===S.at&&!g.remote);
  if(w){w.state='boarding';w.train=k;t.riders[free]=w;t.next=G.t+.35;}});}
function drawTrain(k){const t=TRAINS[k],{s,v}=t.S||trainAt(k);
 for(let i=0;i<=t.cars.length;i++){const c=carPose(s,i),g=c.g;
  g.box([0,.35,0],[1.0,.2,i?1.9:2.1],C.black,MAT(.6));
  for(const wz of i?[-.6,.6]:[-.65,0,.65])for(const sx of[-1,1])g.cyl([sx*.52,.27,wz],[.42,.1,.42],C.red,MAT(.6),rZ(Math.PI/2));
  if(!i){// the engine: a boiler and cab, yellow trim, a puffing chimney
   g.cyl([0,.82,.35],[.8,1.3,.8],t.eng,MAT(.85),rX(Math.PI/2));g.cyl([0,.82,1.01],[.62,.06,.62],C.yellow,MAT(.8),rX(Math.PI/2));
   g.cyl([0,1.4,.75],[.26,.55,.26],C.black,MAT(.6));g.cyl([0,1.7,.75],[.38,.1,.38],C.yellow,MAT(.8));g.sph([0,1.25,.15],[.34,.26,.34],C.yellow,MAT(.8));
   if(DRIVE.cockpit(t)){g.box([0,.7,-.6],[1.0,.5,.8],t.eng,MAT(.85));for(const sx of[-1,1])g.box([sx*.48,1.0,-.6],[.06,.6,.8],t.eng,MAT(.85));}// (from the driver's seat: the cab's sides only)
   else{g.box([0,1.05,-.6],[1.0,1.2,.8],t.eng,MAT(.85));g.box([0,1.25,-.6],[1.03,.38,.5],C.glass,MAT(1,0,3));g.box([0,1.7,-.6],[1.2,.1,1.0],C.black,MAT(.6));}
   g.box([0,.28,1.15],[.9,.2,.2],C.yellow,MAT(.8));g.sph([0,.82,1.06],[.18,.18,.08],C.warm,MAT(.5,2),I3,false);
   if(!tunAt(s))for(let n=v>0.1?6:3,q=0;q<n;q++){const a=(G.t*(v>0.1?1.4:.5)+q/n)%1,r=.22+a*.45;g.sph([(h2(q,3)-.5)*.3*a,1.9+a*(v>0.1?1.0:1.8),.75-a*v*.35],[r,r,r],C.white,MAT(.05,.2),I3,false);}}
  else{// a wagon: low sides, two benches (the passengers are guests, drawn with the others)
   const col=t.cars[i-1];g.box([0,.62,0],[1.0,.34,1.9],col,MAT(.85));g.box([0,.82,0],[1.04,.06,1.94],C.white,MAT(.5));
   for(const z of[-.45,.45])g.box([0,.6,z-.12],[.8,.12,.36],C.wood2,MAT(.4));}}}
function drawDynamic(cam){TGT=DYN;for(const g of['cast','nocast'])for(const t of TYPES)DYN[g][t].length=0;
 // the chairs: only the lifts in view (lf.bs: round the whole line), only the chairs in view, the far ones as a seat
 // and its hanger (a chair a few pixels across shows no more)
 const VW=viewOf(cam),fb=Math.pow(2,Q.figBias),cm=Q.shadows?4:2;
 for(const lf of G.lifts){const T=lf.T,w=T.seats*.42+.07;
  if(!lf.bs){const pts=[...lf.up.P||[],...lf.dn.P||[]];if(pts.length){const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const q of pts)for(let a=0;a<3;a++){mn[a]=Math.min(mn[a],q[a]);mx[a]=Math.max(mx[a],q[a]);}const c=[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2-1,(mn[2]+mx[2])/2];lf.bs={c,r:Math.hypot(mx[0]-c[0],mx[1]-c[1],mx[2]-c[2])+3};}else lf.bs={c:[0,0,0],r:1e9};}
  if(!sphereIn(VW.P,lf.bs.c,lf.bs.r+cm))continue;
  for(const c of lf.chairs){const cp=chairPos(c),g=cp.g,upSide=c.s<lf.up.len;
  if(!sphereIn(VW.P,[cp.p[0],cp.p[1]-1.2,cp.p[2]],2+cm))continue;
  if(!c.riders.length&&!(G.sel&&G.sel.chair===c)&&VW.k/Math.max(1,len(sub(cp.p,cam.pos)))/fb<4){
   if(T.kind==='gondola')g.box([0,-1.9,0],[1.5,1.5,1.6],lf.col,MAT(.85));else if(T.kind==='tbar')g.box([0,-.5,0],[.05,1,.05],C.dgrey,MAT(.8));else{g.box([0,-.55,0],[.05,1.1,.05],C.dgrey,MAT(.8));g.box([0,-1.05,0],[w,.4,.4],lf.col,MAT(.8));}continue;}
  if(T.kind==='gondola'){if(G.k>0.9&&G.sel&&G.sel.chair===c)continue;// (the player is inside it)
   g.box([0,-.55,0],[.06,1.1,.06],C.dgrey,MAT(.8));g.box([0,-1.9,0],[1.5,1.5,1.6],lf.col,MAT(.85));g.box([0,-1.7,0],[1.56,.6,1.66],C.glass,MAT(1,0,3));g.box([0,-1.1,0],[1.2,.12,1.3],C.white,MAT(.6));}
  else if(T.kind==='tbar'){const L=upSide?Math.max(.8,cp.p[1]-hAt(cp.p[0],cp.p[2])-.95):1;g.box([0,-L/2,0],[.05,L,.05],C.dgrey,MAT(.8));g.box([0,-L,0],[1.0,.07,.07],lf.col,MAT(.8));}
  else{g.box([0,-.55,0],[.05,1.1,.05],C.dgrey,MAT(.8));g.box([0,-1.1,-.05],[w,.06,.06],C.dgrey,MAT(.8));g.box([0,-1.2,.05],[w,.08,.4],lf.col,MAT(.8));g.box([0,-.95,-.15],[w,.45,.07],lf.col,MAT(.8));}}}
 TRAINS.forEach((_,k)=>drawTrain(k));
 const hideSel=G.sel&&G.k>0.9&&len(sub(cam.pos,chaseFocus(G.sel)))<1.5;
 // guests: only those in view, each at the detail its size on screen needs (fieldkit's governor raises Q.figBias
 // when the page's own work is what slows the frame)
 G.selHands=null;swapDrawn();for(const g of G.guests){if(g.state==='inside'||g.state==='buried'||g.state==='carried')continue;// (patrol.js draws a guest on the sled or in the helicopter)
 if(hideSel&&g===G.sel)continue;const A=SEASONS.dress(g);
  if(!sphereIn(VW.P,[g.pos[0],g.pos[1]+.9,g.pos[2]],1.8))continue;
  const ppm=VW.k/Math.max(1,len(sub(g.pos,cam.pos)))/fb,lod=g.remote||g===G.hover||g===G.sel?0:ppm<5?2:ppm<13?1:0;
  // a headlamp after dark (the player's own and friends' too)
  if(G.night&&g.state!=='fallen'&&g.state!=='lift'&&g.state!=='train'&&(g.lampOn||g.ctrl||g.remote)){const f=[Math.sin(g.yaw),0,Math.cos(g.yaw)];W.box(add(g.pos,add(scl(f,.2),[0,1.3*(A.scale||1)+(g.jy||0),0])),[.16,.1,.08],C.warm,MAT(.6,2.4),rY(g.yaw),false);}
  if(lod){if(g.state==='lift'&&G.lifts[g.lift||0].T.kind==='gondola')continue;simpleGuest(g,lod);if(g.state==='fallen'){const b=.5+.5*Math.sin(G.t*4);bang(add(g.pos,[0,2.4+b*.15,0]),C.orange);}continue;}
  if(g.state==='train'){figure(add(g.pos,[0,.5*(1-(A.scale||1)),0]),g.yaw,Object.assign({},A,{pose:'sit',skis:false,board:null,arms:g.arms||undefined}));continue;}
  if(g.state==='lift'){const kind=G.lifts[g.lift||0].T.kind;if(kind==='gondola')continue;if(kind==='tbar'){rider(g.pos,g.yaw,Object.assign({},A,{board:null,lean:.12,arms:[[-.9,.2],[-.9,.2]]}));continue;}figure(add(g.pos,[0,.5*(1-(A.scale||1)),0]),g.yaw,Object.assign({},A,{pose:'sit',skis:!g.board,board:null,arms:g.arms||undefined}));continue;}
  if(g.state==='fallen'){figure(add(g.pos,[0,.2,0]),g.yaw,Object.assign({},A,{R:rX(-Math.PI/2),skis:false,board:null,arms:[[-2.6,.3],[-.2,.6]]}));
   W.box(add(g.pos,[1.1,.03,.5]),[.09,.03,1.3],A.skiCol,MAT(.95),rY(.4+g.id));W.box(add(g.pos,[-.7,.03,1.1]),[.09,.03,1.3],A.skiCol,MAT(.95),rY(-.9+g.id));
   const b=.5+.5*Math.sin(G.t*4);ring([g.pos[0],g.pos[1]+.15,g.pos[2]],1.4+b*.15,C.orange,1.5+b*1.5,28);bang(add(g.pos,[0,2.4+b*.15,0]),C.orange);continue;}
  const moving=g.state==='ski'||(g.state==='tag'&&g.tagV>0.5)||(g.state==='event'&&g.evMv)||(g.ctrl&&G.pl.v>0.5)||(g.remote&&g.state==='player'&&g.rv>0.5)||(g.state==='school'&&g.sp==='ski');const walk=(g.walking&&moving)||(g.sled&&!g.sled.sit&&(g===G.sel?G.pl.v>0.3:g.sledMv))||g.state==='toSchool'||(g.state==='school'&&g.sp==='walk')||g.state==='toQueue'||g.state==='toLodge'||(g.state==='toPiste'&&!g.holding)||(g.state==='regroup'&&!g.at)||(g.state==='event'&&g.evWalk)||g.state==='scripted'||g.state==='toTrain'||g.state==='boarding'||(g.state==='queue'&&!g.ready)||(g.state==='toy'&&g.toy&&g.toy.phase==='walk');
  const bob=walk?Math.abs(Math.sin(G.t*7+g.id))*0.05:0;const p=add(g.pos,[0,bob+(g.jy||0),0]),yw=g.yaw+(g.spinA||0);
  let fr=null;// (throwing a snowball: the right arm up)
  const ARM=(g===G.sel?G.pl.throwT:g.throwT)>G.t?[[-.3,.1],[-2.8,.35]]:null;
  if(g.state==='sky'){const sl=g.sky&&g.sky.ph==='slide',sw=g.skyMv?Math.sin(G.t*7+g.id)*.55:0;fr=figure(add(p,[0,sl?.3:g.skyMv?Math.abs(Math.sin(G.t*7+g.id))*.05:0,0]),yw,Object.assign({},A,{pose:'stand',skis:false,board:null},sl?{R:rX(1.45),arms:[[-2.9,.35],[-2.9,.35]]}:{arms:ARM||(g.waveT>0?[[.05,.08],[-2.7+Math.sin(G.t*9)*.3,.3]]:[[sw,.08],[-sw,.08]])}));}
  else if(g.state==='toy'){fr=figure(p,yw,Object.assign({},A,{pose:'stand',skis:false,board:null,arms:ARM||g.arms||undefined}));}
  else if(g.sled&&g.sled.sit){const pj=g===G.sel?G.pl.jy||0:0;fr=figure(add(p,[0,pj-.34,0]),yw,Object.assign({},A,{pose:'sit',skis:false,board:null,arms:ARM||g.arms||[[-.55,.42],[-.55,.42]]}));}
  else if(g.sled){const sw=walk?Math.sin(G.t*7+g.id)*.45:0;fr=figure(p,yw,Object.assign({},A,{pose:'stand',skis:false,board:null,arms:ARM||g.arms||[[sw,.08],[.45,.12]]}));}
  else if(g.walking&&(g.state==='player'||g.state==='tag')){const sw=moving?Math.sin(G.t*7+g.id)*.55:0;fr=figure(p,yw,Object.assign({},A,{pose:'stand',skis:false,board:null,arms:ARM||g.arms||[[sw,.08],[-sw,.08]]}));}
  else if(A.board)fr=figure(p,yw-Math.PI/2,Object.assign({},A,{pose:'stand',spread:.08,arms:ARM||g.arms||[[-.2,.9],[-.2,.9]],lean:moving?.1:0,skis:false}));
  else if(g.ctrl&&G.pl.pushK>0.02)fr=rider(p,yw,Object.assign({},A,{board:null},pushPose(G.pl.pushK,G.pl.pushPh)));
  else if(g.remote&&g.state==='player'&&g.push>0.02)fr=rider(p,yw,Object.assign({},A,{board:null},pushPose(g.push,g.pushPh)));
  else fr=rider(p,yw,Object.assign({},A,{board:null,lean:moving?.32:0.02,arms:ARM||g.arms||(moving?undefined:[[-.3,.15],[-.3,.15]])}));
  if(g===G.sel)G.selHands=fr&&fr.hands;
  if(g===G.hover&&G.mode==='iso')ring([g.pos[0],g.pos[1]+.12,g.pos[2]],.9,C.azure,2.6,24);
  if(g===G.sel&&G.k>0&&G.k<0.9)ring([g.pos[0],g.pos[1]+.12,g.pos[2]],.9,C.azure,2.6,24);
  if(moving&&g.state==='ski'&&g.v>5){const sr=mulberry32((G.t*20|0)+g.id);const f=playerFwd(g);for(let i=0;i<4;i++){const s=.06+sr()*.1;W.sph(add(g.pos,[-f[0]*(.5+sr())+(sr()-.5)*.6,.1+sr()*.4,-f[2]*(.5+sr())+(sr()-.5)*.6]),[s,s,s],C.white,MAT(.1,.3),I3,false);}}}
 swapDrawn();
 // first-person rig
 if(G.sel&&G.k>0.92&&G.vk<0.02&&G.sel.state==='player'&&!G.sel.walking&&!G.sel.sled){const g=G.sel,E=eyeOf(g);const look=[Math.sin(E.yaw)*Math.cos(E.pitch),Math.sin(E.pitch),Math.cos(E.yaw)*Math.cos(E.pitch)];
  const right=norm(cross(look,[0,1,0])),down=norm(cross(look,right));const f=playerFwd(g),rr=norm(cross(f,[0,1,0]));const P=G.pl;const o=g.off||[0,0,0],foot=[g.pos[0]+o[0],(P.eyeY!=null?P.eyeY:g.pos[1])+(P.jy||0),g.pos[2]+o[2]];const sw=Math.sin(G.t*3)*Math.min(P.v/8,1)*0.008;
  // pushing: hands reach forward, plant the poles ahead and pull them back past the skis
  const pk=P.pushK||0,S=poleStroke(P.pushPh||0),hf=pk*mix(-.2,.15,S.s),hd=pk*(.12*S.pull-.24*S.s),tf=pk*mix(-.5,1.1,S.s),tl=pk*S.lift,ts=.62+pk*.25*S.s;
  for(const sx of[-1,1]){const hand=add(E.eye,add(scl(look,.72+hf),add(scl(right,sx*.36),scl(down,.36+hd+sx*sw))));
   wbeam(add(hand,scl(look,-.16)),add(hand,scl(look,-.34)),.13,g.app.jacket,MAT(.6));W.box(add(hand,scl(look,-.06)),[.12,.13,.17],g.app.glove,MAT(.6),rY(E.yaw));
   const tip=add(foot,add(scl(rr,sx*ts),scl(f,-.2+tf)));wbeam(add(hand,[0,.05,0]),[tip[0],foot[1]+tl,tip[2]],.04,C.dgrey,MAT(.95),'cyl');}
  // skis ride on the same smoothed ground and tilt as the eye, so they stay still in the view
  const pitch=P.tilt!=null?P.tilt/KID.tilt:0;
  for(const sx of[-1,1]){const gg=new Grp(add(foot,add(scl(rr,sx*.13),[0,.02,0])),m3mul(rY(g.yaw+P.steer*.06),rX(pitch)));gg.box([0,.015,.9],[.1,.03,2.5],g.app.skiCol,MAT(.95));gg.box([0,.06,2.2],[.1,.03,.16],g.app.skiCol,MAT(.95),rX(-.5));}
  if(P.v>3){const sr=mulberry32(G.t*30|0);for(let i=0;i<Math.min(12,P.v);i++){const s=.03+sr()*.05;W.sph(add(foot,add(scl(f,1.0+sr()*2.0),add(scl(rr,(sr()-.5)*2.4),[0,.05+sr()*.35,0]))),[s,s,s],C.white,MAT(.1,.3),I3,false);}}}
 SNOW.draw(cam);PATROL.draw(cam);MISSIONS.draw();TOYS.draw(cam);ANIMALS.draw(cam);SKISCHOOL.draw(cam);TRASH.draw(cam);SLEDS.draw(cam);SNOWBALLS.draw(cam);LIFTFIX.draw(cam);EVENTS.draw(cam);FINDS.draw(cam);TROLL.draw(cam);CRYSTALS.draw(cam);SEASONS.draw(cam);SKYISLE.draw(cam);
 // snowfall around the camera focus. From above, the box of falling snow, its flakes, their speed and the wind all
 // scale with the zoom, so the snow looks the same zoomed in or out (a fixed box had put the same flakes, each
 // bigger on screen, into a smaller view: much more snow zoomed in)
 const iso=cam.k<=0.5,zk=iso?clamp(G.iso.halfH/12.5,.25,3):1;
 const sn=CRYSTALS.inside||(G.sel&&G.sel.state==='train'&&G.pl.railK>.6)?0:Math.round((G.lookName==='snow'?1400:350)*Q.snow),c=cam.target,R=iso?20*zk:18,H=16*zk;const sr=mulberry32(77);const wind=(G.lookName==='snow'?2.2:0.5)*zk;
 for(let i=0;i<sn;i++){const fx=sr(),fz=sr(),fy=sr(),sp=(0.8+sr()*0.8)*zk;const x=c[0]+((fx*2*R+G.t*wind)%(2*R))-R,z=c[2]+((fz*2*R+G.t*wind*.4)%(2*R))-R;const y=c[1]+(-3+16-((fy*16+G.t*sp/zk)%16))*zk;
  const s=(.05+sr()*.06)*(iso?zk:0.6);W.box([x+Math.sin(G.t+i)*.3*zk,y,z],[s,s,s],C.white,MAT(.2,.6),I3,false);}
 TGT=SC;rt.setDynamic(DYN);}

// a guest far away: a few boxes (lod 1) or a body and a head (lod 2), in the same colours as the full figure
function simpleGuest(g,lod){const A=g.app,fall=g.state==='fallen',sit=g.state==='lift'||g.state==='train',y=g.jy||0,ks=A.scale||1;
 const g0=new Grp(add(g.pos,[0,(fall?.2:y)+(sit?.5*(1-ks):0),0]),fall?m3mul(rY(g.yaw),rX(-Math.PI/2)):rY(g.yaw+(g.spinA||0))),M=MAT(.6);
 // (a child: every box at its size)
 const k=v=>v.map(x=>x*ks),gg=ks===1?g0:{box:(p,s,c,m,R)=>g0.box(k(p),k(s),c,m,R),sph:(p,s,c,m)=>g0.sph(k(p),k(s),c,m),cyl:(p,s,c,m)=>g0.cyl(k(p),k(s),c,m)};
 if(lod===2){gg.box([0,sit?.55:.6,0],[.42,sit?.6:.95,.3],A.jacket,M);gg.sph([0,sit?1.0:1.27,0],[.36,.36,.36],A.helmet,MAT(.9));return;}
 if(sit)gg.box([0,.48,.18],[.36,.18,.5],A.pants,M);else gg.box([0,.27,0],[.36,.52,.22],A.pants,M);
 gg.box([0,sit?.8:.78,0],[.44,.5,.26],A.jacket,M);gg.sph([0,sit?1.15:1.24,0],[.36,.34,.36],A.helmet,MAT(.9));
 if(A.hat==='crown')gg.cyl([0,sit?1.38:1.46,0],[.3,.14,.3],C.yellow,MAT(.95,.7));
 if(!sit&&!fall){if(A.board)gg.box([0,.03,0],[.3,.03,1.2],A.board,MAT(.95),rY(Math.PI/2));else gg.box([0,.03,.05],[.3,.03,1.3],A.skiCol,MAT(.95));}}
// the camera's frustum planes and pixels per metre at one metre, before the renderer has the frame's matrices
const VWP=new Float32Array(24);
// (once a frame: the parts that draw each ask for it with the same camera)
let VWC=null;
function viewOf(cam){if(VWC&&VWC.cam===cam&&VWC.w===innerWidth&&VWC.h===innerHeight)return VWC.v;const v=viewOf0(cam);VWC={cam,w:innerWidth,h:innerHeight,v};return v;}
function viewOf0(cam){const VP=m4mul(persp(cam.fov*Math.PI/180,innerWidth/innerHeight,cam.near,cam.far),lookAt(cam.pos,cam.target,cam.up||[0,1,0]));
 return{P:planesOf(VP,VWP),k:(G.renderH||innerHeight)/(2*Math.tan(cam.fov*Math.PI/360))};}
// ---------- camera flights: every jump of the overview camera is a glide (eased in and out, a little zoom out on long ones) ----------
// how far east the overview goes: past the resort's edge only where Penguin Island is
const isoE=z=>108+34*clamp((30-Math.abs(z-SKY.c[1]))/12,0,1);
function flyTo(p,half,then){const I=G.iso,b=[clamp(p[0],-40,isoE(p[2])),p[1],clamp(p[2],-36,100)],d=Math.hypot(b[0]-I.target[0],b[2]-I.target[2]);
 I.follow=null;I.fly={a:[...I.target],b,h0:I.halfH,h1:half??I.halfGoal,up:Math.min(22,d*0.22),t:0,d:clamp(0.55+d/70,0.6,1.6),then};}
function flight(dt){const I=G.iso,F=I.fly;if(!F)return;F.t+=dt;const u=Math.min(1,F.t/F.d),e=ease(u);
 I.target=vmix(F.a,F.b,e);I.halfGoal=I.halfH=mix(F.h0,F.h1,e)+Math.sin(Math.PI*u)*F.up;
 if(u>=1){I.fly=null;I.halfGoal=I.halfH=F.h1;if(F.then)F.then();}}
// ---------- smooth guests: a guest that jumps (into a chair, off a lift, taken over by a friend) slides there instead ----------
const wrapA=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
function settle(dt){const k=Math.exp(-dt*7);
 for(const g of G.guests){if(!g.pp){g.pp=[...g.pos];g.off=[0,0,0];g.py=g.yaw;g.yo=0;g.dp=[...g.pos];g.dy=g.yaw;}
  const jx=g.pp[0]-g.pos[0],jy=g.pp[1]-g.pos[1],jz=g.pp[2]-g.pos[2],d=Math.hypot(jx,jy,jz);
  if(g.state==='inside'||d>20){g.off[0]=g.off[1]=g.off[2]=0;}else if(d>Math.max(0.7,30*dt)){g.off[0]+=jx;g.off[1]+=jy;g.off[2]+=jz;}
  const a=wrapA(g.py-g.yaw);if(Math.abs(a)>Math.max(0.6,9*dt))g.yo=wrapA(g.yo+a);
  for(let i=0;i<3;i++){g.off[i]*=k;g.pp[i]=g.pos[i];g.dp[i]=g.pos[i]+g.off[i];}g.yo*=k;g.py=g.yaw;g.dy=g.yaw+g.yo;}}
// (drawing reads the smoothed place: swapped in around the guests' drawing, then back)
function swapDrawn(){for(const g of G.guests)if(g.dp){let t=g.pos;g.pos=g.dp;g.dp=t;t=g.yaw;g.yaw=g.dy;g.dy=t;}}
// ---------- frame ----------
function lerpLook(a,b,t){for(const k in b){if(Array.isArray(b[k]))a[k]=a[k]?a[k].map((v,i)=>mix(v,b[k][i],t)):b[k].slice();else if(typeof b[k]==='number')a[k]=a[k]==null?b[k]:mix(a[k],b[k],t);}a.sun=norm(a.sun);}
let last=performance.now(),fpsAcc=0,fpsN=0;
function frame(now){requestAnimationFrame(frame);// first, so one bad frame doesn't stop the game
 if(HOOKS.gate&&!HOOKS.gate(now))return;// the governor paces frames to an even share of the refresh
 const t0=performance.now(),raw=now-last;
 const dt=clamp((now-last)/1000,0,0.1);last=now;// (never backwards)fpsAcc+=dt;fpsN++;if(fpsAcc>1){G.fps=fpsN/fpsAcc;fpsAcc=0;fpsN=0;}
 // transitions
 if(G.mode==='enter'){G.k=Math.min(1,G.k+dt/1.9);if(G.k>=1){G.mode='fps';const g=G.sel;g.ctrl=true;if(['ski','toPiste','toQueue','toLodge','toy','sled'].includes(g.state)){unqueue(g);G.pl.v=g.state==='ski'?g.v:0;g.state='player';g.toy=null;}G.pl.crash=0;G.pl.jy=0;G.pl.jv=0;G.pl.ramp=null;showFPS(true);}}
 if(G.mode==='drive')G.k=Math.min(1,G.k+dt/1.6);
 if(G.mode==='dleave'){G.k=Math.max(0,G.k-dt/1.4);if(G.k<=0)G.mode='iso';}// (driving a vehicle: drive.js)
 if(G.mode==='leave'){G.k=Math.max(0,G.k-dt/1.6);if(G.sel)G.iso.target=vmix(G.iso.target,add(G.sel.pos,[0,0,0]),Math.min(1,dt*3));if(G.k<=0){G.mode='iso';G.sel=null;}}
 // iso controls
 const I=G.iso,K=G.keys;if(G.mode==='iso'){const r=[Math.cos(I.yaw),0,-Math.sin(I.yaw)],f=[-Math.sin(I.yaw),0,-Math.cos(I.yaw)];const sp=I.halfH*1.2*dt;
  const mx=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0),mz=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0);if(mx||mz){I.fly=null;I.follow=null;}if(mx||mz)I.target=add(I.target,add(scl(r,mx*sp),scl(f,mz*sp)));
  if(K.KeyQ)I.yawGoal-=dt*1.6;if(K.KeyE)I.yawGoal+=dt*1.6;}
 flight(dt);I.yaw=angLerp(I.yaw,I.yawGoal,Math.min(1,dt*6));I.halfH=mix(I.halfH,I.halfGoal,Math.min(1,dt*8));
 I.target[2]=clamp(I.target[2],-36,100);if(!I.fly)I.target[0]=clamp(I.target[0],-40,isoE(I.target[2]));I.target[1]=mix(I.target[1],hAt(I.target[0],I.target[2]),Math.min(1,dt*4));
 if(HOOKS.frame)HOOKS.frame(dt);simulate(dt);if(G.sel&&G.sel.ctrl&&G.sel.state==='player'){updatePlayer(G.sel,dt);TOYS.player(G.sel,dt);ANIMALS.player(G.sel);FINDS.player(G.sel);}else G.pl.jy=0;MISSIONS.update(dt);TOYS.update(dt);ANIMALS.update(dt);SNOW.update(dt);PATROL.update(dt);SKISCHOOL.update(dt);TRASH.update(dt);SLEDS.update(dt);SNOWBALLS.update(dt);LIFTFIX.update(dt);GROUPS.update(dt);WISHES.update(dt);EVENTS.update(dt);FINDS.update(dt);TROLL.update(dt);CRYSTALS.update(dt);SEASONS.update(dt);SKYISLE.update(dt);DRIVE.update(dt);settle(dt);updateEye(dt);G.vk=clamp(G.vk+(G.view==='third'?dt:-dt)/0.7,0,1);if(G.sel)updateChase(G.sel,dt);
 G.snowK=mix(G.snowK,G.lookName==='snow'?1:0,Math.min(1,dt*1.2));lerpLook(G.look,dayLook(G.clock,G.snowK),Math.min(1,dt*3));
 // render size: the device's pixel budget (fieldkit/gfx/device.js, through app.js) times the quality's scale
 const cv=$('c'),dpr=Math.min(window.devicePixelRatio||1,2),cw=Math.max(2,Math.round(innerWidth*dpr)),chh=Math.max(2,Math.round(innerHeight*dpr));
 const[W2,H2]=HOOKS.renderSize?HOOKS.renderSize(cw,chh,Q.scale):[Math.round(cw*Q.scale),Math.round(chh*Q.scale)];if(cv.width!==W2||cv.height!==H2){cv.width=W2;cv.height=H2;}
 const IW=W2,IH=H2;G.renderH=IH;const k=G.k,e3=ease(smooth(0.3,1,k));
 const t1=performance.now();const cam=camera();drawDynamic(cam);
 const L=CRYSTALS.look(Object.assign({},G.look,{fog:mix(0.011,0.0055,e3),fogStart:(cam.dist+22)*(1-e3)}));
 const F={direct:Q.fx>=7,shadowRes:Q.shadowRes||1024,shadows:Q.shadows,bloom:Q.bloom,lodBias:Q.lodBias,smallPx:Q.smallPx,pcf:Q.pcf,taps:Q.taps,shCenter:cam.k>0.5?add(cam.pos,scl(norm(sub(cam.target,cam.pos)),14)):cam.target,shHalf:mix(Math.max(22,I.halfH*1.9),26,ease(k)),ao:Q.ao,aoRad:mix(clamp(I.halfH/25,.3,.8),.4,ease(k)),
  tilt:{y:0.46,w:0.11,r:9*H2/1080,amt:1-smooth(0.15,0.55,k)},depth:{z:mix(12,6,G.vk),range:40,r:3*H2/1080,amt:0},speed:G.mode==='fps'&&G.sel.state==='player'?G.pl.v/KID.vmax*KID.blur:0,time:G.t,fade:Math.min(1,G.t*1.5),
  lamps:(L.lampK||0)>0.01?pickLamps(cam.k>0.5?cam.pos:cam.target):null,lampN:Q.lamps};
 const VP=rt.frame(cam,L,F,IW,IH);G.VP=VP;updateHUD(VP);
 // every 60th frame: wait for the GPU to finish it (a one-pixel read), for the frame report's GPU time
 if((G.probeN=(G.probeN||0)+1)%60===0){const gl=rt.gl,px=new Uint8Array(4),tw=performance.now();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const te=performance.now();(G.gpuMs||(G.gpuMs=[])).push(te-t1);(G.gpuWait||(G.gpuWait=[])).push(te-tw);}   // (gpu: from the start of the drawing, the handing over included; wait: only after it)
 const t2=performance.now();if(HOOKS.after)HOOKS.after(raw,t2-t0,t1-t0,t2-t1);}

// ---------- input ----------
function project(p){const q=m4p(G.VP,p);return[(q[0]*.5+.5)*innerWidth,(1-(q[1]*.5+.5))*innerHeight,q[2]];}
function pickGuest(x,y){let best=null,bd=34;for(const g of G.guests){if(g.state==='inside'||g.state==='buried'||g.state==='carried')continue;const s=project(add(g.pos,[0,.8,0]));if(s[2]>1)continue;const d=Math.hypot(s[0]-x,s[1]-y);if(d<bd){bd=d;best=g;}}return best;}
function enter(g){if(G.mode!=='iso')return;G.pl.eyeY=null;G.pl.tilt=null;G.pl.slS=null;G.pl.vS=null;G.pl.chYaw=null;G.pl.chD=null;if(g.hiding){toast(tr("🙈 That's {name}! Find them as someone else.",{name:g.name}));return;}if(g.remote){toast(tr("That's {friend}'s skier!",{friend:g.remote.animal}));return;}G.sel=g;G.mode='enter';G.k=0;G.iso.fly=null;G.pl.lookYaw=0;G.pl.lookPitch=0;G.pl.v=0;$('card').hidden=true;}
function leave(){if(G.mode==='drive'){DRIVE.stop();return;}if(G.mode!=='fps'&&G.mode!=='enter')return;setWalk(false,true);const g=G.sel;releaseToAI(g);G.mode='leave';showFPS(false);G.iso.fly=null;G.iso.target=[...g.pos];G.iso.halfGoal=G.iso.halfH=Math.min(G.iso.halfGoal,14);}
// the riding controls, for driving a vehicle (drive.js): the stick also goes forward and back, and the two buttons
// are the vehicle's own (⬆️ Up / ⬇️ Down for the helicopter, Go / Stop on the ground)
let keysWas=null;
function driveControls(on,ui){showFPS(on);document.body.classList.toggle('drive',on);ui=on?ui:{push:'Go',pull:'Stop'};
 const lbl=(id,t,ic)=>{const b=$(id),s=b.querySelector('span');s.dataset.t=t;s.textContent=tr(t);b.firstChild.textContent=ic+' ';};
 lbl('bPush',ui.push,ui.push==='Up'?'⬆️':'▲');lbl('bBrake',ui.pull,ui.pull==='Down'?'⬇️':'✋');
 const k=$('keys');if(on){if(keysWas==null)keysWas=k.dataset.t;k.dataset.t=ui.keys;}else if(keysWas!=null){k.dataset.t=keysWas;keysWas=null;}k.textContent=tr(k.dataset.t);
 G.pl.btnPush=G.pl.btnBrake=false;G.pl.joyX=G.pl.joyY=0;$('knob').style.transform='';if(!on){$('bAct').hidden=true;$('nav').hidden=true;}}
function showFPS(on){document.body.classList.toggle('fps',on);if(on){const k=$('keys');k.classList.remove('gone');clearTimeout(G.keysT);G.keysT=setTimeout(()=>k.classList.add('gone'),8000);}}
function initInput(){const cv=$('c');const ptrs=new Map();let down=null,pinch=null;
 // a finger whose lift never reached us (Safari on iPad loses one now and then) would stay in ptrs for good:
 // every later one-finger swipe then counts as a pinch with that ghost, spinning and zooming, and real pinches
 // see three fingers. So: the first finger of a new touch clears the list, lifts are heard on the whole window,
 // and only the two newest fingers make a pinch.
 const pinchStart=()=>{const a=[...ptrs.values()].slice(-2);pinch=a.length===2?{d:Math.max(1,Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])),h:G.iso.halfGoal,ang:Math.atan2(a[1][1]-a[0][1],a[1][0]-a[0][0]),yaw:G.iso.yawGoal}:null;};
 cv.addEventListener('pointerdown',e=>{fadeHint();if(!$('settings').hidden)showSettings(false);try{cv.setPointerCapture(e.pointerId);}catch{}
  if(e.isPrimary)ptrs.clear();ptrs.set(e.pointerId,[e.clientX,e.clientY]);down={x:e.clientX,y:e.clientY,moved:0,btn:e.button};if(G.mode==='fps'||G.mode==='drive')G.pl.dragging=true;
  pinchStart();});
 cv.addEventListener('pointermove',e=>{const prev=ptrs.get(e.pointerId);
  if(!prev){if(G.mode==='iso'&&e.pointerType==='mouse'){G.hover=pickGuest(e.clientX,e.clientY);cv.style.cursor=G.hover?'pointer':'grab';}return;}
  const dx=e.clientX-prev[0],dy=e.clientY-prev[1];ptrs.set(e.pointerId,[e.clientX,e.clientY]);if(down)down.moved+=Math.abs(dx)+Math.abs(dy);
  if(ptrs.size>=2&&pinch){G.iso.fly=null;const a=[...ptrs.values()].slice(-2);if(!ptrs.has(e.pointerId)||(a[0]!==ptrs.get(e.pointerId)&&a[1]!==ptrs.get(e.pointerId)))return;const d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);G.iso.halfGoal=clamp(pinch.h*pinch.d/d,4,62);const ang=Math.atan2(a[1][1]-a[0][1],a[1][0]-a[0][0]);G.iso.yawGoal=pinch.yaw+(ang-pinch.ang);return;}
  if(G.mode==='iso'){const I=G.iso;if(down&&down.btn===2){I.yawGoal-=dx*0.006;return;}const s=2*I.halfH/innerHeight;const r=[Math.cos(I.yaw),0,-Math.sin(I.yaw)],f=[-Math.sin(I.yaw),0,-Math.cos(I.yaw)];
   I.fly=null;I.follow=null;I.target=add(I.target,add(scl(r,-dx*s),scl(f,dy*s/Math.sin(ISO_PITCH))));}
  else if(G.mode==='fps'||G.mode==='drive'){G.pl.lookYaw=clamp(G.pl.lookYaw-dx*0.005,-2.2,2.2);G.pl.lookPitch=clamp(G.pl.lookPitch-dy*0.004,-0.8,0.8);}});
 const up=e=>{if(!ptrs.delete(e.pointerId))return;pinchStart();G.pl.dragging=ptrs.size>0&&(G.mode==='fps'||G.mode==='drive');
  if(down&&down.moved<8&&ptrs.size===0&&G.mode==='iso'&&down.btn===0&&TOYS.tool){TOYS.tap(e.clientX,e.clientY);$('card').hidden=true;}
  else if(down&&down.moved<8&&ptrs.size===0&&G.mode==='fps'&&down.btn===0)SNOWBALLS.throwAt(e.clientX,e.clientY);// (a tap while riding: a snowball)
  else if(down&&down.moved<8&&ptrs.size===0&&G.mode==='iso'&&down.btn===0){const g=pickGuest(e.clientX,e.clientY);if(!g){$('card').hidden=true;if(TOYS.tap(e.clientX,e.clientY)||SEASONS.tap(e.clientX,e.clientY)||FINDS.tap(e.clientX,e.clientY)||TROLL.tap(e.clientX,e.clientY)||ANIMALS.tap(e.clientX,e.clientY)||SNOW.tap(e.clientX,e.clientY)||PATROL.tap(e.clientX,e.clientY)||SKISCHOOL.tap(e.clientX,e.clientY)||TRASH.tap(e.clientX,e.clientY)||SLEDS.tap(e.clientX,e.clientY)||LIFTFIX.tap(e.clientX,e.clientY)||trainTap(e.clientX,e.clientY)){down=null;return;}}const now=performance.now();if(g&&G.lastTap&&G.lastTap.g===g&&now-G.lastTap.t<400){enter(g);}else if(g)showCard(g,e.clientX,e.clientY);else $('card').hidden=true;G.lastTap={g,t:now};}if(ptrs.size===0)down=null;};
 addEventListener('pointerup',up);addEventListener('pointercancel',up);cv.addEventListener('lostpointercapture',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
 cv.addEventListener('wheel',e=>{e.preventDefault();if(G.mode==='iso'){G.iso.fly=null;}if(G.mode==='iso')G.iso.halfGoal=clamp(G.iso.halfGoal*Math.exp(e.deltaY*0.0012),4,62);},{passive:false});
 addEventListener('keydown',e=>{G.keys[e.code]=true;if(e.code==='KeyM')MAP.toggle();if(e.code==='Escape'){if(MAP.isOpen())MAP.toggle(false);else if(G.mode==='fps'||G.mode==='enter')leave();else if(!$('shop').hidden)BUILD.open(false);else if(TOYS.tool)TOYS.setTool(null);else $('card').hidden=true;}
  if(e.code==='KeyE'&&G.mode==='fps')doAction();if(e.code==='KeyB'&&G.mode==='fps')setWalk(!G.pl.walk||G.pl.sled);if((e.code==='KeyF'||e.code==='Space')&&G.mode==='fps')SNOWBALLS.throwAhead();if(e.code==='KeyV'&&(G.mode==='fps'||G.mode==='enter'))setView(G.view==='third'?'first':'third');if(e.code==='Space'&&G.mode==='iso'&&G.hover)enter(G.hover);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();});
 addEventListener('keyup',e=>{G.keys[e.code]=false;});addEventListener('blur',()=>{G.keys={};});
 // touch joystick + buttons
 const joy=$('joy'),knob=$('knob');let jid=null,jc=null;G.pl.joyX=0;G.pl.joyY=0;
 joy.addEventListener('pointerdown',e=>{jid=e.pointerId;try{joy.setPointerCapture(jid);}catch{}const r=joy.getBoundingClientRect();jc=[r.left+r.width/2,r.top+r.height/2];moveJ(e);});
 // the touch stick only steers (left/right); Push and Brake have their own buttons
 const moveJ=e=>{if(e.pointerId!==jid)return;const dx=clamp((e.clientX-jc[0])/60,-1,1);
  if(G.mode==='drive'){const dy=clamp((e.clientY-jc[1])/34,-1,1);G.pl.joyX=dx;G.pl.joyY=dy;knob.style.transform=`translate(${dx*56}px,${dy*20}px)`;return;}// (driving: up on the stick goes forward)
  G.pl.joyX=dx;G.pl.joyY=0;knob.style.transform=`translateX(${dx*56}px)`;};
 joy.addEventListener('pointermove',moveJ);const endJ=e=>{if(e.pointerId!==jid)return;jid=null;G.pl.joyX=0;G.pl.joyY=0;knob.style.transform='';};joy.addEventListener('pointerup',endJ);joy.addEventListener('pointercancel',endJ);
 const hold=(id,key)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();G.pl[key]=true;});for(const ev of['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>{G.pl[key]=false;});};
 hold('bPush','btnPush');hold('bBrake','btnBrake');$('bAct').onclick=doAction;$('bLeave').onclick=leave;$('bWalk').onclick=()=>setWalk(!G.pl.walk||G.pl.sled);addEventListener('langchange',walkButton);$('bView').onclick=()=>setView(G.view==='third'?'first':'third');setView(G.view);document.querySelectorAll('[data-world]').forEach(b=>{b.onclick=()=>{setWorld(b.dataset.world);NET.world(b.dataset.world);};});setWorld(G.world);
 $('cardGo').onclick=()=>{if(G.cardO)G.cardO.go[1]();else if(G.cardG)enter(G.cardG);};
 $('cardHeli').onclick=()=>{if(G.cardO){const x=G.cardX;if(x&&x[2]()!==false)$('card').hidden=true;}else if(G.cardG&&PATROL.send(G.cardG))$('card').hidden=true;};$('cardWave').onclick=()=>TOYS.wave(G.cardG);$('cardHat').onclick=()=>TOYS.hat(G.cardG);$('cardX').onclick=()=>$('card').hidden=true;
 $('weather').onclick=()=>setWeather(WEATHER[(WEATHER.indexOf(G.lookName)+1)%WEATHER.length],true);$('time').onclick=skipTime;addEventListener('langchange',()=>{timeShown='';timeButton();});
 $('gear').onclick=()=>showSettings($('settings').hidden);$('rotL').onclick=()=>G.iso.yawGoal-=Math.PI/2;$('rotR').onclick=()=>G.iso.yawGoal+=Math.PI/2;
 $('zin').onclick=()=>(G.iso.fly=null,G.iso.halfGoal=clamp(G.iso.halfGoal/1.4,4,62));$('zout').onclick=()=>(G.iso.fly=null,G.iso.halfGoal=clamp(G.iso.halfGoal*1.4,4,62));
 $('help').onclick=()=>{const f=G.guests.find(g=>g.state==='fallen');if(f&&G.mode==='iso'){flyTo(f.pos,8,()=>showCard(f,innerWidth/2,innerHeight/2));}};}
function activity(g){if(g.remote)return tr('{friend} is riding',{friend:g.remote.animal});{const w=LIFTFIX.why(g)||GROUPS.why(g)||EVENTS.why(g);if(w)return w;}switch(g.state){case 'ski':return tr('⛷️ Skiing');case 'queue':case 'toQueue':return tr('⏳ Waiting for the lift');case 'lift':return tr('🚡 On the lift');case 'toLodge':return tr({bed:'🌙 Going to bed',cold:'🥶 Going in to warm up',hungry:'🍲 Going for lunch',tired:'😴 Going for a rest',loo:'🚻 Off to the loo'}[g.goal]||'🏠 Going inside');case 'inside':return G.night&&!g.owl?tr('🛏️ Sleeping'):tr('🍲 Having lunch');case 'toPiste':return tr('⛷️ Going skiing');case 'fallen':return g.patrolBy?tr('🚑 The ski patrol is coming'):tr('🆘 Fell over!');case 'carried':return tr('🚑 With the ski patrol');case 'player':return g.sled?tr('🛷 Sledding'):g.walking?tr('🥾 Out for a walk'):tr('⭐ You');case 'sled':return tr('🛷 Sledding');case 'buried':return tr('❄️ Stuck in the snow!');case 'scripted':return tr('🚶 Walking');case 'toy':return tr({bonfire:'🔥 Warming up by the fire',speaker:'🎶 Dancing'}[g.toy&&g.toy.t.kind]||'☕ Cocoa time');case 'hidden':return tr('🙈 Hiding');case 'toSchool':return tr('🎓 Going to ski school');case 'school':return g.sp==='wait'?tr('🎓 Waiting for the ski class'):tr('🎓 At ski school');case 'toTrain':case 'platform':case 'boarding':return tr('🚉 Waiting for the train');case 'train':return tr('🚂 On the train');case 'sky':return tr('🎈 On a trip to Penguin Island');default:return'';}}
// the weather: everyone playing together shares it (NET sends a change made here)
const WEATHER=['day','snow'],WEATHER_ICON={day:'☀️',snow:'❄️'};
function setWeather(w,mine){if(!WEATHER.includes(w))return;G.lookName=w;$('weatherI').textContent=WEATHER_ICON[w];if(mine){NET.weather(w);emit('place',null);}}
// the time: the button skips on to the evening, the night or the morning, for everyone playing together (an offset
// on the shared clock); off: a second of the day loop to show from now on
function setDayOff(off,mine){if(!Number.isFinite(off))return;G.dayOff=((off%CYC)+CYC)%CYC;if(mine){NET.time(G.dayOff);emit('place',null);}}
function skipTime(){const k=nextTime(G.dayS??0);setDayOff(TIMES[k].s-(G.liftT||0),true);timeButton(k);}
let timeShown='';function timeButton(k=nextTime(((G.liftT+G.dayOff)%CYC+CYC)%CYC)){if(k+I18N.lang===timeShown)return;timeShown=k+I18N.lang;$('timeI').textContent=TIMES[k].icon;$('timeL').textContent=tr(TIMES[k].label);}
function showSettings(on){$('settings').hidden=!on;$('gear').setAttribute('aria-pressed',String(on));}
// hints: gone after the first tap, or after a while; the riding keys after a few seconds
function fadeHint(){$('hint').classList.add('gone');}
setTimeout(fadeHint,14000);
// the card's big button and the second one: Ride! (and the helicopter, for a fallen guest) on a guest's card, Drive!
// (and what else it does) on a vehicle's (spec: { title, status(), go: [label, run], extra() -> [label, vars, run] })
function cardButtons(go,extra){const b=$('cardGo');b.dataset.t=go;b.textContent=tr(go);const h=$('cardHeli');h.hidden=!extra;if(extra){h.dataset.t=extra[0];h.textContent=tr(extra[0],extra[1]||undefined);}}
function showVehCard(spec,x,y){G.cardG=null;G.cardO=spec;const c=$('card');c.classList.add('heli');$('cardName').textContent=tr(spec.title);$('cardAct').textContent=spec.status();$('cardWant').textContent='';$('cardSkill').textContent='';$('cardFun').hidden=true;
 G.cardX=spec.extra?spec.extra():null;cardButtons(spec.go[0],G.cardX);c.hidden=false;placeCard(c,x,y);}
function showCard(g,x,y){G.cardG=g;G.cardO=null;const c=$('card');c.classList.remove('heli');$('cardFun').hidden=false;cardButtons('🎿 Ride!',g.state==='fallen'&&!g.remote?['🚁 Send the helicopter']:null);$('cardName').textContent=g.name;$('cardAct').textContent=activity(g);$('cardWant').textContent=wantsText(g);$('cardSkill').textContent=(g.board?'🏂 ':'⛷️ ')+(g.skill>0.7?'★★★':g.skill>0.35?'★★☆':'★☆☆');$('cardGrp').textContent=GROUPS.card(g);
 c.hidden=false;placeCard(c,x,y);}
// beside the guest, on whichever side has room, never under the top row or off the screen
function placeCard(c,x,y){const w=c.offsetWidth,h=c.offsetHeight,lx=x+16+w<innerWidth-8?x+16:x-16-w;c.style.left=clamp(lx,8,innerWidth-w-8)+'px';c.style.top=clamp(y-h/2,58,Math.max(58,innerHeight-h-8))+'px';}
// ---------- HUD ----------
let hudT=0;
// the labels over guests (🆘, friends, bubbles, the name under the mouse): a pool of elements, each moved and changed
// only where it differs from last frame (new HTML every frame is a lot of work for an old tablet)
const LABS=[];let labN=0;
function lab(cls,text,s,col=''){let el=LABS[labN++];
 if(!el){el=document.createElement('div');$('labels').appendChild(el);LABS.push(el);el._c=el._t=el._p=el._col=null;}
 if(el._c!==cls){el.className=cls;el._c=cls;}if(el._t!==text){el.textContent=text;el._t=text;}if(el._col!==col){el.style.setProperty('--c',col);el._col=col;}
 const p=Math.round(s[0])+','+Math.round(s[1]);if(el._p!==p){el.style.transform=`translate(${p.replace(',','px,')}px) translate(-50%,-100%)`;el._p=p;}
 if(el.hidden)el.hidden=false;}
// friends (net.js): over each one their animal and name in their colour (and what they're doing); off the screen, a
// pointer at its edge, the way to them, with how far
const ARROWS=['→','↘','↓','↙','←','↖','↑','↗'];
function friendLabels(){const F=NET.friends();if(!F.length||G.mode==='enter')return;
 const me=G.mode==='drive'?DRIVE.pos():G.sel&&G.mode==='fps'?G.sel.pos:null,W=innerWidth,H=innerHeight,m=34;
 for(const f of F){if(f.g&&f.g===G.sel)continue;const s=project(add(f.p,[0,f.h,0])),on=s[2]<1&&s[0]>=0&&s[1]>=0&&s[0]<=W&&s[1]<=H;
  const d=me?Math.hypot(f.p[0]-me[0],f.p[2]-me[2]):0,far=me&&d>30?` · ${Math.round(d)} m`:'';
  if(on){lab(f.what==='view'?'lab friend look':'lab friend',`${f.animal} ${f.name} ${f.icon}${far}`,s,f.color);continue;}
  if(f.what==='view'&&G.mode==='iso')continue;// (just looking around: on the map, not at the edge)
  let dx=s[0]-W/2,dy=s[1]-H/2;if(s[2]>1){dx=-dx;dy=-dy;}if(!dx&&!dy)dy=1;// (behind: the other way)
  // (inside the top bar and the buttons at the foot)
  const top=74,bot=H-(G.mode==='iso'?96:150),cy=(top+bot)/2,k=Math.min((W/2-m)/Math.abs(dx||1e-6),(cy-top)/Math.abs(dy||1e-6)),a=Math.atan2(dy,dx),ar=ARROWS[((Math.round(a/(Math.PI/4))%8)+8)%8];
  lab('lab friend edge',`${ar} ${f.animal}${far}`,[W/2+dx*k,cy+dy*k+12],f.color);}}
function labsDone(){for(let i=labN;i<LABS.length;i++)if(!LABS[i].hidden)LABS[i].hidden=true;labN=0;}
function updateHUD(VP){hudT+=1;const hh=Math.floor(G.clock/60)%24,mm=Math.floor(G.clock%60);
 if(hudT%10===0){const cnt={ski:0,lift:0,lodge:0,queue:0,fallen:0};for(const g of G.guests){if(g.state==='ski'||g.state==='player')cnt.ski++;else if(g.state==='lift')cnt.lift++;else if(g.state==='inside'||g.state==='toLodge')cnt.lodge++;else if(g.state==='queue')cnt.queue++;else if(g.state==='fallen')cnt.fallen++;}
  $('help').hidden=cnt.fallen===0;$('helpN').textContent=cnt.fallen;if(!$('settings').hidden)$('fpsN').textContent=`${Math.round(G.fps)} fps · ${Math.round(Q.scale*100)}% · fx ${Q.fx} · cpu ${Q.cpu} · ${rt.stats.chunks}▦ ${Math.round(rt.stats.inst/1000)}k −${Math.round(rt.stats.small/1000)}k 🌲${rt.stats.boards}`;
  if(G.cardG&&!$('card').hidden){$('cardAct').textContent=activity(G.cardG);$('cardWant').textContent=wantsText(G.cardG);}if(G.cardO&&!$('card').hidden)$('cardAct').textContent=G.cardO.status();timeButton();}
 // fallen labels
 if(G.mode!=='enter'&&!CRYSTALS.inside&&!(G.mode==='fps'&&G.sel&&onSky(G.sel.pos[0],G.sel.pos[2]))){for(const g of G.guests){if(g.state!=='fallen')continue;const s=project(add(g.pos,[0,3.1,0]));if(s[2]>1||s[0]<0||s[1]<0||s[0]>innerWidth||s[1]>innerHeight)continue;lab('lab',`🆘 ${g.name}`,s);}}
 friendLabels();
 // what guests want, over their heads: the ones nearest the middle of the screen, when close enough to see
 if(G.mode!=='enter'&&(G.mode!=='iso'||G.iso.halfH<40)){const B=[],cx=innerWidth/2,cy=innerHeight/2,me=G.mode==='iso'?null:G.sel;
  for(const g of G.guests){if(g.state==='inside'||g.state==='buried'||g.state==='fallen'||g===G.hover)continue;if(me&&flat2(g.pos,me.pos)>900)continue;const e=bubbleOf(g);if(!e)continue;
   const s=project(add(g.pos,[0,2.35+(g.jy||0),0]));if(s[2]>1||s[0]<0||s[1]<0||s[0]>innerWidth||s[1]>innerHeight)continue;B.push([Math.hypot(s[0]-cx,s[1]-cy),s,e,g.mood?' happy':'']);}
  B.sort((a,b)=>a[0]-b[0]);for(const[,s,e,c]of B.slice(0,14))lab('lab bub'+c,e,s);}
 LIFTFIX.hud();GROUPS.hud();EVENTS.hud();TROLL.hud();
 if(G.hover&&G.mode==='iso'){const s=project(add(G.hover.pos,[0,2.2,0]));lab('lab tip',`${G.hover.name} · ${activity(G.hover)}`,s);}
 labsDone();
 if(G.mode==='fps'||G.mode==='leave'||G.mode==='enter'){const g=G.sel;
  let a=nearbyAction(g);if(a)G.lastAct={a,t:G.t};else if(G.lastAct&&G.t-G.lastAct.t<2&&g&&g.state==='player'&&(G.lastAct.a.type==='lift'||G.lastAct.a.type==='train'))a=G.lastAct.a;
  $('bAct').hidden=!a;if($('actLbl').textContent!==(a?a.label:''))$('actLbl').textContent=a?a.label:'';}
 else if(G.mode==='drive'){const a=DRIVE.action();$('bAct').hidden=!a;if($('actLbl').textContent!==(a?a.label:''))$('actLbl').textContent=a?a.label:'';DRIVE.hud();}
 MISSIONS.hud();MAP.update(performance.now());
 const tt=G.toastT-G.t;$('toast').style.opacity=tt>0?Math.min(1,tt):0;$('toybar').hidden=G.mode!=='iso';if(G.mode!=='iso'){if(!$('shop').hidden)BUILD.open(false);if(BUILD.placing||!$('bcard').hidden)BUILD.leaveOverview();}}
const flat2=(a,b)=>(a[0]-b[0])**2+(a[2]-b[2])**2;
function toast(m){$('toast').textContent=m;if(!G)return;G.toastT=G.t+3;fadeHint();}// (before the resort is built, e.g. a slow device welcomed early: just the text)
// ---------- boot ----------
TELEMETRY.mark('game.js ran');
window.addEventListener('load',()=>{try{setup();GROUPS.init();TELEMETRY.mark('game set up');TOYS.init();BUILD.init();BUILD.wire();WISHES.init();initInput();$('loading').remove();requestAnimationFrame(t=>{last=t;frame(t);});}catch(e){$('loading').textContent=tr('Could not start: ')+e.message;console.error(e);}});

