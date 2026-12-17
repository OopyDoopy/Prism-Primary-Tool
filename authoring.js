/* Flight-First Oklab and CIE 1976 u′v′ primary authoring. */
'use strict';
const $=id=>document.getElementById(id);
const P709={r:[.640,.330],g:[.300,.600],b:[.150,.060],w:[.3127,.3290]};
const PP3={r:[.680,.320],g:[.265,.690],b:[.150,.060],w:[.3127,.3290]};
const P2020={r:[.708,.292],g:[.170,.797],b:[.131,.046],w:[.3127,.3290]};
const PAP1={r:[.713,.293],g:[.165,.830],b:[.128,.044],w:[.32168,.33767]};
const M709XYZ=[.4123907993,.3575843394,.1804807884,.2126390059,.7151686788,.0721923154,.0193308187,.1191947798,.9505321522];
const MXYZ709=[3.2409699419,-1.5373831776,-.4986107603,-.9692436363,1.8759675015,.0415550574,.0556300797,-.2039769589,1.0569715142];
const LMS_TO_BT709=[5.31371789,-4.43611139,.12239350,-.60034891,1.75409022,-.15374131,-.03278170,-.12974283,1.16252453];
const I3=[1,0,0,0,1,0,0,0,1];
const m3v=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
function m3mul(a,b){const out=Array(9).fill(0);for(let r=0;r<3;r++)for(let c=0;c<3;c++)for(let k=0;k<3;k++)out[r*3+c]+=a[r*3+k]*b[k*3+c];return out}
function det3(m){return m[0]*(m[4]*m[8]-m[5]*m[7])-m[1]*(m[3]*m[8]-m[5]*m[6])+m[2]*(m[3]*m[7]-m[4]*m[6])}
function inv3(m){const [a,b,c,d,e,f,g,h,i]=m,A=e*i-f*h,B=c*h-b*i,C=b*f-c*e,D=f*g-d*i,E=a*i-c*g,F=c*d-a*f,G=d*h-e*g,H=b*g-a*h,I=a*e-b*d,det=a*A+b*D+c*G;if(!Number.isFinite(det)||Math.abs(det)<1e-12)throw Error('Primary transform is singular');return [A/det,B/det,C/det,D/det,E/det,F/det,G/det,H/det,I/det]}

const maxAbs=m=>Math.max(...m.map(Math.abs));
const matScale=(m,t)=>m.map(v=>v*t);
function mat3Exp(A){
 const magnitude=maxAbs(A);
 if(!Number.isFinite(magnitude))throw Error('Non-finite matrix exponential');
 const s=Math.max(0,Math.ceil(Math.log2(magnitude)+Math.log2(6)));
 const B=matScale(A,2**-s);
 let sum=I3,term=I3;
 for(let k=1;k<=12;k++){
  term=matScale(m3mul(term,B),1/k);
  sum=sum.map((v,i)=>v+term[i]);
 }
 for(let k=0;k<s;k++)sum=m3mul(sum,sum);
 return sum;
}
function mat3Log(M){
 let root=M,s=0;
 const distance=m=>maxAbs(m.map((v,i)=>v-I3[i]));
 while(distance(root)>=.15){
  if(++s>24)throw Error('Matrix logarithm reduction failed');
  let y=root,z=I3,converged=false;
  for(let i=0;i<32;i++){
   const iy=inv3(y),iz=inv3(z);
   y=y.map((v,j)=>(v+iz[j])/2);
   z=z.map((v,j)=>(v+iy[j])/2);
   if(maxAbs(m3mul(y,y).map((v,j)=>v-root[j]))<1e-13*Math.max(1,maxAbs(root))){
    converged=true;break;
   }
  }
  if(!converged)throw Error('Matrix square root failed');
  root=y;
 }
 const delta=root.map((v,i)=>v-I3[i]);
 let term=delta,sum=delta;
 for(let k=2;k<=12;k++){
  term=m3mul(term,delta);
  sum=sum.map((v,i)=>v+term[i]*(k%2?1:-1)/k);
 }
 return matScale(sum,2**s);
}
function mat3Pow(M,t){
 if(t===0)return I3;
 if(t===1)return M;
 try{
  const result=mat3Exp(matScale(mat3Log(M),t));
  if(result.every(Number.isFinite))return result;
 }catch(e){/* Some real matrices have no usable principal logarithm. */}
 const linear=M.map((v,i)=>I3[i]+t*(v-I3[i]));
 return linear.every(Number.isFinite)&&Math.abs(det3(linear))>=1e-7?linear:M;
}
function linear709ToOklab(rgb){
 const lms=m3v([.4122214708,.5363325363,.0514459929,.2119034982,.6806995451,.1073969566,.0883024619,.2817188376,.6299787005],rgb).map(Math.cbrt);
 return m3v([.2104542553,.7936177850,-.0040720468,1.9779984951,-2.4285922050,.4505937099,.0259040371,.7827717662,-.8086757660],lms);
}
const oklabChroma=([,a,b])=>Math.hypot(a,b);
const oklabHueDeg=([,a,b])=>Math.atan2(b,a)*180/Math.PI;
const wrapDeg=d=>((d+180)%360+360)%360-180;
function xyToUPrimeVPrime([x,y]){
 const d=-2*x+12*y+3;
 return [4*x/d,9*y/d];
}
function uPrimeVPrimeToXY([u,v]){
 const d=6*u-16*v+12;
 return [9*u/d,4*v/d];
}

function xyToXYZ(x,y){const yy=Math.abs(y)>1e-12?y:(y<0?-1e-12:1e-12);return [x/yy,1,(1-x-y)/yy]}
function xyzToXy(xyz){const s=xyz[0]+xyz[1]+xyz[2];return Math.abs(s)>1e-12?[xyz[0]/s,xyz[1]/s]:[1/3,1/3]}
function rgb2xyz(p,white){const r=xyToXYZ(...p.r),g=xyToXYZ(...p.g),b=xyToXYZ(...p.b),w=xyToXYZ(...white);const dirs=[r[0],g[0],b[0],r[1],g[1],b[1],r[2],g[2],b[2]];const s=m3v(inv3(dirs),w);return [r[0]*s[0],g[0]*s[1],b[0]*s[2],r[1]*s[0],g[1]*s[1],b[1]*s[2],r[2]*s[0],g[2]*s[1],b[2]*s[2]]}
const V=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const mul=(a,k)=>[a[0]*k,a[1]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const len=a=>Math.hypot(...a);
const norm=a=>len(a)>1e-12?mul(a,1/len(a)):[1,0];
function rotate(a,degree){const t=degree*Math.PI/180,c=Math.cos(t),s=Math.sin(t);return [c*a[0]-s*a[1],s*a[0]+c*a[1]]}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function barycentric(p,a,b,c){const ab=V(b,a),ac=V(c,a),ap=V(p,a),den=cross(ab,ac);if(Math.abs(den)<1e-12)throw Error('Degenerate gamut triangle');const wb=cross(ap,ac)/den,wc=cross(ab,ap)/den;return [1-wb-wc,wb,wc]}
function constrainWhite(w,p){const original=barycentric(w,p.r,p.g,p.b),weights=original.map(v=>Math.max(v,.01)),sum=weights.reduce((a,b)=>a+b,0),v=weights.map(x=>x/sum);return {point:plus(plus(mul(p.r,v[0]),mul(p.g,v[1])),mul(p.b,v[2])),changed:original.some((x,i)=>Math.abs(x-v[i])>1e-10)}}
function planckXY(k){const T=clamp(k,1667,25000);const x=T<=4000?-0.2661239e9/T**3-0.2343580e6/T**2+.8776956e3/T+.179910:-3.0258469e9/T**3+2.1070379e6/T**2+.2226347e3/T+.240390;let y;if(T<=2222)y=-1.1063814*x**3-1.34811020*x*x+2.18555832*x-.20219683;else if(T<=4000)y=-.9549476*x**3-1.37418593*x*x+2.09137015*x-.16748867;else y=3.081758*x**3-5.87338670*x*x+3.75112997*x-.37001483;return [x,y]}
function xyToUV(xy){const den=-2*xy[0]+12*xy[1]+3;return Math.abs(den)>1e-12?[4*xy[0]/den,6*xy[1]/den]:[0,0]}
function uvToXY(uv){const den=2*uv[0]-8*uv[1]+4;return Math.abs(den)>1e-12?[3*uv[0]/den,2*uv[1]/den]:[1/3,1/3]}
function planckNormal(k){const kel=clamp(k,1667,25000),m=1e6/kel,mw=Math.min(1e6/1667,m+.5),mc=Math.max(1e6/25000,m-.5),warm=xyToUV(planckXY(1e6/mw)),cool=xyToUV(planckXY(1e6/mc)),t=norm(V(cool,warm));return norm([t[1],-t[0]])}
function tempTintXY(k,duv){return uvToXY(plus(xyToUV(planckXY(k)),mul(planckNormal(k),duv)))}
function xyToTempTint(xy){const target=xyToUV(xy);let lo=1e6/25000,hi=1e6/1667;for(let i=0;i<72;i++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3,u1=xyToUV(planckXY(1e6/m1)),u2=xyToUV(planckXY(1e6/m2));const e1=V(u1,target),e2=V(u2,target);if(dot(e1,e1)<dot(e2,e2))hi=m2;else lo=m1}const k=1e6/((lo+hi)/2),ref=xyToUV(planckXY(k));return [k,dot(V(target,ref),planckNormal(k))]}
const PRESET_WHITE={d65:[.3127,.3290],d60:[.32168,.33767],d55:[.33242,.34743],d50:[.34567,.3585],dci:[.3140,.3510]};
const GAMUTS={bt709:P709,p3:PP3,bt2020:P2020,ap1:PAP1};
function getLMSChromas(){const rgbXyz=m3mul(M709XYZ,LMS_TO_BT709);const axis=k=>xyzToXy([rgbXyz[k],rgbXyz[k+3],rgbXyz[k+6]]);return {r:axis(0),g:axis(1),b:axis(2),w:P709.w}}
GAMUTS.lms=getLMSChromas();
const AUTHOR_IDS=['strength','basisScale','globalReach','globalHue','rReach','rHue','gReach','gHue','bReach','bHue','temperature','tint'];
const GRADE_IDS=['saturation','highlightSat','dechroma','anchorIn','anchorOut','contrast','deepShadowV2','highlightContrast','shadowContrast','highlights','shadows'];
const PSY_IDS=['psyHighlights','psyShadows','psyContrast','psyPurity','psyConeExponent','psyGamutAmount','psyCompression','psyAnchorIn','psyAnchorOut','psyFitPower'];
const FLIGHT_KEYS=['r','g','b'];
const FLIGHT_IDS=FLIGHT_KEYS.flatMap(k=>[k+'Atten',k+'FlightHue']);
const ALL_PAIRS=[...FLIGHT_IDS,...AUTHOR_IDS,...GRADE_IDS,...PSY_IDS];
function controlsPrimary(){return {gamut:$('authorGamut').value,unbounded:$('extrapolate').checked,kelvin:+$('temperature').value,tint:+$('tint').value,strength:+$('strength').value,basisScale:+$('basisScale').value,globalReach:+$('globalReach').value,globalHue:+$('globalHue').value,rReach:+$('rReach').value,rHue:+$('rHue').value,gReach:+$('gReach').value,gHue:+$('gHue').value,bReach:+$('bReach').value,bHue:+$('bHue').value}}
function controlsGrade(){return {saturation:+$('saturation').value,highlightSat:+$('highlightSat').value,dechroma:+$('dechroma').value,anchorIn:+$('anchorIn').value,anchorOut:+$('anchorOut').value,contrast:+$('contrast').value,flare:clamp(+$('deepShadowV2').value,0,1)**5,highlightContrast:+$('highlightContrast').value,shadowContrast:+$('shadowContrast').value,highlights:+$('highlights').value,shadows:+$('shadows').value}}
const AXIS_MIXES={r:[1,0,0],g:[0,1,0],b:[0,0,1],y:[1,1,0],c:[0,1,1],m:[1,0,1]};
const AXIS_COLORS={r:'#ff6262',g:'#62e887',b:'#6d8fff',y:'#f4db4c',c:'#4de3d2',m:'#ed54bf'};
function axisGeometry(matrix){const xyz={r:[matrix[0],matrix[3],matrix[6]],g:[matrix[1],matrix[4],matrix[7]],b:[matrix[2],matrix[5],matrix[8]]};for(const k of ['y','c','m']){const mix=AXIS_MIXES[k];xyz[k]=[0,1,2].map(i=>xyz.r[i]*mix[0]+xyz.g[i]*mix[1]+xyz.b[i]*mix[2])}return {xyz,xy:Object.fromEntries(Object.entries(xyz).map(([k,v])=>[k,xyzToXy(v)]))}}
let importedInset=null;
function resolveBlowoutInset(low,mid,high,blowout){
 const b=clamp(blowout,0,1);
 if(b===.5)return mid;
 const t=b*2;
 const [from,to,weight]=b<.5?[low,mid,t*t]:[mid,high,t-1];
 return from.map((v,i)=>v*(1-weight)+to[i]*weight);
}

let blowoutTripletCache=null;
function deriveBlowoutTriplet(mode,baseInset,strength,flightTargets){
 const key=JSON.stringify([mode,baseInset,flightTargets,strength]);
 if(blowoutTripletCache?.key===key)return blowoutTripletCache.triplet;
 let insetLow,insetMid,insetHigh;
 if(mode==='flight'&&flightTargets){
  const solve=attenuate=>solveFlightInset({
   gamut:flightTargets.gamut,
   axes:Object.fromEntries(FLIGHT_KEYS.map(k=>{
    const axis=flightTargets.axes[k];
    return [k,{...axis,attenPct:attenuate(axis.attenPct)}];
   })),
  },FLIGHT_REF_SHOULDER);
  insetMid=mat3Pow(solveFlightInset(flightTargets,FLIGHT_REF_SHOULDER),strength);
  insetLow=mat3Pow(solve(a=>Math.max(5,Math.min(a,a*.45))),strength);
  insetHigh=mat3Pow(solve(a=>Math.min(90,Math.max(a,a+(90-a)*.65))),strength);
 }else{
  insetMid=mat3Pow(baseInset,strength);
  const power=exponent=>{
   const matrix=mat3Pow(insetMid,exponent);
   return Math.abs(det3(matrix))>=1e-7?matrix:insetMid;
  };
  insetLow=power(.45);
  insetHigh=power(1.45);
 }
 const triplet={insetLow,insetMid,insetHigh};
 blowoutTripletCache={key,triplet};
 return triplet;
}

function buildPrism(mode=$('authorMode').value,override=importedInset){
 const c=controlsPrimary(),fixedReference=Boolean(override)||mode==='flight';
 const gamut=override?'imported':mode==='flight'?$('flightGamut').value:c.gamut;
 const base=override?P709:GAMUTS[gamut],signedBasis=gamut==='lms';
 const extendedReach=!fixedReference&&(signedBasis||c.unbounded);
 const d65=c.kelvin===6501.7344&&c.tint===.0031730535;
 const requested=fixedReference||d65?P709.w:tempTintXY(c.kelvin,c.tint);
 const safeWhite=fixedReference||signedBasis?{point:requested,changed:false}:constrainWhite(requested,base);
 const w=safeWhite.point;
 const reference=fixedReference&&base===P709?M709XYZ:rgb2xyz(base,w),referenceAxes=axisGeometry(reference);
 const flightTo709=mode==='flight'&&!override?inv3(bt709ToGamut(gamut)):I3;
 let triplet,authored;
 if(fixedReference){
  triplet=deriveBlowoutTriplet(mode,override,c.strength,override?null:readFlightTargets());
  authored=m3mul(m3mul(reference,triplet.insetMid),flightTo709);
 }else{
  const maxReach=extendedReach?2:1,uv=xyToUPrimeVPrime(w);
  const xy=Object.fromEntries(FLIGHT_KEYS.map(k=>{
   const reach=clamp(c.globalReach*c[k+'Reach'],.05,maxReach);
   const hue=c.globalHue+c[k+'Hue'];
   return [k,uPrimeVPrimeToXY(plus(uv,mul(rotate(V(xyToUPrimeVPrime(base[k]),uv),hue),reach*c.basisScale)))];
  }));
  const x2r=inv3(reference),t709r=m3mul(x2r,M709XYZ);
  const neutralGeometry=c.basisScale===1&&c.globalReach===1&&c.globalHue===0&&
   FLIGHT_KEYS.every(k=>c[k+'Reach']===1&&c[k+'Hue']===0);
  const primaryXYZ=neutralGeometry?reference:rgb2xyz(xy,w);
  const baseInset=neutralGeometry?t709r:m3mul(m3mul(x2r,primaryXYZ),t709r);
  triplet=deriveBlowoutTriplet(mode,baseInset,c.strength,null);
  authored=c.strength===1?primaryXYZ:m3mul(m3mul(reference,triplet.insetMid),inv3(t709r));
 }
 const {insetLow,insetMid,insetHigh}=triplet;
 const inset=resolveBlowoutInset(insetLow,insetMid,insetHigh,+$('dechroma').value);
 const formationTo709=inv3(inset),outset=formationTo709;
 const axes=axisGeometry(authored);
 const effectiveXY={r:axes.xy.r,g:axes.xy.g,b:axes.xy.b};
 const yWeights=m3mul(M709XYZ,formationTo709).slice(3,6);
 const neutral=m3v(inset,fixedReference?[1,1,1]:m3v(MXYZ709,xyToXYZ(...w))),neutralInv=1/(neutral.reduce((s,v,i)=>s+v*yWeights[i],0)||1);
 return {xy:effectiveXY,base,white:w,requestedWhite:requested,whiteConstrained:safeWhite.changed,...triplet,inset,outset,formationTo709,yWeights,neutral,neutralInv,unbounded:extendedReach,gamut,axes,referenceAxes,referenceXYZ:reference,authoredXYZ:authored,flightTo709};
}

const FLIGHT_REF_SHOULDER={peak:1,anchorOut:.18,comp:1.5,clip:100,mode:'1'};
const DEFAULT_FLIGHT={flightGamut:'bt709',rAtten:75,rFlightHue:6,gAtten:85,gFlightHue:-2,bAtten:78,bFlightHue:0};
const PRISM_DEFAULT_INSET=[0.7228705012322695,0.21589735639532512,0.061232142372405346,
 0.0853092564867603,0.8165569898943256,0.09813375361891409,
 0.06321717534815295,0.1724800035633392,0.7643028210885079];
const OFF_DIAGONALS=[1,2,3,5,6,7];
const flightSeed=OFF_DIAGONALS.map(i=>PRISM_DEFAULT_INSET[i]);
let flightCache=null,referenceFlightCache=null;
function flightShoulderParams(){
 const anchorOut=Math.max(0,+$('anchorOut').value);
 return {peak:Math.max(previewPeak(),anchorOut+1e-6),anchorOut,
  comp:Math.max(1,+$('compression').value||1),clip:Math.max(.001,+$('whiteClip').value||100),mode:$('shoulderMode').value};
}
function flightSample(p,axis,ev,s){
 const input=axis.map(v=>v*2**ev);
 const rgb=m3v(p.outset,m3v(p.inset,input).map(v=>selectedShoulder(v,s.peak,s.anchorOut,s.comp,s.clip,s.mode)));
 return {ev,rgb,lab:linear709ToOklab(rgb)};
}
function flightMetrics(axis,lab,peak=1){
 const input=linear709ToOklab(axis.map(v=>v*peak));
 return {attenPct:clamp(100*(1-oklabChroma(lab)/oklabChroma(input)),0,100),
  hueDriftDeg:wrapDeg(oklabHueDeg(lab)-oklabHueDeg(input))};
}
function computeFormationFlights(p,s=flightShoulderParams()){
 return Object.fromEntries(Object.entries(AXIS_MIXES).map(([k,mix])=>{
  const axis=m3v(p.flightTo709??I3,mix);
  const samples=Array.from({length:41},(_,i)=>flightSample(p,axis,i/4-2,s));
  return [k,{samples,...flightMetrics(axis,samples[24].lab,s.peak)}];
 }));
}
const isPrismTone=()=>Number($('toneMapper').value)===0;
const probeTone=inputs=>window.evalActiveToneMapperBatch?.(inputs);
const referenceLoading='Loading reference transform…';
function drawReferenceLoading(canvas){
 const ctx=canvas.getContext('2d');
 ctx.save();ctx.fillStyle='#0b0d10';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#aab3bd';ctx.font='20px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(referenceLoading,canvas.width/2,canvas.height/2);ctx.restore();
}
function computeExternalFlights(){
 if(typeof window.evalActiveToneMapperBatch!=='function')return null;
 const axes=Object.entries(AXIS_MIXES);
 const stops=Array.from({length:41},(_,i)=>i/4-2);
 const out=probeTone(axes.flatMap(([,axis])=>stops.map(ev=>axis.map(v=>v*2**ev))));
 if(!out)return null;
 const peak=Math.max(activeTonePeak(),1e-6);
 return Object.fromEntries(axes.map(([key,axis],row)=>{
  const samples=stops.map((ev,i)=>{
   const offset=(row*stops.length+i)*3;
   const rgb=Array.from(out.subarray(offset,offset+3));
   return {ev,rgb,lab:linear709ToOklab(rgb.map(v=>v/peak))};
  });
  return [key,{samples,...flightMetrics(axis,samples[24].lab)}];
 }));
}
function boundaryToeMargin(inset){
 return 100*Math.min(...Object.values(AXIS_MIXES).map(axis=>{
  const w=m3v(inset,axis);
  return Math.min(...w)/Math.max(...w,1e-12);
 }));
}

const DIAG_AXES=['r','g','b','y','c','m'];
function computeGoldilocksMetrics(p){
 const evaluate=makePrismDiagEvaluator(p);
 const axes=Object.fromEntries(DIAG_AXES.map(key=>{
  const axis=m3v(p.flightTo709,AXIS_MIXES[key]),work=m3v(p.inset,axis);
  const toe=100*Math.min(...work)/Math.max(...work,1e-12);
  const gray=m3v(M709XYZ,axis)[1],interior=axis.map(v=>v*.8+gray*.2);
  let guard=-1,guardEV=0;
  for(const ev of [-2,-1,0,1,2,4]){
   const sample=evaluate(interior.map(v=>v*2**ev));
   if(sample.guardPct>guard){guard=sample.guardPct;guardEV=ev}
  }
  const highlight=flightMetrics(axis,linear709ToOklab(evaluate(axis.map(v=>v*16)).rgb));
  return [key,{toe,guard,guardEV,...highlight}];
 }));
 const toeAxis=DIAG_AXES.reduce((a,b)=>axes[a].toe<=axes[b].toe?a:b);
 const guardAxis=DIAG_AXES.reduce((a,b)=>axes[a].guard>=axes[b].guard?a:b);
 const {toe}=axes[toeAxis],{guard,guardEV}=axes[guardAxis];
 return {axes,toe,toeAxis,guard,guardAxis,guardEV,
  toeStatus:toe<1?'bad':toe<2.5?'warn':'good',guardStatus:guard<15?'good':guard<40?'warn':'bad'};
}
function bt709ToGamut(gamut){
 return gamut==='bt709'?I3:m3mul(inv3(rgb2xyz(GAMUTS[gamut],P709.w)),M709XYZ);
}
function readFlightTargets(){
 return {gamut:$('flightGamut').value,axes:Object.fromEntries(FLIGHT_KEYS.map(k=>[k,{attenPct:+$(k+'Atten').value,hueDriftDeg:+$(k+'FlightHue').value}]))};
}
function solve6(matrix,rhs){
 const rows=matrix.map((row,i)=>[...row,rhs[i]]);
 for(let i=0;i<6;i++){
  let pivot=i;
  for(let j=i+1;j<6;j++)if(Math.abs(rows[j][i])>Math.abs(rows[pivot][i]))pivot=j;
  [rows[i],rows[pivot]]=[rows[pivot],rows[i]];
  const divisor=rows[i][i];
  if(Math.abs(divisor)<1e-15)return null;
  rows[i]=rows[i].map(v=>v/divisor);
  for(let j=0;j<6;j++)if(j!==i){
   const gain=rows[j][i];
   rows[j]=rows[j].map((v,k)=>v-gain*rows[i][k]);
  }
 }
 return rows.map(row=>row[6]);
}
function solveFlightInset(targets,shoulderParams){
 const key=JSON.stringify([targets,shoulderParams]);
 if(referenceFlightCache?.key===key)return referenceFlightCache.inset;
 if(flightCache?.key===key)return flightCache.inset;
 const toGamut=bt709ToGamut(targets.gamut),to709=inv3(toGamut);
 const axes709=Object.fromEntries(FLIGHT_KEYS.map(k=>[k,m3v(to709,AXIS_MIXES[k])]));
 if(FLIGHT_KEYS.every(k=>targets.axes[k].attenPct===0&&targets.axes[k].hueDriftDeg===0)){
  flightCache={key,inset:toGamut};
  return toGamut;
 }
 const matrix=([a,b,c,d,e,f])=>[1-a-b,a,b,c,1-c-d,d,e,f,1-e-f];
 const project=t=>{
  const u=t.map(v=>Math.max(0,v));
  for(let i=0;i<6;i+=2){const sum=u[i]+u[i+1];if(sum>.65){u[i]*=.65/sum;u[i+1]*=.65/sum}}
  return u;
 };
 function evaluate(theta){
  const formation=matrix(theta);
  if(!formation.every(Number.isFinite)||formation.some(v=>v< -1e-9)||det3(formation)<1e-4)return null;
  const inset=m3mul(formation,toGamut),outset=m3mul(to709,inv3(formation)),p={inset,outset};
  const residuals=FLIGHT_KEYS.flatMap(k=>{
   const axis=axes709[k],m=flightMetrics(axis,flightSample(p,axis,4,shoulderParams).lab,shoulderParams.peak),t=targets.axes[k];
   return [m.attenPct-t.attenPct,wrapDeg(m.hueDriftDeg-t.hueDriftDeg)];
  });
  const cost=residuals.reduce((sum,v)=>sum+v*v,0);
  return Number.isFinite(cost)?{inset,residuals,cost}:null;
 }
 let theta=project(flightSeed),current=evaluate(theta),damping=.001;
 for(let iteration=0;iteration<30&&current&&current.cost>1e-14;iteration++){
  const columns=theta.map((v,i)=>{
   const perturbed=[...theta],eps=1e-5,pair=i^1,rowSum=v+theta[pair];
   const stepDir=rowSum+eps<=.65?eps:v>=eps?-eps:-v;
   perturbed[i]+=stepDir;
   const next=evaluate(perturbed);
   return current.residuals.map((r,j)=>next&&stepDir?(next.residuals[j]-r)/stepDir:0);
  });
  const product=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const normal=columns.map((a,i)=>columns.map((b,j)=>product(a,b)+(i===j?damping*Math.max(1,product(a,a)):0)));
  const step=solve6(normal,columns.map(a=>-product(a,current.residuals)));
  let accepted=false;
  if(step)for(const alpha of [1,.5,.25,.1]){
   const candidate=project(theta.map((v,i)=>v+alpha*step[i])),next=evaluate(candidate);
   if(next&&next.cost<current.cost){theta=candidate;current=next;accepted=true;break}
  }
  if(accepted)damping=Math.max(1e-9,damping/3);else damping*=5;
 }
 const inset=current?.inset||m3mul(PRISM_DEFAULT_INSET,toGamut);
 flightCache={key,inset};
 return inset;
}

function validConfig(p){for(const m of [p.inset,p.outset])if(m.some(v=>!Number.isFinite(v)))throw Error('Non-finite transform');if(Math.abs(det3(p.inset))<1e-7||Math.abs(det3(p.outset))<1e-7)throw Error('Near-singular transform')}
function setGamut(id){$('authorGamut').value=id;markAuthorCustom();updateAll()}
function setWhitePreset(id){if(!PRESET_WHITE[id])return;const [k,t]=id==='d65'?[6501.7344,.0031730535]:xyToTempTint(PRESET_WHITE[id]);$('temperature').value=k.toFixed(4);$('tint').value=t.toFixed(10);syncAllNumbers();updateAll()}
const NEUTRAL_PRIMARIES={strength:1,basisScale:1,globalReach:1,globalHue:0,rReach:1,rHue:0,gReach:1,gHue:0,bReach:1,bHue:0};
function writeFlightTargets(flights){
 for(const k of FLIGHT_KEYS){
  $(k+'Atten').value=clamp(flights[k].attenPct,0,95);
  const hue=$(k+'FlightHue');
  hue.value=clamp(flights[k].hueDriftDeg,+hue.min,+hue.max);
 }
}
function syncFlightInset(inset){
 const params=FLIGHT_REF_SHOULDER,flights=computeFormationFlights({inset,outset:inv3(inset)},params);
 writeFlightTargets(flights);
 const targets=readFlightTargets();
 const fitsControls=FLIGHT_KEYS.every(k=>Math.abs(flights[k].attenPct-targets.axes[k].attenPct)<=.25+1e-8&&
  Math.abs(wrapDeg(flights[k].hueDriftDeg-targets.axes[k].hueDriftDeg))<=.125+1e-8);
 // Legacy chromaticity transforms accumulate rounding in the BT.709 conversions.
 const whitePreserving=Math.abs(det3(inset))>=1e-4&&m3v(inset,[1,1,1]).every(v=>Math.abs(v-1)<1e-7);
 // Keep the measured matrix when the displayed targets differ only by slider rounding.
 referenceFlightCache=fitsControls&&whitePreserving?{key:JSON.stringify([targets,params]),inset}:null;
}
function resetAuthor(){
 clearImport();
 $('strength').value=1;
 if($('authorMode').value==='flight'){
  for(const id of FLIGHT_IDS)$(id).value=0;
  referenceFlightCache=null;
 }else{
  for(const [id,val] of Object.entries(NEUTRAL_PRIMARIES))$(id).value=val;
 }
 syncAllNumbers();updateAll();
}
const SLOT_STORAGE_KEY='prism_primary_slots_v1';
const SLOT_FLIGHT_IDS=['flightGamut',...FLIGHT_IDS];
const SLOT_GEOM_IDS=[...AUTHOR_IDS.filter(id=>id!=='strength'),'authorGamut','whitePreset'];
const primaryControlIds=new Set(['authorMode','strength','extrapolate',...SLOT_FLIGHT_IDS,...SLOT_GEOM_IDS]);
let primarySlots=[null,null,null], activePrimarySlot=0;

function capturePrimaryState(){
 const values=ids=>Object.fromEntries(ids.map(id=>[id,$(id).value]));
 return {authorMode:$('authorMode').value,strength:$('strength').value,
  flight:values(SLOT_FLIGHT_IDS),geom:{...values(SLOT_GEOM_IDS),extrapolate:$('extrapolate').checked},
  importedInset:importedInset?.slice()??null};
}
function applyPrimaryState(state){
 $('authorMode').value=state.authorMode;
 $('strength').value=state.strength;
 $('authorGamut').value=state.geom.authorGamut;
 $('extrapolate').checked=state.geom.extrapolate;
 updateReachLimits();
 for(const id of SLOT_GEOM_IDS)$(id).value=state.geom[id];
 for(const id of SLOT_FLIGHT_IDS)$(id).value=state.flight[id]??DEFAULT_FLIGHT[id];
 importedInset=state.importedInset?.slice()??null;
 $('importMatrixText').value=importedInset?.join(', ')??'';
 $('importMatrixStatus').textContent=importedInset?'Matrix override active.':'';
 syncAllNumbers();
 markAuthorCustom();
}
function loadPrimarySlots(){
 try{
  const saved=JSON.parse(localStorage.getItem(SLOT_STORAGE_KEY));
  const validState=state=>state&&['flight','uv'].includes(state.authorMode)&&
   state.flight&&state.geom&&Object.hasOwn(GAMUTS,state.geom.authorGamut)&&
   (state.importedInset===null||(Array.isArray(state.importedInset)&&
    state.importedInset.length===9&&state.importedInset.every(Number.isFinite)));
  if(!Array.isArray(saved?.slots)||saved.slots.length!==3||
   ![0,1,2].includes(saved.activePrimarySlot)||!validState(saved.slots[saved.activePrimarySlot]))return false;
  primarySlots=saved.slots.map(state=>validState(state)?state:null);
  activePrimarySlot=saved.activePrimarySlot;
  applyPrimaryState(primarySlots[activePrimarySlot]);
  return true;
 }catch{return false}
}
function savePrimarySlots(){
 primarySlots[activePrimarySlot]=capturePrimaryState();
 try{localStorage.setItem(SLOT_STORAGE_KEY,JSON.stringify({slots:primarySlots,activePrimarySlot}))}catch{}
}
function renderSlotButtons(){
 for(const [index,state] of primarySlots.entries()){
  const button=$('primarySlot'+index),active=index===activePrimarySlot;
  button.textContent='Slot '+(index+1)+' '+(state||active?'●':'○');
  button.classList.toggle('active',active);
  button.setAttribute('aria-pressed',String(active));
 }
}
function selectPrimarySlot(index){
 if(![0,1,2].includes(index)||index===activePrimarySlot)return;
 savePrimarySlots();
 primarySlots[index]??=capturePrimaryState();
 activePrimarySlot=index;
 applyPrimaryState(primarySlots[index]);
 updateAll();
}
function cloneToNextSlot(){
 const next=(activePrimarySlot+1)%primarySlots.length;
 primarySlots[next]=capturePrimaryState();
 selectPrimarySlot(next);
}
window.selectPrimarySlot=selectPrimarySlot;
window.getActivePrimarySlot=()=>activePrimarySlot;
window.getPrimarySlots=()=>structuredClone(primarySlots);
function resetGrade(){const values={saturation:1,highlightSat:1,dechroma:.5,anchorIn:.18,anchorOut:.18,contrast:1,deepShadowV2:0,highlightContrast:1,shadowContrast:1,highlights:1,shadows:1};for(const [id,val] of Object.entries(values))$(id).value=val;$('contrastMode').value='pow';syncAllNumbers();updateAll()}
const recommendedCurve={saturation:1,highlightSat:1,dechroma:.5,highlights:1,highlightContrast:1,contrast:1.075,shadowContrast:.56,shadows:.72,deepShadowV2:0,anchorIn:.18,anchorOut:.175};
function applyRecommendedCurve(){for(const [id,value] of Object.entries(recommendedCurve))$(id).value=value;$('contrastMode').value='pow';syncAllNumbers();updateAll()}
function resetAllTuning(){
 const authorMode=$('authorMode').value,gamut=$('authorGamut').value,flightGamut=$('flightGamut').value,white=$('whitePreset').value,temperature=$('temperature').value,tint=$('tint').value;
 for(const el of document.querySelectorAll('.tuningControls input[id],.tuningControls select[id]')){
  if(el.tagName==='SELECT'){const option=[...el.options].find(o=>o.defaultSelected)||el.options[0];el.value=option.value}
  else if(el.type==='checkbox')el.checked=el.defaultChecked;
  else el.value=el.defaultValue;
 }
 $('authorMode').value=authorMode;$('authorGamut').value=gamut;$('flightGamut').value=flightGamut;$('whitePreset').value=white;$('temperature').value=temperature;$('tint').value=tint;
 updateReachLimits();resetAuthor();resetGrade();syncAllNumbers();markAuthorCustom();updateAll();
}
function applyAgxLikePreset(){
 resetAllTuning();
 $('toneMapper').value='0';$('shoulderMode').value='1';$('prismGamut').value='bt709';$('contrastMode').value='pow';
 for(const [id,value] of Object.entries({...recommendedCurve,exposure:0,compression:5,whiteClip:100}))$(id).value=value;
 updateReachLimits();syncAllNumbers();
 for(const [slider,number] of [['exposureSlider','exposure'],['compressionSlider','compression'],['whiteClipSlider','whiteClip']])$(slider).value=$(number).value;
 $('authorMode').value='flight';
 $('authorGamut').value='bt709';
 $('whitePreset').value='d65';
 $('temperature').value=6501.7344;
 $('tint').value=.0031730535;
 $('strength').value=1;importedInset=null;
 for(const [id,value] of Object.entries(DEFAULT_FLIGHT))$(id).value=value;
 syncAllNumbers();markAuthorCustom();updateAll();
}
function markAuthorCustom(){
 $('presetBadge').textContent=importedInset?'Imported 3×3':
  $('authorMode').value==='flight'?'Flight · '+$('flightGamut').selectedOptions[0].textContent:$('authorGamut').selectedOptions[0].textContent;
}
function syncAllNumbers(){for(const id of ALL_PAIRS){const n=$(id+'N'),r=$(id);if(n&&r)n.value=r.value}}
function updateReachLimits(){const unbounded=$('extrapolate').checked||$('authorGamut').value==='lms';for(const k of ['globalReach','rReach','gReach','bReach']){$(k).max=unbounded?'2':'1';$(k+'N').max=unbounded?'2':'1';if(+$(k).value>+$(k).max){$(k).value=$(k).max;$(k+'N').value=$(k).value}}$('extrapolate').disabled=$('authorGamut').value==='lms'}
function bindPairs(){for(const id of ALL_PAIRS){const r=$(id),n=$(id+'N');r.addEventListener('input',()=>{n.value=r.value;if(AUTHOR_IDS.includes(id)){$('whitePreset').value=['temperature','tint'].includes(id)?'custom':$('whitePreset').value;markAuthorCustom()}updateAll()});n.addEventListener('input',()=>{if(!Number.isFinite(+n.value))return;r.value=clamp(+n.value,+r.min,+r.max);if(AUTHOR_IDS.includes(id)){$('whitePreset').value=['temperature','tint'].includes(id)?'custom':$('whitePreset').value;markAuthorCustom()}updateAll()})}}

function drawOklabFlights(p,flights){
 const canvas=$('oklabFlightPlot'),ctx=canvas.getContext('2d'),{width,height}=canvas;
 if(!flights)return drawReferenceLoading(canvas);
 const to709=isPrismTone()?p.flightTo709:I3;
 const inputs=Object.fromEntries(Object.entries(AXIS_MIXES).map(([k,axis])=>[k,linear709ToOklab(m3v(to709,axis))]));
 const extent=Math.max(...Object.values(inputs).map(oklabChroma),
  ...Object.values(flights).flatMap(f=>f.samples.map(s=>oklabChroma(s.lab))));
 const radius=Math.min(width,height)*.43,scale=radius/Math.max(extent,.01);
 const center=[width/2,height/2],project=([,a,b])=>[center[0]+a*scale,center[1]-b*scale];
 function path(labs,color,dash=[],closed=false){
  ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=dash.length?1.5:2.5;
  labs.forEach((lab,i)=>i?ctx.lineTo(...project(lab)):ctx.moveTo(...project(lab)));
  if(closed)ctx.closePath();
  ctx.stroke();ctx.setLineDash([]);
 }
 ctx.fillStyle='#0b0d10';ctx.fillRect(0,0,width,height);
 ctx.font='17px system-ui';
 const ringStep=extent>.6?.2:extent>.3?.1:.05;
 for(let chroma=ringStep;chroma<=extent;chroma+=ringStep){
  ctx.strokeStyle='#343b44';ctx.beginPath();ctx.arc(...center,chroma*scale,0,2*Math.PI);ctx.stroke();
  ctx.fillStyle='#aab3bd';ctx.fillText(chroma.toFixed(2),center[0]+7,center[1]-chroma*scale);
 }
 path(['r','y','g','c','b','m'].map(k=>inputs[k]),'#aeb7c2',[6,5],true);
 for(const [k,flight] of Object.entries(flights)){
  const [,a,b]=inputs[k],gain=extent/oklabChroma(inputs[k]),color=AXIS_COLORS[k],tip=[0,a*gain,b*gain];
  path([[0,0,0],tip],color,[3,7]);
  path(flight.samples.map(sample=>sample.lab),color);
  ctx.fillStyle=color;
  const [x,y]=project(tip);ctx.fillText(k.toUpperCase(),x+6,y-6);
  for(const index of [0,8,16,24,32,40]){
   const size=index===24?7:3;
   ctx.beginPath();ctx.arc(...project(flight.samples[index].lab),size,0,2*Math.PI);ctx.fill();
   ctx.strokeStyle='#0b0d10';ctx.stroke();
  }
  const [markerX,markerY]=project(flight.samples[24].lab);
  const drift=signedHue(flight.hueDriftDeg);
  const labelX=clamp(markerX+10,4,width-ctx.measureText(drift).width-4);
  ctx.lineWidth=3;
  ctx.strokeText(drift,labelX,markerY-8);
  ctx.fillText(drift,labelX,markerY-8);
 }
 ctx.fillStyle='#aab3bd';
 ctx.fillText('a',width-23,center[1]);ctx.fillText('b',center[0]+8,23);
}


const GAMUT_HOME={yaw:-.66,pitch:.40,zoom:1};
const gamut3dView={...GAMUT_HOME};
const RIM_KEYS=['r','y','g','c','b','m'];
const GAMUT_STOPS=[-4,-3,-2,-1,-.5,0,.5,1,1.5,2,2.5,3,4,5,6,7,8];
const srgbByte=v=>Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
function rimRGB(h){
 const edge=Math.floor(h),t=h-edge;
 return AXIS_MIXES[RIM_KEYS[edge]].map((v,i)=>v*(1-t)+AXIS_MIXES[RIM_KEYS[(edge+1)%6]][i]*t);
}
function drawOklabGamut3D(p){
 const prism=isPrismTone(),evaluate=prism?makePrismDiagEvaluator(p):null;
 const c=$('oklabGamut3D'),ctx=c.getContext('2d'),W=c.width,H=c.height;
 const purities=$('gamut3dMid').checked?[.5,1]:[1];
 const to709=prism?p.flightTo709:I3;
 function shellInput(purity,ev,i){
  const rim=m3v(to709,rimRGB(i/4)),gray=m3v(M709XYZ,rim)[1];
  return rim.map(v=>(v*purity+gray*(1-purity))*2**ev);
 }
 let output,peak,offset=0;
 if(!prism){
  output=probeTone(purities.flatMap(purity=>GAMUT_STOPS.flatMap(ev=>Array.from({length:24},(_,i)=>shellInput(purity,ev,i)))));
  if(!output)return drawReferenceLoading(c);
  peak=Math.max(activeTonePeak(),1e-6);
 }
 const {yaw,pitch,zoom}=gamut3dView,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const scale=Math.min(W,H)*.77*zoom,segments=[],labels=[];
 const project=([L,a,b])=>{
  const x=a*cy+b*sy,z=-a*sy+b*cy,y=L-.5;
  return [W/2+x*scale,H/2-(y*cp-z*sp)*scale,y*sp+z*cp];
 };
 const segment=(from,to,color,dash=false)=>segments.push({from,to,color,dash,depth:(from[2]+to[2])/2});
 function shell(purity,alpha){
  const rows=GAMUT_STOPS.map(ev=>Array.from({length:24},(_,i)=>{
   let rgb;
   if(prism)rgb=evaluate(shellInput(purity,ev,i)).rgb;
   else {
    rgb=Array.from(output.subarray(offset,offset+3),v=>clamp(v/peak,0,1));
    offset+=3;
   }
   return {point:project(linear709ToOklab(rgb)),rgb};
  }));
  function connect(a,b){
   const color=a.rgb.map((v,i)=>srgbByte((v+b.rgb[i])/2));
   segment(a.point,b.point,'rgba('+color.join(',')+','+alpha+')');
  }
  rows.forEach((row,j)=>row.forEach((point,i)=>{
   if(j)connect(rows[j-1][i],point);
   if([-3,-1,0,2,4,6].includes(GAMUT_STOPS[j]))connect(point,row[(i+1)%24]);
  }));
 }
 for(const [name,endpoint] of [['a',[0,.34,0]],['b',[0,0,.34]],['L',[1,0,0]]]){
  segment(project([0,0,0]),project(endpoint),'#697480');
  labels.push([name,project(endpoint)]);
 }
 if($('gamut3dRef').checked){
  const names=['K','R','G','Y','B','M','C','W'];
  const corners=names.map((name,i)=>project(linear709ToOklab([i&1,(i>>1)&1,(i>>2)&1])));
  corners.forEach((point,i)=>{
   for(const bit of [1,2,4])if(!(i&bit))segment(point,corners[i|bit],'#8895a5',true);
   labels.push([names[i],point]);
  });
 }
 for(const purity of purities)shell(purity,purity===1?1:.45);
 ctx.fillStyle='#0b0d10';ctx.fillRect(0,0,W,H);
 ctx.lineWidth=1.6;
 for(const {from,to,color,dash} of segments.sort((a,b)=>a.depth-b.depth)){
  ctx.strokeStyle=color;ctx.setLineDash(dash?[5,5]:[]);
  ctx.beginPath();ctx.moveTo(from[0],from[1]);ctx.lineTo(to[0],to[1]);ctx.stroke();
 }
 ctx.setLineDash([]);ctx.fillStyle='#cdd6e0';ctx.font='18px system-ui';
 for(const [label,[x,y]] of labels)ctx.fillText(label,x+6,y-5);
}

function bind3DInteraction(canvas,view){
 let pointer=null,x=0,y=0,queued=false;
 const redraw=()=>{
  if(queued)return;
  queued=true;
  requestAnimationFrame(()=>{
   queued=false;
   if(inspectorPrism&&activeInspectorTab==='gamut3d')drawOklabGamut3D(inspectorPrism);
  });
 };
 const rotate=(dx,dy)=>{view.yaw+=dx;view.pitch=clamp(view.pitch+dy,-1.45,1.45);redraw()};
 const reset=()=>{Object.assign(view,GAMUT_HOME);redraw()};
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointer!==null)return;
  pointer=e.pointerId;x=e.clientX;y=e.clientY;canvas.setPointerCapture(pointer);
  canvas.classList.add('dragging');
 });
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==pointer)return;
  rotate((e.clientX-x)*.01,(e.clientY-y)*.01);x=e.clientX;y=e.clientY;
 });
 canvas.addEventListener('lostpointercapture',()=>{pointer=null;canvas.classList.remove('dragging')});
 canvas.addEventListener('wheel',e=>{e.preventDefault();view.zoom=clamp(view.zoom*Math.exp(-e.deltaY*.001),.55,3);redraw()},{passive:false});
 canvas.addEventListener('dblclick',reset);
 canvas.addEventListener('keydown',e=>{
  const delta={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[e.key];
  if(delta)rotate(...delta);else if(e.key==='Home')reset();else return;
  e.preventDefault();
 });
}

function drawSweepXray(p){
 const prism=isPrismTone(),evaluate=prism?makePrismDiagEvaluator(p):null;
 const c=$('sweepXrayPlot'),ctx=c.getContext('2d'),mode=$('sweepMode').value;
 const width=96,height=64,image=new ImageData(width,height);
 let output,peak;
 if(!prism){
  const inputs=[];
  for(let x=0;x<width;x++){
   const rim=rimRGB(6*x/width);
   for(let y=0;y<height;y++)inputs.push(rim.map(v=>v*2**(8-12*y/(height-1))));
  }
  output=probeTone(inputs);
  if(!output)return drawReferenceLoading(c);
  peak=Math.max(activeTonePeak(),1e-6);
 }
 const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 for(let x=0;x<width;x++){
  const edge=rimRGB(6*x/width),rim=prism?m3v(p.flightTo709,edge):edge,hue=oklabHueDeg(linear709ToOklab(rim));
  for(let y=0;y<height;y++){
   let rgb,guardPct=0,clipped;
   if(prism){
    const ev=8-12*y/(height-1);
    ({rgb,guardPct,clipped}=evaluate(rim.map(v=>v*2**ev)));
   }else{
    const offset=3*(x*height+y),raw=output.subarray(offset,offset+3);
    clipped=raw.some(v=>v< -1e-5||v>peak+1e-5);
    rgb=Array.from(raw,v=>clamp(v/peak,0,1));
   }
   let color;
   if(mode==='hue'){
    const lab=linear709ToOklab(rgb),delta=oklabChroma(lab)<1e-7?0:wrapDeg(oklabHueDeg(lab)-hue);
    color=blend([22,27,35],delta<0?[23,187,247]:[255,129,38],clamp(Math.abs(delta)/30,0,1));
   }else if(mode==='guard'){
    color=blend([22,27,35],[255,142,38],clamp(guardPct/50,0,1));
    if(clipped)color=blend(color,[247,49,191],.65);
   }else color=rgb.map(srgbByte);
   image.data.set([...color,255],4*(y*width+x));
  }
 }
 const offscreen=document.createElement('canvas');
 offscreen.width=width;offscreen.height=height;offscreen.getContext('2d').putImageData(image,0,0);
 const left=68,top=31,w=c.width-left-25,h=c.height-top-67;
 ctx.fillStyle='#0b0d10';ctx.fillRect(0,0,c.width,c.height);
 ctx.imageSmoothingEnabled=true;ctx.drawImage(offscreen,left,top,w,h);
 ctx.strokeStyle='#657181';ctx.strokeRect(left,top,w,h);
 ctx.strokeStyle='rgba(255,255,255,0.28)';ctx.lineWidth=1;ctx.setLineDash([5,5]);
 ctx.beginPath();
 for(const ev of [0,4]){
  const y=Math.round(top+(8-ev)*h/12)+.5;
  ctx.moveTo(left,y);ctx.lineTo(left+w,y);
 }
 ctx.stroke();ctx.setLineDash([]);
 ctx.fillStyle='#cdd6e0';ctx.font='17px system-ui';
 for(const ev of [8,6,4,2,0,-2,-4]){
  const y=top+(8-ev)*h/12;
  ctx.fillText(ev>0?'+'+ev:String(ev),27,y+5);
  ctx.fillRect(left-7,y,7,1);
 }
 ctx.fillText('EV',24,19);
 [...RIM_KEYS,'r'].forEach((key,i)=>{
  const x=left+i*w/6;
  ctx.fillRect(x,top+h,1,7);ctx.fillText(key.toUpperCase(),x-5,top+h+25);
 });
 const legend={hue:'Cyan −30°    ·    Neutral 0°    ·    Amber +30°',guard:'Slate 0%    ·    Amber 50%+    ·    Magenta output gamut limit'};
 if(legend[mode])ctx.fillText(!prism&&mode==='guard'?'Magenta · output gamut limit':legend[mode],left,c.height-15);
}
function cinfinityShoulder(x,peak,anchor,compression,whiteClip){const magnitude=Math.abs(x),clip=Math.max(whiteClip,peak+Math.max(peak*1e-6,1e-6));if(magnitude<=anchor)return x;if(magnitude>=clip)return Math.sign(x)*peak;const range=peak-anchor,clipRange=clip-anchor,d=magnitude-anchor,inv=range*(clipRange-d)/((clip-peak)*d),weight=2**(-inv/compression),denom=weight+inv,transition=denom>0?(d/clipRange)*(weight/denom):1;return Math.sign(x)*(magnitude+(peak-clip)*transition)}
function smoothInfinite(t){if(t<=0)return 0;if(t>=1)return 1;return 1/(1+2**((1-2*t)/(t*(1-t))))}
function reinhardShoulder(x,peak,anchor,whiteClip){const magnitude=Math.abs(x),clip=Math.max(whiteClip,peak+Math.max(peak*1e-6,1e-6));if(magnitude<=anchor)return x;if(magnitude>=clip)return Math.sign(x)*peak;const range=peak-anchor,L=clip-anchor,d=magnitude-anchor,t=d/L,softplus=x=>Math.max(x,0)+Math.log1p(Math.exp(-Math.abs(x))),q=Math.LN2*(2*t-1)/(t*(1-t)),logWarp=Math.log(d/range)+softplus(q),logBase=softplus(logWarp),reinhard=range*(1-Math.exp(-logBase)),start=smoothInfinite(d/Math.min(range/16,L*.25));return Math.sign(x)*(anchor+d+(reinhard-d)*start)}
function selectedShoulder(x,peak,anchor,compression,clip,mode=$('shoulderMode').value){return mode==='1'?reinhardShoulder(x,peak,anchor,clip):cinfinityShoulder(x,peak,anchor,compression,clip)}
// Scalar port of the preview shader's tonal grading; x is a working-space channel.
function curveTonalGrade(x,g,mode){
 const anchorIn=Math.max(g.anchorIn,1e-6),anchorOut=Math.max(g.anchorOut,0),E=1e-9;
 const {contrast,flare,highlightContrast:hContrast,shadowContrast:sContrast,highlights,shadows}=g;
 if(contrast===1&&flare===0&&hContrast===1&&sContrast===1&&highlights===1&&shadows===1&&anchorIn===anchorOut)return x;
 const ax=Math.abs(x);if(ax===0)return 0;
 const normalized=Math.max(ax/anchorIn,E);let contrasted=normalized;
 if(mode==='pow'){
  let exponent=Math.max(contrast,0);
  if(flare>0){const shadowDistance=clamp(1-normalized,0,1),flatWeight=2**(-normalized/Math.max(shadowDistance,E));exponent*=1+flatWeight*flare/(normalized+flare)}
  contrasted=normalized**exponent;
 }else if(contrast!==1||flare>0){
  let exponent=contrast;
  if(flare>0){const shadowDistance=clamp(1-normalized,0,1),flatWeight=2**(-normalized/Math.max(shadowDistance,E));exponent*=1+flatWeight*flare/(normalized+flare)}
  const inputStops=Math.log2(normalized),highStops=Math.max(inputStops,0);let outHigh=highStops;
  if(contrast!==1){const disp=(contrast-1)*highStops,mag=Math.abs(disp);outHigh+=disp/(1+mag*2**(-1/Math.max(mag,E)))}
  contrasted=2**(exponent*Math.min(inputStops,0)+outHigh);
 }
 if(hContrast!==1){const d=Math.max(contrasted-1,0),d2=d*d,flatFactor=(1+d2)*2**(-1/Math.max(d2,E));contrasted+=d*((1+flatFactor)**(.5*(hContrast-1))-1)}
 if(sContrast!==1){const d=clamp(1-contrasted,0,1),d2=d*d,flatFactor=d2*d*2**(1-1/Math.max(d2,E));contrasted*=(1+flatFactor)**(sContrast-1)}
 const transition=x=>{x=clamp(x,0,1);if(x<=0)return 0;if(x>=1)return 1;return 1/(1+2**((1-2*x)/(x*(1-x))))};
 if(highlights!==1||shadows!==1){
  const stops=Math.log2(Math.max(contrasted,E));let disp=0;
  if(highlights!==1){const a=highlights-1;disp+=a*(1.5*Math.abs(a)+.5)*transition((stops-1)/7)}
  if(shadows!==1){const a=shadows-1;disp+=a*(1.5*Math.abs(a)+.5)*transition((-1-stops)/7)}
  contrasted*=2**disp;
 }
 return Math.sign(x)*contrasted*anchorOut;
}
function previewPeak(){const n=Number($('hdrPeakStops').value);return $('outputMode').value==='hdr'?2**clamp(Number.isFinite(n)?n:2.3,0,10):1}
function activeTonePeak(){const tone=Number($('toneMapper').value);return tone===3||tone===4?1:previewPeak()}
function activeToneName(){const select=$('toneMapper');return select.options[select.selectedIndex].text}
function drawCurve(){
 const c=$('curve'),ctx=c.getContext('2d'),W=c.width,H=c.height;
 const left=70,right=28,top=48,bottom=65,pw=W-left-right,ph=H-top-bottom;
 ctx.fillStyle='#0b0d10';ctx.fillRect(0,0,W,H);
 const prism=isPrismTone(),g=controlsGrade(),mode=$('contrastMode').value,anchor=Math.max(0,g.anchorOut),peak=prism?Math.max(Math.max(g.anchorOut,1e-6)+1e-6,previewPeak()):activeTonePeak(),comp=Math.max(1,+$('compression').value||1),clip=Math.max(.001,Number($('whiteClip').value)||100),shoulderMode=$('shoulderMode').value,ev=+$('exposure').value||0,exposure=2**ev;
 const center=prism?Math.max(g.anchorIn,1e-6):.18,minStop=-10,maxStop=Math.max(8,Math.ceil(Math.log2((prism?Math.max(peak*4,g.anchorIn*30,clip):peak*4)/(exposure*center))));
 let samples,output,my=Math.max(1,peak*1.1);
 if(!prism){
  samples=Array.from({length:400},(_,i)=>center*2**(minStop+(maxStop-minStop)*i/399));
  const rgb=probeTone(samples.map(x=>Array(3).fill(x*exposure)));
  if(!rgb)return drawReferenceLoading(c);
  output=samples.map((_,i)=>.212639*rgb[3*i]+.7151687*rgb[3*i+1]+.0721923*rgb[3*i+2]);
  my=Math.max(my,...output);
 }
 const map=(x,y)=>[left+(Math.log2(x/center)-minStop)/(maxStop-minStop)*pw,top+ph-y/my*ph];
 ctx.strokeStyle='#31373e';ctx.lineWidth=1;ctx.fillStyle='#9ca6b2';ctx.font='20px system-ui';ctx.textAlign='center';
 for(let stop=minStop;stop<=maxStop;stop+=2){const x=map(center*2**stop,0)[0];ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,top+ph);ctx.stroke();ctx.fillText(stop===0?'0':(stop>0?'+':'')+stop,x,top+ph+21)}
 ctx.textAlign='right';for(let i=0;i<=5;i++){const y=top+ph-i/5*ph;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(left+pw,y);ctx.stroke();ctx.fillText((my*i/5).toPrecision(2),left-10,y+5)}
 ctx.textAlign='center';ctx.fillText('Input exposure (stops relative to input mid-gray)',left+pw/2,H-10);ctx.textAlign='left';ctx.fillText('Linear output',left,25);
 ctx.save();ctx.beginPath();ctx.rect(left,top,pw,ph);ctx.clip();
 const draw=(color,dash,fn,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();let started=false;for(let i=0;i<=1400;i++){const x=center*2**(minStop+(maxStop-minStop)*i/1400),y=fn(x);if(!Number.isFinite(y)){started=false;continue}const q=map(x,y);if(started)ctx.lineTo(...q);else{ctx.moveTo(...q);started=true}}ctx.stroke()};
 draw('#69727e',[6,6],x=>x,1.3);
 if(prism){
 draw('#ffd59a',[8,6],x=>selectedShoulder(x*exposure,peak,anchor,comp,clip,shoulderMode),1.8);
 draw('#eef1f4',[],x=>selectedShoulder(curveTonalGrade(x*exposure,g,mode),peak,anchor,comp,clip,shoulderMode),2.6);
 }else{
  ctx.strokeStyle='#eef1f4';ctx.lineWidth=2.6;ctx.setLineDash([]);ctx.beginPath();
  samples.forEach((x,i)=>i?ctx.lineTo(...map(x,output[i])):ctx.moveTo(...map(x,output[i])));
  ctx.stroke();
 }
 const label=prism?(mode==='pow'?'POW contrast':'Anchored grading'):activeToneName();
 ctx.restore();ctx.setLineDash([]);ctx.fillStyle='#9ca6b2';ctx.textAlign='right';ctx.fillText(`${label} · peak ${peak.toFixed(2)} · exposure ${ev.toFixed(2)} EV`,W-right,25);ctx.textAlign='left';
}
const smootherstep=x=>x*x*x*(x*(x*6-15)+10);
const PRISM_Y_ROLLOFF_STOPS=2.75*Math.log2(10);
function drawPurityPlot(){
 const c=$('purityPlot'),ctx=c.getContext('2d'),W=c.width,H=c.height,pad=52,g=controlsGrade();
 const maxStops=Math.max(12,PRISM_Y_ROLLOFF_STOPS),scaleMax=Math.max(2.2,g.saturation*Math.max(1,1+(g.highlightSat-1)*(2/3)));
 const highlightScale=s=>{
  const r=smootherstep(clamp(s/PRISM_Y_ROLLOFF_STOPS,0,1)),h=r*r*(.5*r+.5);
  return g.saturation*(1+(g.highlightSat-1)*h*(2/3));
 };
 ctx.fillStyle='#0b0d10';ctx.fillRect(0,0,W,H);
 for(let i=0;i<=8;i++){
  const x=pad+(W-2*pad)*i/8;
  ctx.strokeStyle='#2b3037';ctx.beginPath();ctx.moveTo(x,pad);ctx.lineTo(x,H-pad);ctx.stroke();
 }
 ctx.strokeStyle='#ffd59a';ctx.lineWidth=2.2;ctx.beginPath();
 for(let i=0;i<=1000;i++){
  const x=pad+i/1000*(W-2*pad),y=H-pad-highlightScale(i*maxStops/1000)/scaleMax*(H-2*pad);
  i?ctx.lineTo(x,y):ctx.moveTo(x,y);
 }
 ctx.stroke();
 ctx.fillStyle='#9ca6b2';ctx.font='20px system-ui';
 ctx.fillText('Prism XYZ Y highlight saturation relative to anchor',16,22);
}
function fmtM(m){return [0,1,2].map(r=>'  '+m.slice(r*3,r*3+3).map(v=>(v>=0?' ':'')+v.toFixed(9)+'f').join(', ')).join(',\n')}
const signedHue=degrees=>(degrees>=0?'+':'')+degrees.toFixed(1)+'°';
function updateVisualSummary(p,flights,goldilocks){
 if(isPrismTone()&&goldilocks){
 const {toe,guard,toeStatus,guardStatus}=goldilocks;
 const gauges=[
  ['toe',toe.toFixed(2),clamp(toe/15*100,0,100),toeStatus,{bad:'Collapse risk',warn:'Tight',good:'Safe'}],
  ['guard',guard.toFixed(1),clamp(guard,0,100),guardStatus,{good:'Clean',warn:'Moderate',bad:'Heavy'}]
 ];
 for(const [id,value,position,status,labels] of gauges){
  $(id+'GaugeVal').textContent=value+'%';
  $(id+'GaugePin').style.left=position+'%';
  const pill=$(id+'GaugePill');
  pill.className='statusPill '+status;
  pill.textContent=labels[status];
 }
 }
 if(!flights){
  $('axisStrip').innerHTML='<div class="muted">'+referenceLoading+'</div>';
  return;
 }
 const peak=isPrismTone()?flightShoulderParams().peak:Math.max(activeTonePeak(),1e-6);
 const cssColor=rgb=>'rgb('+rgb.map(value=>Math.round(255*clamp(value/peak,0,1)**(1/2.2))).join(', ')+')';
 $('axisStrip').innerHTML=['r','g','b','y','c','m'].map(key=>{
  const {samples,attenPct,hueDriftDeg}=flights[key];
  const offset=clamp(hueDriftDeg/35,-1,1)*50;
  return `<div class="axisCard" style="--axis-color:${AXIS_COLORS[key]}">
   <div class="axisTop"><b>${key.toUpperCase()}</b></div>
   <div class="flightChip" title="0 EV to +4 EV" style="background:linear-gradient(90deg, ${cssColor(samples[8].rgb)}, ${cssColor(samples[24].rgb)})"></div>
   <span>Atten ${attenPct.toFixed(1)}%</span>
   <div class="miniBar" aria-hidden="true"><i style="width:${attenPct}%"></i></div>
   <span>Δh ${signedHue(hueDriftDeg)}</span>
   <div class="driftTrack" aria-hidden="true"><i class="driftFill" style="left:${50+Math.min(0,offset)}%;width:${Math.abs(offset)}%"></i></div>
  </div>`;
 }).join('');
}
const maxRowSum=m=>Math.max(...[0,3,6].map(i=>Math.abs(m[i])+Math.abs(m[i+1])+Math.abs(m[i+2])));

function worstHue(axes){
 return DIAG_AXES.reduce((a,b)=>Math.abs(axes[a].hueDriftDeg)>=Math.abs(axes[b].hueDriftDeg)?a:b);
}
const formatEV=ev=>(ev>0?'+':'')+ev+' EV';
function highlightHueCard(axes){
 const axis=worstHue(axes),hue=Math.abs(axes[axis].hueDriftDeg);
 return ['Highlight Hue Consistency',hue.toFixed(1)+'° ('+axis.toUpperCase()+')',
  hue<5?'Consistent':hue<15?'Visible drift':'Strong drift',hue<5?'good':hue<15?'warn':'bad'];
}
const healthCard=([name,value,label,status])=>
 '<div class="healthCard"><span>'+name+'</span><b>'+value+'</b><span class="statusPill '+status+'">'+label+'</span></div>';
function updateDiagnostics(p,flights,goldilocks){
 if(!isPrismTone()){
  $('healthVerdicts').innerHTML=flights?healthCard(highlightHueCard(flights)):'<div class="muted">'+referenceLoading+'</div>';
  $('axisDiagTable').innerHTML=flights?DIAG_AXES.map(key=>{
   const {attenPct,hueDriftDeg}=flights[key];
   return `<tr><th scope="row">${key.toUpperCase()}</th><td class="prismOnly" hidden>–</td><td class="prismOnly" hidden>–</td><td>${attenPct.toFixed(1)}%</td><td>${signedHue(hueDriftDeg)}</td></tr>`;
  }).join(''):'';
  return;
 }
 const {axes,toe,toeAxis,toeStatus,guard,guardAxis,guardEV,guardStatus}=goldilocks;
 const condition=maxRowSum(p.inset)*maxRowSum(p.outset);
 const cards=[
  ['Toe Gradient Safety',toe.toFixed(2)+'% ('+toeAxis.toUpperCase()+')',{good:'Safe',warn:'Tight',bad:'Collapse risk'}[toeStatus],toeStatus],
  ['Guard Activity (80% purity)',guard.toFixed(1)+'% ('+guardAxis.toUpperCase()+' @ '+formatEV(guardEV)+')',{good:'Light',warn:'Moderate',bad:'Heavy'}[guardStatus],guardStatus],
  highlightHueCard(axes),
  ['Outset Amplification',condition.toFixed(2)+'× · min outset '+Math.min(...p.outset).toFixed(3),condition<3?'Low':condition<10?'Moderate':'High',condition<3?'good':condition<10?'warn':'bad']
 ];
 $('healthVerdicts').innerHTML=cards.map(healthCard).join('');
 $('crosstalkGrid').innerHTML=['R','G','B'].map((key,row)=>
  '<tr><th scope="row">'+key+'<sub>work</sub></th>'+p.inset.slice(row*3,row*3+3).map(value=>
   '<td class="'+(value<0?'negative':'')+'" style="--fill:'+clamp(Math.abs(value)*100,0,100)+'%">'+(value*100).toFixed(1)+'%</td>').join('')+'</tr>').join('');
 $('axisDiagTable').innerHTML=DIAG_AXES.map(key=>{
  const {toe,guard,guardEV,attenPct,hueDriftDeg}=axes[key];
  return '<tr><th scope="row">'+key.toUpperCase()+'</th><td>'+toe.toFixed(2)+'%</td><td>'+guard.toFixed(1)+'% @ '+formatEV(guardEV)+'</td><td>'+attenPct.toFixed(1)+'%</td><td>'+signedHue(hueDriftDeg)+'</td></tr>';
 }).join('');
}

const PRISM_TOOL_URL = 'https://oopydoopy.github.io/Prism-Primary-Tool/';
const WEB_BUILDER_VERSION = '1.1.0';
const PRISM_HLSL_VERSION = '1.1.0';
if($('versionFooter'))$('versionFooter').textContent='Prism Web Builder v'+WEB_BUILDER_VERSION+' · Prism HLSL v'+PRISM_HLSL_VERSION;
function formatAuthoringSummary(p){
 if(importedInset)return 'Mode: Imported 3x3 inset matrix (strength='+$('strength').value+')';
 if($('authorMode').value==='flight')return 'Mode: Flight-First Oklab (gamut='+p.gamut+', strength='+$('strength').value+', R='+$('rAtten').value+'%/'+$('rFlightHue').value+' deg, G='+$('gAtten').value+'%/'+$('gFlightHue').value+' deg, B='+$('bAtten').value+'%/'+$('bFlightHue').value+' deg)';
 return 'Mode: CIE 1976 u\'v\' Manual (gamut='+p.gamut+', strength='+$('strength').value+', white='+p.white.map(x=>x.toFixed(6)).join(',')+', R='+(+$('rReach').value).toFixed(4)+'/'+(+$('rHue').value).toFixed(2)+' deg, G='+(+$('gReach').value).toFixed(4)+'/'+(+$('gHue').value).toFixed(2)+' deg, B='+(+$('bReach').value).toFixed(4)+'/'+(+$('bHue').value).toFixed(2)+' deg)';
}
function updateHlsl(p,flights,goldilocks){
 const g=controlsGrade();
 const modes={flight:'Flight-First Oklab',uv:'CIE 1976 u′v′'};
 const drift=Object.entries(flights).map(([k,f])=>k.toUpperCase()+' '+f.hueDriftDeg.toFixed(2)+'°').join(', ');
 const header=`// Generated by Prism Primary Tool: ${PRISM_TOOL_URL}
// ${formatAuthoringSummary(p)}
// Prism ${importedInset?'Imported matrix':modes[$('authorMode').value]} authoring
// Boundary toe margin ${goldilocks.toe.toFixed(2)}%. Peak guard ${goldilocks.guard.toFixed(2)}%. Matrix condition ${(maxRowSum(p.inset)*maxRowSum(p.outset)).toFixed(3)}. Oklab +4 EV hue drift ${drift}`;
 $('matrixText').textContent=`${header}\n${formatBlowoutMacros(p).join('\n')}\n\n// Reference: ${p.gamut}, white xy: ${p.white.map(x=>x.toFixed(8)).join(', ')}\n// Pre-tone formation (BT.709 → formation)\nstatic const float3x3 PRISM_INSET = {\n${fmtM(p.inset)}\n};\n\n// Inset working RGB → XYZ (inverse inset, then BT.709 → XYZ)\nstatic const float3x3 PRISM_INSET_TO_XYZ = {\n${fmtM(m3mul(M709XYZ,p.formationTo709))}\n};\n\n// Post-tone formation (formation → BT.709)\nstatic const float3x3 PRISM_OUTSET = {\n${fmtM(p.outset)}\n};\n\n// XYZ Y weights (formation basis): ${p.yWeights.map(v=>v.toFixed(9)).join(', ')}\n// Neutral axis: ${p.neutral.map(v=>v.toFixed(9)).join(', ')}\n// 1 / neutral XYZ Y: ${p.neutralInv.toFixed(9)}\n// Prism grading: ${Object.entries({saturation:g.saturation,highlight_saturation:g.highlightSat,attenuation:g.dechroma,anchor_in:g.anchorIn,anchor_out:g.anchorOut,contrast:g.contrast,deep_shadow:g.flare,highlight_definition:g.highlightContrast,shadow_softness:g.shadowContrast,highlight_intensity:g.highlights,shadow_brightness:g.shadows}).map(([k,v])=>k+'='+v).join(', ')}\n// contrast function=${$('contrastMode').value}\n// Peak=${previewPeak().toFixed(6)} (relative to diffuse white), compression=${$('compression').value}, white clip=${$('whiteClip').value}`}
function formatHlslMacro(name,m){
 const continuation=' '+String.fromCharCode(92)+'\n';
 return '#define '+name+' float3x3('+continuation+
  fmtM(m).split('\n').join(continuation)+')';
}
function formatBlowoutMacros(p){
 return [
  formatHlslMacro('PRISM_DEFAULT_INSET_LOW',p.insetLow),
  formatHlslMacro('PRISM_DEFAULT_INSET_MID',p.insetMid),
  formatHlslMacro('PRISM_DEFAULT_INSET_HIGH',p.insetHigh),
 ];
}
function buildDynamicHlsl(templateText,p,flights,goldilocks){
 const marker=/^\/\/ PRISM_MATRICES_BEGIN\r?\n[\s\S]*?^\/\/ PRISM_MATRICES_END(?=\r?$)/m;
 if(!marker.test(templateText))throw Error('Prism matrix delimiters are missing.');
 const drift=FLIGHT_KEYS.map(k=>k.toUpperCase()+' '+flights[k].hueDriftDeg.toFixed(2)+' deg').join(', ');
 const block=[
  '// PRISM_MATRICES_BEGIN',
  '// Generated by Prism Primary Tool v'+WEB_BUILDER_VERSION+': '+PRISM_TOOL_URL,
  '// '+formatAuthoringSummary(p),
  '// Boundary toe margin '+goldilocks.toe.toFixed(2)+'%. Oklab +4 EV hue drift: '+drift+'.',
  ...formatBlowoutMacros(p),
  '// PRISM_MATRICES_END'
 ].join('\n');
 return templateText.replace(marker,match=>match.includes('\r\n')?block.replace(/\n/g,'\r\n'):block);
}
async function downloadDynamicHlsl(url,filename,button){
 const label=button.textContent;
 button.disabled=true;
 try{
  const p=buildPrism();
  validConfig(p);
  const flights=computeFormationFlights(p),goldilocks=computeGoldilocksMetrics(p);
  const response=await fetch(url,{cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const source=buildDynamicHlsl(await response.text(),p,flights,goldilocks);
  const objectUrl=URL.createObjectURL(new Blob([source],{type:'text/plain'}));
  const link=document.createElement('a');
  link.href=objectUrl;
  link.download=filename;
  document.body.append(link);
  try{link.click()}finally{
   link.remove();
   setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  }
  button.textContent='Downloaded';
 }catch(error){
  console.warn(error);
  button.textContent='Fetch failed';
 }finally{
  setTimeout(()=>{button.textContent=label;button.disabled=false},900);
 }
}
$('downloadRenoHlsl').onclick=()=>downloadDynamicHlsl('reference/prism.hlsl','prism.hlsl',$('downloadRenoHlsl'));
$('downloadStandaloneHlsl').onclick=()=>downloadDynamicHlsl('reference/prism_standalone.hlsl','prism_standalone.hlsl',$('downloadStandaloneHlsl'));
$('downloadSlang').onclick=()=>downloadDynamicHlsl('reference/prism.slang','prism.slang',$('downloadSlang'));
function updateToneVisibility(){const tone=Number($('toneMapper').value);for(const el of document.querySelectorAll('.prismOnly'))el.hidden=tone!==0;$('prismCompressionControl').hidden=tone!==0||$('shoulderMode').value==='1';$('hableControls').hidden=tone!==1;$('acesRgcControl').hidden=tone!==3;$('psychoControls').hidden=tone!==5;const hdr=$('outputMode').value==='hdr';$('hdrPeakControl').hidden=!hdr||tone===3||tone===4;
 $('toneCurveHeading').textContent=tone===0?'Tonal grading + shoulder':'Tone mapping curve';
 $('toneCurveLegend').textContent=tone===0?'Exposure + grading + shoulder':'Exposure + tone mapping';
 $('curve').setAttribute('aria-label',tone===0?'Per-channel tonal grading and shoulder curve':'Tone mapping luminance curve');
 $('sweepMode').options[2].textContent=tone===0?'Guard & Clip Map':'Clip Map';
}
let activeInspectorTab='oklab';
const inspectorTabs=[...document.querySelectorAll('#prismInspector .tabBtn')];
const inspectorPanels=[...document.querySelectorAll('#prismInspector .tabPanel')];

let inspectorPrism,inspectorFlights,inspectorGoldilocks;
function drawActiveInspectorTab(p,flights,goldilocks){
 switch(activeInspectorTab){
  case 'oklab': drawOklabFlights(p,flights); break;
  case 'gamut3d': drawOklabGamut3D(p); break;
  case 'sweep': drawSweepXray(p); break;
  case 'tone': drawCurve(); if(isPrismTone())drawPurityPlot(); break;
  case 'diagnostics': updateDiagnostics(p,flights,goldilocks); break;
 }
}
function setInspectorTab(tabId){
 if(!inspectorTabs.some(button=>button.dataset.tab===tabId))tabId='oklab';
 activeInspectorTab=tabId;
 for(const button of inspectorTabs){
  const active=button.dataset.tab===tabId;
  button.classList.toggle('active',active);
  button.setAttribute('aria-selected',String(active));
  button.tabIndex=active?0:-1;
 }
 for(const panel of inspectorPanels)panel.hidden=panel.dataset.tabPanel!==tabId;
 if(inspectorPrism)drawActiveInspectorTab(inspectorPrism,inspectorFlights,inspectorGoldilocks);
}
window.setInspectorTab=setInspectorTab;
window.getInspectorTab=()=>activeInspectorTab;
for(const [i,button] of inspectorTabs.entries()){
 button.addEventListener('click',()=>setInspectorTab(button.dataset.tab));
 button.addEventListener('keydown',event=>{
  const last=inspectorTabs.length-1;
  const next={ArrowLeft:i===0?last:i-1,ArrowRight:i===last?0:i+1,Home:0,End:last}[event.key];
  if(!Number.isInteger(next))return;
  event.preventDefault();
  inspectorTabs[next].focus();
  inspectorTabs[next].click();
 });
}

bind3DInteraction($('oklabGamut3D'),gamut3dView);
for(const [id,tab] of [['sweepMode','sweep'],['gamut3dRef','gamut3d'],['gamut3dMid','gamut3d']]){
 $(id).addEventListener('change',()=>{
  if(activeInspectorTab===tab&&inspectorPrism)drawActiveInspectorTab(inspectorPrism,inspectorFlights,inspectorGoldilocks);
 });
}
function updateAll(){
 try{
  updateToneVisibility();updateReachLimits();savePrimarySlots();renderSlotButtons();updateHuePillStates();
  const flightMode=$('authorMode').value==='flight';
  $('flightControls').hidden=!flightMode;$('geomControls').hidden=flightMode;
  const p=buildPrism();validConfig(p);
  const prism=isPrismTone();
  const flights=prism?computeFormationFlights(p):computeExternalFlights();
  const goldilocks=prism?computeGoldilocksMetrics(p):null;
  inspectorPrism=p;inspectorFlights=flights;inspectorGoldilocks=goldilocks;
  updateVisualSummary(p,flights,goldilocks);drawActiveInspectorTab(p,flights,goldilocks);
  if(prism)updateHlsl(p,flights,goldilocks);
  $('solverStatus').textContent='';$('solverStatus').className='good';
  if(window.updatePrismPreview)window.updatePrismPreview();
 }catch(e){
  $('solverStatus').textContent='Invalid authoring configuration: '+(e.message||e);
  $('solverStatus').className='bad';$('matrixText').textContent='Invalid primary configuration';console.warn(e);
 }
}
window.refreshInspector=()=>{if(!isPrismTone())updateAll()};
bindPairs();syncAllNumbers();
// Reset each slider through its normal input handler so paired fields and plots stay in sync.
const neutralSliderValues={strength:1,basisScale:1,globalReach:1,globalHue:0,rReach:1,rHue:0,gReach:1,gHue:0,bReach:1,bHue:0,saturation:1,highlightSat:1,dechroma:.5,highlights:1,highlightContrast:1,contrast:1,shadowContrast:1,shadows:1,deepShadowV2:0,anchorIn:.18,anchorOut:.18};
for(const slider of document.querySelectorAll('input[type="range"]')) {
 const button=document.createElement('button'); button.type='button'; button.className='resetSlider'; button.textContent='↺';
 const label=slider.labels?.[0]?.textContent?.trim() || slider.closest('label')?.textContent?.trim() || slider.id;
 button.title='Reset '+label; button.setAttribute('aria-label','Reset '+label);
 slider.insertAdjacentElement('afterend',button);
 button.addEventListener('click',()=>{slider.value=neutralSliderValues[slider.id] ?? slider.defaultValue;slider.dispatchEvent(new Event('input',{bubbles:true}));});
}
for(const [rangeId,numberId] of [['hableWhiteSlider','hableWhite'],['peakSlider','peak'],['hdrPeakStopsSlider','hdrPeakStops'],['exposureSlider','exposure'],['compressionSlider','compression'],['whiteClipSlider','whiteClip']]) {
 const r=$(rangeId),n=$(numberId);
 r.addEventListener('input',()=>{n.value=r.value; n.dispatchEvent(new Event('input',{bubbles:true}));});
 n.addEventListener('input',()=>{if(n.value!=='' && Number.isFinite(+n.value))r.value=clamp(+n.value,+r.min,+r.max);});
}
$('authorGamut').addEventListener('change',()=>{updateReachLimits();markAuthorCustom();updateAll()});
$('whitePreset').addEventListener('change',()=>setWhitePreset($('whitePreset').value));
for(const id of ['toneMapper','acesRgc','shoulderMode','psyTarget','psyFit','psyConditioning','extrapolate','contrastMode'])$(id).addEventListener('change',()=>{updateReachLimits();updateAll()});
for(const b of document.querySelectorAll('[data-gamut]'))b.addEventListener('click',()=>setGamut(b.dataset.gamut));
for(const b of document.querySelectorAll('.resetPrimary'))b.addEventListener('click',()=>{const k=b.dataset.p;$(k+'Reach').value=1;$(k+'Hue').value=0;syncAllNumbers();updateAll()});
$('resetAuthor').onclick=resetAuthor;$('resetGrade').onclick=resetGrade;
for(const button of document.querySelectorAll('.slotBtn')){
 button.addEventListener('click',()=>selectPrimarySlot(+button.dataset.slot));
}
$('clonePrimarySlot').onclick=cloneToNextSlot;
$('presetAgxLike').onclick=applyAgxLikePreset;$('resetAll').onclick=resetAllTuning;
$('curveRecommended').onclick=applyRecommendedCurve;
for(const id of ['exposure','peak','compression','hdrPeakStops','hableWhite','whiteClip'])$(id).addEventListener('input',updateAll);
$('copyHlsl').onclick=async()=>{await navigator.clipboard.writeText($('matrixText').textContent);$('copyHlsl').textContent='Copied';setTimeout(()=>$('copyHlsl').textContent='Copy HLSL',900)};

function gamutSmoothUnitLimitJS(demand,sharpness=16){
 const z=-Math.log2(1+2**(-sharpness))/sharpness,slope=1/(1+2**(-sharpness));
 const near=demand*slope*(1-.5*sharpness*Math.LN2*(1-slope)*demand)/(1-z);
 if(demand<=1e-4)return near;
 const x=sharpness*(1-demand),soft=x>50?x:Math.log2(1+2**x),mapped=(1-soft/sharpness-z)/(1-z);
 if(demand>=1e-3)return mapped;
 const t=(demand-1e-4)/9e-4,w=1/(1+2**((1-2*t)/(t*(1-t))));return near+(mapped-near)*w;
}
function makePrismDiagEvaluator(p){
 const g=controlsGrade(),peak=Math.max(previewPeak(),Math.max(g.anchorOut,1e-6)+1e-6);
 const comp=Math.max(1,+$('compression').value||1),clip=Math.max(.001,Number($('whiteClip').value)||100);
 const mode=$('contrastMode').value,gamut=$('prismGamut').value,shoulderMode=$('shoulderMode').value;
 const tonalLumBlend=$('tonalLumBlend').checked;
 const anchor=Math.max(0,g.anchorOut),shoulder=v=>selectedShoulder(v,peak,anchor,comp,clip,shoulderMode);
 const target=gamut==='off'?I3:bt709ToGamut(gamut),inverse=inv3(target);
 const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),y=a=>a.reduce((v,x,i)=>v+x*p.yWeights[i],0),neutral=v=>mul(p.neutral,v*p.neutralInv),project=a=>m3v(target,m3v(p.outset,a));
 const anchorLum=Math.max(y([g.anchorIn,g.anchorIn,g.anchorIn]),1e-9);

 const outside=v=>v< -1e-7||v>peak+1e-7;
 return function evalFn(rgb){
  let c=m3v(p.inset,rgb),guardPct=0,clipped=false;
  const lum=y(c),ratio=Math.max(Math.max(lum,0)/anchorLum,2**(-.75));
  const rolloff=smootherstep(clamp((Math.log2(ratio)+.75)/(PRISM_Y_ROLLOFF_STOPS+.75),0,1));
  const shoulderedRgb=c.map(v=>shoulder(curveTonalGrade(v,g,mode)));
  if(tonalLumBlend&&lum>1e-9){
   const base=mul(c,curveTonalGrade(lum,g,mode)/lum),safe=base.map(shoulder),origin=project(safe),delta=project(sub(shoulderedRgb,safe));
   const floorEps=Math.max(origin[0],origin[1],origin[2],1e-6)*1e-5;let demand=0;
   for(let i=0;i<3;i++)if(delta[i]<0)demand=Math.max(demand,-delta[i]/(Math.max(origin[i],0)+floorEps));
   const scale=demand>0?gamutSmoothUnitLimitJS(demand,16)/demand:1;
   guardPct=100*(1-scale);
   c=add(safe,mul(sub(shoulderedRgb,safe),scale));
  }else c=shoulderedRgb;
  let amount=g.saturation*(1+(g.highlightSat-1)*rolloff*rolloff*(.5*rolloff+.5)*2/3);
  if(Math.abs(amount-1)>=1e-5){
   const n=neutral(y(c)),direction=sub(c,n);
   if(amount>1&&n.every(v=>v>=0)){let boundary=1e30;for(let i=0;i<3;i++)if(direction[i]<0)boundary=Math.min(boundary,n[i]/-direction[i]);if(boundary<1e29){const h=Math.max(boundary-1,0),inc=amount-1;amount=1+(h>0?h*inc/Math.hypot(inc,h):0)}}
   if(amount>1&&gamut!=='off'){const origin=project(n),delta=project(direction);if(origin.every(v=>v>=0)){let boundary=1e30;for(let i=0;i<3;i++){if(delta[i]<0)boundary=Math.min(boundary,origin[i]/-delta[i]);else if(delta[i]>0)boundary=Math.min(boundary,Math.max(peak-origin[i],0)/delta[i])}clipped=amount>Math.max(1,boundary)+1e-7;amount=Math.min(amount,Math.max(1,boundary))}}
   c=add(n,mul(direction,amount));
  }
  let out=m3v(p.outset,c);
  if(gamut!=='off'){
   const projected=m3v(target,out);
   clipped=clipped||projected.some(outside);
   out=m3v(inverse,projected.map(v=>clamp(v,0,peak)));
  }
  clipped=clipped||out.some(outside);
  return {rgb:out.map(v=>clamp(v/peak,0,1)),guardPct,clipped};
 };
}
function evalPrismDiag(rgb,p){return makePrismDiagEvaluator(p)(rgb)}
for(const id of ['prismGamut','tonalLumBlend'])
 $(id).addEventListener(id==='prismGamut'||id==='tonalLumBlend'?'change':'input',()=>queueMicrotask(updateAll));
$('flightGamut').addEventListener('change',()=>{markAuthorCustom();updateAll()});
$('authorMode').addEventListener('change',()=>{markAuthorCustom();updateAll()});
function clearImport(){
 importedInset=null;$('importMatrixText').value='';$('importMatrixStatus').textContent='';markAuthorCustom();
}
$('applyImportMatrix').onclick=()=>{
 const tokens=$('importMatrixText').value.trim().replace(/[\[\]{}()]/g,' ').split(/[\s,;]+/).filter(Boolean);
 const matrix=tokens.map(token=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?f?$/i.test(token)?Number(token.replace(/f$/i,'')):NaN);
 try{
  if(matrix.length!==9||!matrix.every(Number.isFinite))throw Error('Enter nine finite matrix entries.');
  validConfig({inset:matrix,outset:inv3(matrix)});
  importedInset=matrix;$('importMatrixStatus').textContent='Matrix override active.';markAuthorCustom();
  updateAll();
 }catch(e){$('importMatrixStatus').textContent=e.message;}
};
$('clearImportMatrix').onclick=()=>{clearImport();updateAll()};
function quickFlight(hues){
 clearImport();
 for(const [i,k] of FLIGHT_KEYS.entries())$(k+'FlightHue').value=hues[i];
 syncAllNumbers();updateAll();
}
const flightProfiles={flightAbneyNeutral:[0,0,0],flightFilmic:[6,-2,0],flightWarmFire:[14,-5,0],flightBluePurple:[6,-2,10],flightNeon:[12,6,-10],flightCoolCinema:[3,4,-6]};
for(const [id,hues] of Object.entries(flightProfiles))$(id).onclick=()=>quickFlight(hues);
const attenProfiles={attenLow:{r:35,g:45,b:38},attenMedium:{r:57,g:72,b:60},attenHigh:{r:75,g:85,b:78}};

const huePills=[...document.querySelectorAll('[data-hue-axis]')];
function updateHuePillStates(){
 for(const [id,hues] of Object.entries(flightProfiles)){const active=FLIGHT_KEYS.every((k,i)=>+$(k+'FlightHue').value===hues[i]);$(id).classList.toggle('active',active);$(id).setAttribute('aria-pressed',String(active));}
 for(const [id,targets] of Object.entries(attenProfiles)){const active=FLIGHT_KEYS.every(k=>+$(k+'Atten').value===targets[k]);$(id).classList.toggle('active',active);$(id).setAttribute('aria-pressed',String(active));}
 for(const pill of huePills){
  const active=+$(pill.dataset.hueAxis+'FlightHue').value===+pill.dataset.hueVal;
  pill.classList.toggle('active',active);
  pill.setAttribute('aria-pressed',String(active));
 }
}
for(const pill of huePills)pill.addEventListener('click',()=>{
 clearImport();
 $(pill.dataset.hueAxis+'FlightHue').value=pill.dataset.hueVal;
 syncAllNumbers();updateAll();
});
for(const [id,targets] of Object.entries(attenProfiles))$(id).onclick=()=>{
 clearImport();
 for(const k of FLIGHT_KEYS)$(k+'Atten').value=targets[k];
 syncAllNumbers();updateAll();
};

const loadedPrimarySlots=loadPrimarySlots();
if(loadedPrimarySlots)updateAll();
else{
 syncAllNumbers();
 markAuthorCustom();
 setWhitePreset('d65');
}
