/* The desert, drawn on the graphics chip. World units are metres: x right, y up, z towards you. The doorways stand at z = 0. */
const SHADERS = {};

/* ---------- shared by the picture and the drifting sand ---------- */
SHADERS.ground = `
uniform sampler2D dunes, brush;
vec2 duv(vec2 p){float d=14.-p.y;return vec2(.5+.5*p.x/(max(d,0.)*.9+6.),d/(d+7.));}
vec2 buv(vec2 p){return vec2((p.x+7.)/14.,p.y/12.5);}
float inb(vec2 b){return step(0.,b.x)*step(b.x,1.)*step(0.,b.y)*step(b.y,1.);}
float land(vec2 p){vec2 b=buv(p);return textureLod(dunes,duv(p),0.).r-textureLod(brush,b,0.).r*inb(b);}
`;

SHADERS.scene = `
in vec2 uv; out vec4 o;
uniform vec2 res; uniform vec3 cam; uniform float S, shift, time, flood, frame, night; uniform vec3 paper;
uniform vec4 door[2];           // centre x, half width, height, how far today's light has risen
uniform vec4 slab;              // half width, height, bottom of the lettering, height of the lettering
uniform vec3 hot[2], cool[2]; uniform float glow[2], lit[2];
uniform vec4 man; uniform vec3 J[19];   // the person: x, ground, z, near enough to draw
uniform vec4 moon;              // centre and radius in screen heights, brightness
uniform vec4 ink[6];            // where a finger has stirred the light
uniform sampler2D names;
#define PI 3.14159265
` + SHADERS.ground + `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float cdf(float x){return .5+.5*tanh(clamp(x*1.35,-8.,8.));}
float box(float x,float a,float b,float s){return cdf((x-a)/s)-cdf((x-b)/s);}

/* the light behind each doorway: two colours that move like ink in water */
vec3 lamp(int k,vec2 q){
  vec4 d=door[k];vec2 w=q;
  for(int i=0;i<6;i++){vec2 r=q-ink[i].xy;float a=ink[i].z*exp(-dot(r,r)*2.6);float c=cos(a),s=sin(a);w+=mat2(c,s,-s,c)*r-r;}
  float x=(w.x-d.x)/max(d.y,.2),y=w.y/d.z,K=float(k)*9.;
  vec2 f=vec2(w.x*.75+K,w.y*.55-time*.045);
  float n1=vn(f+vec2(vn(f*1.7+time*.05),vn(f*1.6-time*.04+5.))*1.5),n2=vn(f*2.1+n1*2.2+K+time*.03);
  float lv=smoothstep(d.w+.26,d.w-.24,y+(n1-.5)*.62+(n2-.5)*.16);
  vec3 c=mix(cool[k],hot[k],lv);c=mix(c,mix(cool[k],hot[k],1.-lv)*1.05,smoothstep(.62,.95,n2)*.28);
  return c*c*(.70+.26*(1.-min(x*x,1.))+.16*n2)*glow[k];
}
vec3 mean(int k){vec3 c=mix(cool[k],hot[k],.25+.6*door[k].w);return c*c*1.25*glow[k]*lit[k];}
/* the names, cut through the stone: 1 where light comes through */
float cut(int k,vec2 q,float lod){
  vec2 t=vec2((q.x-door[k].x)/(2.*slab.x)+.5,(q.y-slab.z)/slab.w);if(t.x<0.||t.x>1.||t.y<0.||t.y>1.)return 0.;
  return textureLod(names,vec2((t.x+float(k))*.5,t.y),lod).r;
}
/* light pouring down through the lettering, from a lamp high behind the stone */
float shaft(int k,vec3 p,float lod){vec3 L=vec3(door[k].x*1.45,slab.z*4.1,-9.);if(p.z<=0.)return 0.;vec2 q=L.xy+(p.xy-L.xy)*(9./(p.z+9.));return cut(k,q,lod);}

/* share of a doorway's light that gets past the person */
float pass(vec3 p,vec4 d){
  float z=p.z-man.z;if(z<.02||man.w<.5)return 1.;
  float k=p.z/z,c=p.x+(man.x-p.x)*k,w=.23*k;
  float a=max(min(c+w,d.x+d.y)-max(c-w,d.x-d.y),0.)/max(2.*d.y,.01);
  float top=p.y+(man.y+1.5-p.y)*k,bot=p.y+(man.y-p.y)*k;
  float b=max(min(top,d.z)-max(bot,0.),0.)/d.z;return 1.-min(a,1.)*min(b,1.);
}
/* direction and strength of the light from a tall rectangle, solved exactly, so it carries no noise */
vec3 field(vec3 p,vec4 d){
  vec3 a=normalize(vec3(d.x-d.y,0.,0)-p),b=normalize(vec3(d.x+d.y,0.,0)-p),c=normalize(vec3(d.x+d.y,d.z,0)-p),e=normalize(vec3(d.x-d.y,d.z,0)-p);
  vec3 v=vec3(0),x;float l;
  x=cross(a,b);l=length(x);if(l>1e-5)v+=acos(clamp(dot(a,b),-1.,1.))*x/l;
  x=cross(b,c);l=length(x);if(l>1e-5)v+=acos(clamp(dot(b,c),-1.,1.))*x/l;
  x=cross(c,e);l=length(x);if(l>1e-5)v+=acos(clamp(dot(c,e),-1.,1.))*x/l;
  x=cross(e,a);l=length(x);if(l>1e-5)v+=acos(clamp(dot(e,a),-1.,1.))*x/l;
  return v*sign(dot(v,vec3(d.x,d.z*.5,0)-p))/6.2831853;
}
float shade(vec3 p,vec4 d){
  vec3 to=vec3(d.x,d.z*.42,0)-p;float s=1.;
  for(int i=1;i<8;i++){float k=float(i)/8.;k*=k;vec3 q=p+to*k;s=min(s,.5+.5*(q.y-land(q.xz))/(.03+d.z*.42*k));}
  return smoothstep(0.,1.,clamp(s,0.,1.));
}

vec3 sand(vec3 p,vec3 rd,float t){
  vec2 g=textureLod(dunes,duv(p.xz),0.).gb;float fade=exp(-t*.13);
  // ripples the wind has drawn
  float r=dot(p.xz,vec2(2.2,8.6))+2.6*vn(p.xz*vec2(.9,1.3))+.8*vn(p.xz*4.);
  vec2 b=buv(p.xz);float soft=0.;
  if(inb(b)>.5){vec2 e=vec2(1./360.,1./320.);float h=textureLod(brush,b,0.).r;soft=clamp(abs(h)*16.,0.,1.);
    g-=vec2(textureLod(brush,b+vec2(e.x,0),0.).r-textureLod(brush,b-vec2(e.x,0),0.).r,textureLod(brush,b+vec2(0,e.y),0.).r-textureLod(brush,b-vec2(0,e.y),0.).r)/vec2(.0778,.0781);}
  g+=vec2(.18,.95)*cos(r*3.1)*.125*fade*smoothstep(.0,.35,vn(p.xz*.4+2.)+.1)*(1.-.85*soft);
  vec3 n=normalize(vec3(-g.x,1,-g.y));
  // single grains, kept about the same size on screen at every distance
  float px=t*S/res.y*1.55,lf=log2(px/.004),lv=floor(lf),mixl=lf-lv,ce=.004*exp2(lv);
  vec2 ia=mod(floor(p.xz/vec2(ce,ce*2.4)),911.),ib=mod(floor(p.xz/vec2(ce*2.,ce*4.8)),911.);
  float ra=h1(ia),rb=h1(ib),r1=mix(ra,rb,smoothstep(.3,.7,mixl)),r2=mix(h1(ia+3.7),h1(ib+3.7),step(.5,mixl));
  float grain=.40+1.30*r1*r1;
  vec3 gn=normalize(n+vec3(r1-.5,0.,r2-.5)*1.5),q=p+vec3(0,.03,0),c=vec3(0);
  for(int k=0;k<2;k++){vec4 d=door[k];if(d.y<.002)continue;
    vec3 v=field(q,d);float back=p.z<0.?.12:1.;
    float E=max(dot(n,v),0.),sh=shade(q,d)*pass(q,d);
    float spark=pow(max(dot(gn,normalize(normalize(v+1e-6)-rd)),0.),90.)*step(.93,r2)*length(v)*13.;
    c+=mean(k)*(E*3.1*grain+spark)*sh*back;
    c+=cool[k]*cool[k]*lit[k]*glow[k]*shaft(k,p,3.2)*.16*max(n.y,0.)*grain*exp(-max(p.z-4.,0.)*.25);
  }
  // the moon, behind: silver along the crests
  vec3 ml=normalize(vec3(-.18,.42,-1.));float m=max(dot(n,ml),0.);
  c+=vec3(.86,.90,1.)*moon.w*((.014*m+.060*pow(m,6.))*grain+pow(max(dot(gn,normalize(ml-rd)),0.),60.)*step(.965,r1)*.30);
  return c;
}

/* the two standing stones, each with a doorway and a name cut right through */
vec3 stone(vec3 ro,vec3 rd,vec3 c,inout float end){
  for(int k=0;k<2;k++){
    vec4 d=door[k];const float T=.46;vec3 lo=vec3(d.x-slab.x,-1.,-T),hi=vec3(d.x+slab.x,slab.y,0);
    float tf=-ro.z/rd.z;if(tf<0.)continue;vec3 p=ro+rd*tf;float e=tf*S/res.y*.75;
    // the edge you can see down the side
    float sx=ro.x<d.x?lo.x:hi.x,ts=(sx-ro.x)/rd.x;vec3 ps=ro+rd*ts;
    if(ts>tf&&ts<end&&ps.z<0.&&ps.z>-T&&ps.y<hi.y){c=vec3(.010,.011,.014)*moon.w*(1.+3.*smoothstep(-T*.4,-T,ps.z));end=ts;}
    if(tf>end)continue;
    float cov=box(p.x,lo.x,hi.x,e)*box(p.y,-9.,hi.y,e);if(cov<.003)continue;
    float rough=vn(p.xy*vec2(7.,3.))*.5+vn(p.xy*31.)*.5;
    float ax=max(abs(p.x-d.x)-d.y,0.);
    vec3 f=vec3(.0035,.0037,.0045)+mean(k)*(.030*exp(-p.y*.75)+.020*exp(-length(vec2(ax,max(p.y-d.z,0.)))*3.))*(.55+.9*rough);
    f+=vec3(.05,.053,.06)*moon.w*smoothstep(e*2.+.012,0.,hi.y-p.y)*.6;
    // doorway
    float w=d.y;vec2 back=p.xy+rd.xy*(T/-rd.z);
    float in1=box(p.x,d.x-w,d.x+w,e)*box(p.y,-9.,d.z,e),deep=box(back.x,d.x-w,d.x+w,e*1.4)*box(back.y,-9.,d.z,e*1.4);
    float far=clamp(max((abs(back.x-d.x)-w)/max(abs(back.x-p.x),.001),(back.y-d.z)/max(abs(back.y-p.y),.001)),0.,1.);
    f=mix(f,mix(mean(k)*(.16+.62*(1.-far)),lamp(k,back),deep),in1);
    // lettering
    float lod=max(log2(e/.75*1024./(2.*slab.x)),0.),on=cut(k,p.xy,lod);
    if(on>.01){vec3 L=lamp(k,p.xy)*1.35+cool[k]*.16;float T2=.20,hit=1.;
      for(int i=1;i<=7;i++){float s=float(i)/7.;if(cut(k,p.xy+rd.xy*(T2*s/-rd.z),lod)<.5){hit=s;break;}}
      vec3 side=L*(.20+.55*hit);f=mix(f,hit<1.?side:L,smoothstep(.25,.75,on)*lit[k]);}
    c=mix(c,f,cov);if(cov>.5)end=tf;
  }
  return c;
}

/* the person, built from the joints worked out each frame */
float cap(vec3 p,vec3 a,vec3 b,float r,float s){vec3 u=p-a,v=b-a;float h=clamp(dot(u,v)/dot(v,v),0.,1.);return length(u-v*h)-mix(r,s,h);}
float mn(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float person(vec3 p){
  float d=length((p-J[0])*vec3(1.12,.93,1.))-.093;d-=.010*sin(p.x*95.)*sin(p.y*90.+1.)*sin(p.z*92.)*smoothstep(J[0].y-.03,J[0].y+.05,p.y);
  d=mn(d,cap(p,J[1],J[2],.043,.060),.05);
  d=mn(d,cap(p,J[5],J[8],.060,.060),.08);
  d=mn(d,cap(p,J[2],J[3],.128,.108),.10);
  d=mn(d,cap(p,J[3],J[4],.112,.150),.09);
  d=mn(d,cap(p,J[5],J[6],.052,.043),.04);d=mn(d,cap(p,J[6],J[7],.043,.034),.02);
  d=mn(d,cap(p,J[8],J[9],.052,.043),.04);d=mn(d,cap(p,J[9],J[10],.043,.034),.02);
  d=mn(d,cap(p,J[11],J[12],.080,.056),.04);d=mn(d,cap(p,J[12],J[13],.056,.040),.02);d=mn(d,cap(p,J[13],J[14],.042,.032),.02);
  d=mn(d,cap(p,J[15],J[16],.080,.056),.04);d=mn(d,cap(p,J[16],J[17],.056,.040),.02);d=mn(d,cap(p,J[17],J[18],.042,.032),.02);
  return d;
}
vec3 figure(vec3 ro,vec3 rd,vec3 c,inout float end){
  if(man.w<.5)return c;vec3 m=vec3(man.x,man.y+.78,man.z),oc=ro-m;float b=dot(oc,rd),h=b*b-dot(oc,oc)+.95*.95;if(h<0.)return c;
  h=sqrt(h);float t=max(-b-h,.05),far=-b+h,near=1e3,tn=t,px=S/res.y*.9;bool on=false;
  for(int i=0;i<44;i++){float d=person(ro+rd*t);float q=d/(t*px);if(q<near){near=q;tn=t;}if(d<.0009*t){on=true;break;}t+=d*.9;if(t>far)break;}
  if(tn>end+.2)return c;float a=on?1.:smoothstep(1.,0.,near);if(a<.01)return c;
  vec3 p=ro+rd*tn;vec2 e=vec2(1,-1)*.004;
  vec3 n=normalize(e.xyy*person(p+e.xyy)+e.yyx*person(p+e.yyx)+e.yxy*person(p+e.yxy)+e.xxx*person(p+e.xxx));
  vec3 l=vec3(.0025,.0022,.003);for(int k=0;k<2;k++){vec3 v=field(p+n*.02,door[k]);l+=mean(k)*max(dot(n,v),0.)*(.22+1.1*pow(1.-max(dot(n,-rd),0.),2.5));}
  l+=vec3(.86,.9,1.)*moon.w*.05*pow(max(dot(n,normalize(vec3(-.18,.7,-1.))),0.),3.);
  if(a>.5)end=min(end,tn);return mix(c,l,a);
}

void main(){
  vec2 q=(uv-.5)*vec2(res.x/res.y,1);
  vec3 ro=cam,rd=normalize(vec3(q.x*S,q.y*S+shift,-1));
  float far=80.,t=far;bool on=false;
  // walk the ray over the dunes
  float top=1.75;
  if(rd.y<0.||ro.y<top){
    float a=ro.y>top?(top-ro.y)/rd.y:.05,last=a;
    for(int i=0;i<72;i++){vec3 p=ro+rd*a;float h=p.y-land(p.xz);if(h<.0005*a){on=true;break;}if(a>far||(rd.y>0.&&p.y>top))break;last=a;a+=max(h*.55,.011*a);}
    if(on){float b=a;a=last;for(int i=0;i<7;i++){float m=(a+b)*.5;vec3 p=ro+rd*m;if(p.y<land(p.xz))b=m;else a=m;}t=b;}
  }
  float end=on?t:far;vec3 c;
  vec2 mq=q-moon.xy;float md=length(mq);
  vec3 sky=vec3(.0013,.0015,.0023)+vec3(.009,.010,.0155)*exp(-max(rd.y,0.)*7.);
  sky+=vec3(.90,.93,1.)*moon.w*(.0075*exp(-max(md-moon.z,0.)*7.)+.0035*exp(-max(md-moon.z,0.)*26.));
  c=on?mix(sand(ro+rd*t,rd,t),sky*1.1,1.-exp(-max(t-13.,0.)*.085)):sky;
  c=stone(ro,rd,c,end);
  c=figure(ro,rd,c,end);
  // light held in the air, low over the sand
  float ign=h1(gl_FragCoord.xy+mod(frame,61.)*vec2(1.7,2.3));
  const int N=18;float e2=min(end,22.),ds=e2/float(N);vec3 fog=vec3(0);
  for(int i=0;i<N;i++){vec3 p=ro+rd*ds*(float(i)+ign);if(p.z<.02)break;
    float low=exp(-max(p.y,0.)*.8),dens=.30+1.7*low*vn(p.xz*vec2(.5,.7)+vec2(time*.05,time*.02));
    for(int k=0;k<2;k++){vec4 d=door[k];if(d.y<.002)continue;
      vec3 v=vec3(d.x,min(d.z*.5,p.y+1.),0)-p;v.x=sign(v.x)*max(abs(v.x)-d.y*.6,0.);float r2=dot(v,v)+.02,area=2.*d.y*d.z;vec3 l=v/sqrt(r2);
      float g=.5,ph=(1.-g*g)/pow(1.+g*g-2.*g*dot(rd,l),1.5);
      fog+=mean(k)*area*abs(l.z)/(PI*r2+area)*ph*dens*pass(p,d);
      fog+=cool[k]*cool[k]*lit[k]*glow[k]*shaft(k,p,2.6)*1.5*exp(-p.z*.34);
    }}
  c+=fog*ds*.0036;
  c*=1.-.48*dot(uv-.5,uv-.5);
  c=1.-exp(-c*1.6);c=pow(c,vec3(.4545));c=mix(c,c*c*(3.-2.*c),.55)*night;
  c=mix(c,paper,flood);
  gl_FragDepth=end<far?clamp(end/100.,0.,.98):.99;
  o=vec4(c+(h1(gl_FragCoord.xy+mod(frame,97.))-.5)/150.,1);
}`;

/* ---------- the moon: one grain for every second of today ---------- */
SHADERS.grainStep = `
in vec3 p; in vec3 v; out vec3 op; out vec3 ov;
uniform float dt,time,left,R,ground,gather,form,needle,wide; uniform vec4 ptr; uniform float ptrOn,dial; uniform vec2 tip;
float r(float n){uint x=floatBitsToUint(n+1.);x^=x>>16;x*=2146121005u;x^=x>>15;x*=2221713035u;x^=x>>16;return float(x>>8)/16777216.;}
vec2 rot(vec2 a,float t){float c=cos(t),s=sin(t);return vec2(c*a.x-s*a.y,s*a.x+c*a.y);}
vec3 face(float i){                // the same grains, as a compass
  float k=r(i+.13),a=r(i+.37)*6.2831853,j=r(i+.71)-.5,l=r(i+.53);vec2 q;
  if(k<.30)q=(1.+j*.022)*vec2(cos(a),sin(a));
  else if(k<.38)q=(.80+j*.010)*vec2(cos(a),sin(a));
  else if(k<.62){float m=floor(l*72.),b=m/72.*6.2831853;float big=mod(m,18.)<.5?1.:mod(m,6.)<.5?.55:.22;q=rot(vec2(j*(big>.9?.030:.012),.965-r(i+.91)*.20*big),b);}
  else if(k<.645)q=vec2(cos(a),sin(a))*.045*sqrt(l);
  else if(k<.665){float y=sqrt(l);q=vec2(j*.13*y,1.055+.10*(1.-y));q.y=1.06+.095*y;}
  else{float s=l<.62?1.:-1.,y=pow(r(i+.91),.8)*.74;q=rot(vec2(j*.17*(1.-y/.74),y*s),needle);}
  vec3 d=vec3(q,j*.02);d.yz=rot(d.yz,tip.y);d.xz=rot(d.xz,tip.x);return d;
}
void main(){
  float i=float(gl_VertexID),q=r(i+.7);vec3 P=p,V=v;
  float m=smoothstep(q*.55,q*.55+.45,form);
  bool held=i<left;
  if(!held&&m<=0.){
    if(P.y>ground){V.y-=.036*dt;V.x*=.985;V.z*=.98;P+=V*dt;if(P.y<=ground){P=vec3((r(i+floor(time))-.5)*wide,ground-.002,0);V=vec3(0);}}
    else{V=vec3(0);P.y=ground-.002;}
  }else{
    float y=1.-2.*(i+.5)/max(left,1.),ph=i*2.39996323,s=sqrt(max(1.-y*y,0.));
    vec3 a=vec3(s*cos(ph),y,s*sin(ph))*(1.-.09*pow(r(i+.3),3.))+(vec3(r(i+2.1),r(i+2.3),r(i+2.7))-.5)*.035;
    a.yz=rot(a.yz,-.42);a.xz=rot(a.xz,time*.03);
    vec3 T=held?a*R:P;if(m>0.)T=mix(T,face(i)*dial,m);
    float on=held?smoothstep(q*.6,q*.6+.4,gather):m;
    float k=mix(9.,34.,r(i+.2))*on,c=2.*sqrt(max(k,.01))*.86;
    V+=((T-P)*k-V*c)*dt;
    float sw=(m*(1.-m)*4.+(held?on*(1.-on)*4.:0.));V.xy+=vec2(-P.y,P.x)*sw*5.*dt*(.6+q);
    vec2 d=P.xy-ptr.xy;float f=exp(-dot(d,d)/.0016)*ptrOn;
    V.xy+=(ptr.zw*(5.+9.*q)+normalize(d+1e-5)*.55*q)*f*min(dt*22.,1.)*.35;V.z+=(q-.5)*f*.02;
    P+=V*dt;
  }
  op=P;ov=V;
}`;
SHADERS.grainDraw = `
in vec3 p; in vec3 v; uniform vec4 moon; uniform float aspect,left,R,dotpx,ground,form,zoom,lum; uniform vec3 tintL,tintR; out vec3 col;
float r(float n){uint x=floatBitsToUint(n+1.);x^=x>>16;x*=2146121005u;x^=x>>15;x*=2221713035u;x^=x>>16;return float(x>>8)/16777216.;}
void main(){
  float i=float(gl_VertexID),q=r(i+.7),m=smoothstep(q*.55,q*.55+.45,form);bool held=i<left;gl_Position=vec4(2,2,2,1);gl_PointSize=1.;col=vec3(0);
  if(m<=0.&&p.y<=ground+.001)return;
  vec3 n=p/max(length(p),1e-4);float off=clamp(abs(length(p)-R*.97)/R*4.-.2,0.,1.);
  float l=max(dot(n,normalize(vec3(-.60,.50,.72))),0.),b=n.z>-.05?.025+1.75*pow(l,1.8):.008;
  vec3 c=vec3(.97,.96,.94)*b;
  if(n.z>0.){c+=tintL*pow(max(dot(n,normalize(vec3(-.62,-.72,.35))),0.),3.)*.30+tintR*pow(max(dot(n,normalize(vec3(.62,-.72,.35))),0.),3.)*.30;}
  c=mix(c,vec3(.97,.96,.94)*(.14+.5*q*q),off);
  float k=r(i+.13),south=step(.665,k)*step(.62,r(i+.53));c=mix(c,vec3(.97,.96,.94)*(.35+.75*q)*mix(1.,.34,south),m);
  if(!held&&m<=0.)c=vec3(1.);
  col=c*lum;float s=dotpx*(.72+.62*r(i+.45))*((!held&&m<=0.)?1.35:1.);
  gl_PointSize=max(s,1.);vec2 e=moon.xy+p.xy*zoom/(1.-.25*p.z);gl_Position=vec4(e.x*2./aspect,e.y*2.,.975,1);
}`;
SHADERS.grainDot = 'in vec3 col;out vec4 o;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.2,length(d));o=vec4(pow(1.-exp(-col*2.3),vec3(.85))*a,a);}';

/* ---------- sand carried low over the dunes by the wind ---------- */
SHADERS.windDraw = `
uniform vec3 cam;uniform float S,shift,time,aspect,dotpx,night;uniform vec4 door[2];uniform vec3 hot[2],cool[2];uniform float lit[2],glow[2];out vec3 col;
` + SHADERS.ground + `
float r(float n){uint x=floatBitsToUint(n+1.);x^=x>>16;x*=2146121005u;x^=x>>15;x*=2221713035u;x^=x>>16;return float(x>>8)/16777216.;}
void main(){
  float i=float(gl_VertexID),a=r(i),b=r(i+.31),c=r(i+.77),life=fract(time*(.05+.06*c)+a);
  vec2 g=vec2(-9.+18.*fract(b+time*(.012+.02*c)+a*.3),.4+10.*r(i+floor(time*(.05+.06*c)+a)*7.+.5));
  g.x+=life*1.6;g.y+=.5*sin(time*.5+a*40.)*life;
  float h=land(g)+.02+.16*c*c*sin(life*3.1416);vec3 p=vec3(g.x,h,g.y),d=p-cam;gl_Position=vec4(2,2,2,1);gl_PointSize=1.;col=vec3(0);
  if(d.z>-.6)return;
  vec2 s=vec2(d.x,d.y)/-d.z;gl_Position=vec4(s.x/S*2./aspect,(s.y-shift)/S*2.,clamp(length(d)/100.-.0012,0.,.97),1);
  vec3 L=vec3(0);for(int k=0;k<2;k++){vec3 v=vec3(door[k].x,door[k].z*.45,0)-p;vec3 m=mix(cool[k],hot[k],.6);L+=m*m*lit[k]*glow[k]*door[k].y*4./(1.+dot(v,v));}
  float gust=smoothstep(.35,.8,sin(g.x*.5-time*.6+g.y*.7)*.5+.5);
  col=(L*.9+.02)*sin(life*3.1416)*gust*(.4+c)*night;gl_PointSize=max(dotpx*(.7+1.6/(-d.z)),1.);
}`;
