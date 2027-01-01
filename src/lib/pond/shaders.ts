const HEAD = '#version 300 es\nprecision highp float;\n';
export const KOI_V = HEAD + `layout(location=0) in vec2 pos;layout(location=1) in vec4 a;layout(location=2) in vec2 b;
uniform vec2 size;out vec2 uv;out float kind,wide;out vec2 side;
void main(){vec2 p=pos;gl_Position=vec4(p.x/size.x*2.-1.,1.-p.y/size.y*2.,0.,1.);uv=a.xy;kind=a.z;side=vec2(a.w,b.x);wide=b.y;}`;
export const KOI_F = HEAD + `in vec2 uv;in float kind,wide;in vec2 side;out vec4 o;
uniform float beat,alpha,look,seed;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){return n(p)*.55+n(p*2.1+7.)*.28+n(p*4.3+3.)*.17;}
void main(){
 int k=int(kind+.5);
 vec3 ink=mix(vec3(1.,.235,.05),vec3(.0,.60,.66),look),deep=mix(vec3(.52,.045,.01),vec3(.0,.13,.22),look);
 vec3 silk=mix(vec3(1.,.80,.60),vec3(.55,1.,.95),look),pearl=mix(vec3(1.,.965,.91),vec3(.88,1.,.99),look);
 if(k==0){
  float b=uv.x,s=uv.y,w=wide,aa=fwidth(s)*1.4;
  float edge=(1.-smoothstep(1.-aa,1.,abs(s)))*smoothstep(0.,.0035,b)*(1.-smoothstep(.86,.95,b));
  float arc=asin(clamp(s,-1.,1.)),q=arc*w,up=sqrt(max(0.,1.-s*s));
  vec2 fwd=vec2(side.y,-side.x);
  // scales: round plates in offset rows, the front row on top
  vec2 g=vec2(b/.0172,q/.0205);float rim=0.,plate=0.;vec2 lean=vec2(0.);float cell=0.;
  for(int i=0;i<3;i++){float r=floor(g.x)-1.+float(i);float off=mod(r,2.)*.5;vec2 c=vec2(r,floor(g.y+off)+.5-off);vec2 e=(g-c)/vec2(1.55,.74);float d=length(e);
   if(d<1.&&e.x>-.1){rim=smoothstep(.62,.98,d);plate=1.-d;lean=e;cell=h(c+seed);break;}}
  float scaled=smoothstep(.135,.19,b)*(1.-smoothstep(.84,.92,b))*(1.-smoothstep(.93,1.,abs(s)));
  vec3 N=normalize(vec3(side*s*1.05+fwd*(smoothstep(.13,0.,b)*.75-.05),up*1.05+.12));
  N=normalize(N+vec3((side*lean.y*.8-fwd*lean.x)*.34*scaled,0.));
  // markings
  float back=1.-smoothstep(.45,1.,abs(s));
  float f=fbm(vec2(b*7.2+seed*3.1,q*9.+seed))-.47+.17*sin(b*19.+seed*2.3)+.10*back+smoothstep(.34,.05,abs(b-.07))*.06;
  float soft=mix(.012,.05,scaled*rim);
  float mark=smoothstep(-soft,soft,f);
  vec3 base=mix(pearl,silk,.35*smoothstep(.55,1.,abs(s))+.18*scaled*rim);
  vec3 paint=mix(ink,ink*1.08+vec3(.04,.05,.02),plate);paint=mix(paint,deep,.34*rim*scaled+.16*(1.-back));
  vec3 kohaku=mix(base,paint,mark);
  // the blue one carries a net: dark plates with bright edges
  vec3 net=mix(mix(deep*1.5,ink,.5+.5*plate),silk,smoothstep(.25,.95,rim)*.8);
  net=mix(net,pearl,smoothstep(.5,.92,abs(s)+.10*(fbm(vec2(b*9.,q*9.))-.5)));
  vec3 head=mix(pearl,ink*.9+.1*silk,smoothstep(.02,.10,f+.06));
  vec3 asagi=mix(head,net,scaled);asagi=mix(asagi,paint,mark*.45*scaled);
  vec3 c=mix(kohaku,asagi,look);
  // gills, nose, eyes
  float y=abs(s*w);float gill=abs(b-.128-.42*pow(max(0.,.075-y),1.15));c*=1.-.42*smoothstep(.0045,0.,gill)*smoothstep(.012,.03,y);
  c*=1.-.5*smoothstep(.0045,.002,length(vec2(b-.021,y-.0125)));
  vec3 L=normalize(vec3(-.42,-.62,.72)),H=normalize(L+vec3(0,0,1));
  float df=dot(N,L),nh=max(0.,dot(N,H));
  float wrap=clamp(df*.75+.32,0.,1.);
  vec3 lit=c*(vec3(.10,.17,.20)+vec3(1.02,.98,.92)*wrap*1.06);
  lit+=c*silk*.16*pow(1.-up,2.)*back;
  lit+=vec3(.9,1.,1.)*(pow(nh,90.)*.55+pow(nh,22.)*.17)*(1.-.35*rim*scaled);
  lit+=mix(vec3(.05,.34,.38),vec3(.10,.55,.58),look)*pow(1.-up,3.)*.55;
  lit*=mix(.55,1.,smoothstep(1.02,.72,abs(s)));
  lit+=vec3(.6,.9,.9)*smoothstep(.985,1.,cell)*.18*scaled*wrap;
  vec2 e=vec2(b-.062,y-.0415);float ed=length(e*vec2(1.,1.15))/.0094;
  lit=mix(lit,deep*.5,smoothstep(1.35,1.,ed)*.8);lit=mix(lit,vec3(.012,.02,.03),smoothstep(1.,.86,ed));
  lit+=vec3(1.)*smoothstep(.34,.14,length((e-vec2(-.0024,-.002*sign(s)))/.0094))*.95;
  o=vec4(lit,1.)*edge*alpha;return;}
 float u=uv.x,v=uv.y,N1=k==1?30.:k==2?24.:k==3?13.:18.;
 float fray=n(vec2(u*N1*1.3,seed*9.+kind))*.09+n(vec2(u*4.,seed+kind*3.))*.12;
 float end=1.-fray,fade=1.-smoothstep(end-.42,end,v);
 float r1=abs(fract(u*N1)-.5),r2=abs(fract(u*N1*2.)-.5);
 float fw=fwidth(u*N1)+.02;float ray=smoothstep(.13+fw,.0,r1)*.8+smoothstep(.2+fw,.0,r2)*.35*smoothstep(.35,.7,v);ray*=1.-smoothstep(.35,.9,fw);
 float border=smoothstep(0.,.05,u)*smoothstep(0.,.035,1.-u);
 float fold=.5+.5*sin(u*10.5+v*3.2-beat*.75+wide*1.3+seed);fold*=fold;
 float fold2=.5+.5*sin(u*23.-v*6.+beat*.5+seed);
 float body=mix(.94,.13,pow(smoothstep(0.,.95,v),.55));
 float al=fade*border*(body+.13*ray*(1.-v*.5)+.20*fold*smoothstep(.1,.5,v)+.05*fold2);
 vec3 c=mix(ink,silk,smoothstep(.02,.48,v));c=mix(c,pearl,smoothstep(.4,1.,v)*.55);
 if(k==1||k==2)c=mix(c,ink,.45*smoothstep(.52,.7,fbm(vec2(u*3.+seed*5.,v*3.4-seed))));
 c*=.52+.5*fold+.18*fold2+.16*ray;
 float lip=smoothstep(.10,.0,abs(u-.985))+smoothstep(.07,.0,abs(u-.015));
 c+=silk*lip*.28;al+=lip*.10*fade*border;
 if(k==4){al=(1.-smoothstep(.7,1.,v))*smoothstep(0.,.08,u)*smoothstep(1.,.85,u)*(.75-.4*v+.2*ray);c=mix(ink,silk,v*.8+.2*ray)*(.75+.3*ray);}
 al=clamp(al,0.,1.);
 o=vec4(c*al*1.12,al)*alpha;}`;

export const FULL_V = HEAD + 'layout(location=0) in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
export const WATER_F = HEAD + `out vec4 o;uniform sampler2D koi,far;uniform vec2 size,pond,drift;uniform float px,t,dim,zoom,calm,frost,corner;uniform vec4 rip[10];uniform vec4 pane[3];uniform vec4 hush[5];uniform float depth[5];uniform float glass;
float web(vec2 uv){vec2 p=mod(uv*6.28318,6.28318)-250.;vec2 i=p;float c=1.;
 for(int n=0;n<4;n++){float T=t*.32*(1.-3.5/float(n+1));i=p+vec2(cos(T-i.x)+sin(T+i.y),sin(T-i.y)+cos(T+i.x));c+=1./length(vec2(p.x/(sin(i.x+T)/.005),p.y/(cos(i.y+T)/.005)));}
 c=1.17-pow(c/4.,1.4);return pow(abs(c),7.);}
vec2 at(vec2 p){return vec2(p.x/size.x,1.-p.y/size.y);}
float box(vec2 p,vec4 r,float k){vec2 d=abs(p-r.xy)-r.zw+k;return length(max(d,0.))+min(max(d.x,d.y),0.)-k;}
void main(){
 vec2 p=vec2(gl_FragCoord.x/px,size.y-gl_FragCoord.y/px),d=vec2(0.);float crest=0.;
 for(int i=0;i<10;i++){if(rip[i].w<=0.)continue;vec2 v=p-rip[i].xy;float r=length(v)+.01,a=rip[i].z;
  float R=270.*log(1.+a*1.5),w=22.+a*30.,x=(r-R)/w,e=exp(-x*x)*rip[i].w*pow(max(0.,1.-a/2.8),2.),s=sin(x*2.6+.6)*e*smoothstep(0.,.3,a);d+=v/r*s;crest+=s;}
 // clear sheets of glass on the surface
 vec2 lens=vec2(0.);float gl=0.,inside=0.;
 for(int i=0;i<3;i++){if(pane[i].z<=0.)continue;float b=box(p,pane[i],min(corner,pane[i].w));if(b<1.){float dx=box(p+vec2(1.,0.),pane[i],min(corner,pane[i].w))-box(p-vec2(1.,0.),pane[i],min(corner,pane[i].w)),dy=box(p+vec2(0.,1.),pane[i],min(corner,pane[i].w))-box(p-vec2(0.,1.),pane[i],min(corner,pane[i].w));
   vec2 nn=normalize(vec2(dx,dy)+1e-5);float near=clamp(1.+b/34.,0.,1.);lens=-nn*near*near*near*52.*glass;float lt=dot(nn,normalize(vec2(-.5,-.8)));
   gl=(smoothstep(-2.2,-.6,b)*(.34+.5*max(0.,lt)+.22*max(0.,-lt))+near*near*near*.10)*smoothstep(1.,0.,b)*glass;inside=smoothstep(1.,-1.,b)*glass;}}
 vec2 q=(p+drift)*.0052;
 vec2 sway=vec2(sin(q.y*2.3+t*.55)+.5*sin(q.y*5.1-q.x*2.+t*.8),cos(q.x*2.1-t*.47)+.5*cos(q.x*4.7+q.y*1.7+t*.7));
 vec2 w=d*19.+sway*1.9*calm+lens;
 float unit=clamp(min(size.x*.9,size.y*1.15),420.,1250.),fr=length((p-pond)*vec2(.78,1.))/unit;
 vec3 c=mix(vec3(.034,.315,.375),vec3(.02,.155,.235),smoothstep(0.,.42,fr));
 c=mix(c,vec3(.012,.055,.105),smoothstep(.3,.85,fr));c=mix(c,vec3(.01,.028,.06),smoothstep(.7,1.3,fr));
 float lit=exp(-fr*fr*2.2);
 vec2 cp=(p-size*.5)/mix(1.,zoom,.55)+size*.5+drift;
 float cs=web((cp+w*1.5)/760.),cs2=web((cp+w+vec2(330.,120.))/430.),light=(cs*.75+cs2*.25);
 vec4 f=texture(far,at(p+w*.5));
 c=c*(1.-f.a*.62)+f.rgb*(.10+.16*lit);
 c+=vec3(.20,.62,.62)*light*(.06+.34*lit);
 vec2 off=vec2(34.,62.)*min(1.,size.x/1100.+.3)*mix(1.,zoom,.8);float lod=log2(px*16.*zoom+1.);
 float sh=textureLod(koi,at(p+w*.6-off),lod).a*.7+textureLod(koi,at(p+w*.6-off*.55),lod+.8).a*.3;
 c*=1.-.60*sh;
 c+=textureLod(koi,at(p+w),lod+1.6).rgb*vec3(.5,.62,.62)*.34;
 vec4 k=vec4(texture(koi,at(p+w*1.05)).r,texture(koi,at(p+w)).g,texture(koi,at(p+w*.95)).b,texture(koi,at(p+w)).a);
 // koi sink out of the way of text
 float sunk=0.;for(int i=0;i<5;i++)if(hush[i].z>0.)sunk=max(sunk,depth[i]*smoothstep(54.,-26.,box(p,hush[i],min(30.,hush[i].w))));
 float veil=max(inside*frost,sunk);
 if(veil>.01){vec4 m=vec4(0.);float lod2=log2(px*5.)*veil;
  for(int i=0;i<12;i++){float a=float(i)*2.4,l=sqrt(float(i)+.5)*3.4*veil;m+=textureLod(koi,at(p+w+vec2(cos(a),sin(a))*l),lod2);}
  k=mix(k,m/12.,veil);k.rgb*=1.-.74*sunk;k.a*=1.-.5*sunk;}
 k.rgb*=.90+.62*light*(.25+.75*lit)+.10*lit;
 c=c*(1.-k.a)+k.rgb;
 c+=vec3(.62,.95,.95)*max(0.,crest)*.24;c*=1.+min(0.,crest)*.28;
 c=mix(c,mix(c*1.10,c*.60+vec3(.004,.030,.040),frost)+vec3(.006,.022,.026),inside);c+=vec3(.75,1.,.98)*gl;
 c*=dim;
 c=mix(c,c*c*(3.-2.*c),.22);
 float g=fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453);
 o=vec4(c+(g-.5)*.020,1.);}`;
export const DOT_V = HEAD + `uniform vec2 size,pond;uniform float t,px,dim;out float a;void main(){float n=float(gl_VertexID),g=n*2.4+t*.05,r=(30.+62.*sqrt(n))*min(1.2,size.x/1100.+.25);
vec2 p=pond+vec2(cos(g),sin(g))*(r+5.*cos(t+n))-vec2(0.,mod(t*7.+n*13.,90.)-45.);float b=.5+.5*sin(n*5.+t*1.6);a=b*.42*dim;gl_Position=vec4(p.x/size.x*2.-1.,1.-p.y/size.y*2.,0.,1.);gl_PointSize=(1.6+2.4*b)*px;}`;
export const DOT_F = HEAD + 'in float a;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;float v=exp(-d*d*4.)*a;o=vec4(vec3(.55,1.,.9)*v,0.);}';

