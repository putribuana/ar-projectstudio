// node gabung.mjs <id> [pratinjau] : masker kunci -> semua bingkai (kompensasi gerak) -> klip bertumpuk warna+masker 960x1080
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';import {ff} from './inti.mjs';import {jumlah} from './tugas.mjs';
const id=process.argv[2],prev=process.argv[3],W=960,H=540,n=jumlah(id);
const rgb=ff(['-i',`kerja/${id}.mp4`,'-pix_fmt','rgb24','-f','rawvideo','-']);const nyata=rgb.length/(W*H*3);if(nyata!==n)console.log('PERINGATAN bingkai',nyata,n);const N=Math.min(n,nyata);
const kf=readdirSync('kunci').filter(f=>f.startsWith(id+'-')&&f.endsWith('.gray')).map(f=>+f.match(/(\d+)\.gray/)[1]).sort((a,b)=>a-b);
const M=new Map(kf.map(f=>[f,new Uint8Array(ff(['-f','rawvideo','-pix_fmt','gray','-s','1024x1024','-i',`kunci/${id}-${String(f).padStart(3,'0')}.gray`,'-vf',`scale=${W}:${H}:flags=area`,'-pix_fmt','gray','-f','rawvideo','-']))]));
// luma dicerahkan (gamma 0,4), piramida 480/240/120
const lut=Float32Array.from({length:256},(_,v)=>255*(v/255)**.4);
const pir=(t)=>{let w=W/2,h=H/2,a=new Float32Array(w*h);const o=t*W*H*3;for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(const [dx,dy] of [[0,0],[1,0],[0,1],[1,1]]){const i=o+((y*2+dy)*W+x*2+dx)*3;s+=lut[rgb[i]]*.3+lut[rgb[i+1]]*.55+lut[rgb[i+2]]*.15;}a[y*w+x]=s/4;}
 const P=[{w,h,a}];for(let l=0;l<2;l++){const q=P[l],w2=q.w>>1,h2=q.h>>1,b=new Float32Array(w2*h2);for(let y=0;y<h2;y++)for(let x=0;x<w2;x++){const i=y*2*q.w+x*2;b[y*w2+x]=(q.a[i]+q.a[i+1]+q.a[i+q.w]+q.a[i+q.w+1])/4;}P.push({w:w2,h:h2,a:b});}return P;};
const cp=new Map(),P=(t)=>{if(!cp.has(t)){cp.set(t,pir(t));if(cp.size>40)cp.delete(cp.keys().next().value);}return cp.get(t);};
const BX=60,BY=34; // kisi blok: 16px pada resolusi penuh
const MV=+(process.env.MV??40); // batas gerak (piksel penuh); 0 = tanpa pelacakan, untuk karakter yang nyaris diam
function alir(A,B){let fx=new Float32Array(BX*BY),fy=new Float32Array(BX*BY);if(!MV)return{fx,fy};
 for(let l=2;l>=0;l--){const a=A[l],b=B[l],s=16/(2<<l),r=l===2?5:2,R=Math.max(3,s*.75|0),nx=new Float32Array(BX*BY),ny=new Float32Array(BX*BY);
  for(let j=0;j<BY;j++)for(let i=0;i<BX;i++){const cx=(i+.5)*s|0,cy=(j+.5)*s|0,k=j*BX+i,px=Math.round(fx[k]),py=Math.round(fy[k]);let best=1e12,bx=px,by=py;
   for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const ux=px+dx,uy=py+dy;let e=(Math.abs(ux)+Math.abs(uy))*1.5+(Math.abs(dx)+Math.abs(dy))*1.5;for(let y=-R;y<=R&&e<best;y++)for(let x=-R;x<=R;x++){const ax=Math.min(a.w-1,Math.max(0,cx+x)),ay=Math.min(a.h-1,Math.max(0,cy+y)),qx=Math.min(a.w-1,Math.max(0,ax+ux)),qy=Math.min(a.h-1,Math.max(0,ay+uy));e+=Math.abs(a.a[ay*a.w+ax]-b.a[qy*b.w+qx]);}if(e<best){best=e;bx=ux;by=uy;}}
   nx[k]=bx;ny[k]=by;}
  // median 3x3 meredam vektor liar
  const med=(f)=>{const g=new Float32Array(f.length);for(let j=0;j<BY;j++)for(let i=0;i<BX;i++){const v=[];for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)v.push(f[Math.min(BY-1,Math.max(0,j+y))*BX+Math.min(BX-1,Math.max(0,i+x))]);v.sort((p,q)=>p-q);g[j*BX+i]=v[4];}return g;};
  fx=med(nx);fy=med(ny);const z=2;for(let k=0;k<fx.length;k++){fx[k]*=z;fy[k]*=z;}}
 for(let k=0;k<fx.length;k++){const g=Math.hypot(fx[k],fy[k]);if(g>MV){fx[k]*=MV/g;fy[k]*=MV/g;}}
 return{fx,fy};}
function lengkung(m,{fx,fy},out,w){for(let y=0;y<H;y++){const gy=Math.min(BY-1.001,Math.max(0,(y+.5)/16-.5)),j=gy|0,v=gy-j;for(let x=0;x<W;x++){const gx=Math.min(BX-1.001,Math.max(0,(x+.5)/16-.5)),i=gx|0,u=gx-i,k=j*BX+i;const mix=(f)=>(f[k]*(1-u)+f[k+1]*u)*(1-v)+(f[k+BX]*(1-u)+f[k+BX+1]*u)*v;
 const sx=Math.min(W-1.001,Math.max(0,x+mix(fx))),sy=Math.min(H-1.001,Math.max(0,y+mix(fy))),a=sx|0,b=sy|0,p=sx-a,q=sy-b,o=b*W+a;out[y*W+x]+=w*((m[o]*(1-p)+m[o+1]*p)*(1-q)+(m[o+W]*(1-p)+m[o+W+1]*p)*q);}}}
// Koreksi masker kunci yang meleset: median bertimbang waktu dari tetangga yang dilengkungkan ke bingkai ini (R tetangga tiap sisi).
const R=+(process.env.R||1);{const asli=new Map(M),wr=(t,f)=>{const o=new Float32Array(W*H);lengkung(asli.get(f),alir(P(t),P(f)),o,1);return o;};
 for(let q=0;q<kf.length;q++){const L=[asli.get(kf[q])];for(let d=1;d<=R;d++){let a=q-d,b=q+d;if(a<0)a=q+d+R;if(b>=kf.length)b=q-d-R;for(const z of [a,b])if(z>=0&&z<kf.length)L.push(wr(kf[q],kf[z]));}
  if(L.length%2===0)L.push(L[0]);const o=new Float32Array(W*H),v=new Array(L.length);for(let i=0;i<W*H;i++){for(let c=0;c<L.length;c++)v[c]=L[c][i];v.sort((x,y)=>x-y);o[i]=v[L.length>>1];}M.set(kf[q],o);}}
// Mengikis tepi masker yang jatuh di latar hitam murni: merambat dari luar siluet lewat piksel < BG, paling dalam KD piksel.
const BG=+(process.env.BG??3),KD=+(process.env.KD??0);function kikis(m,t){const N2=W*H,g=new Uint8Array(N2),o=t*N2*3;for(let i=0;i<N2;i++)g[i]=Math.max(rgb[o+i*3],rgb[o+i*3+1],rgb[o+i*3+2]);
 const h=(i)=>{const x=i%W,y=i/W|0;if(x<1||y<1||x>=W-1||y>=H-1)return g[i]<=BG;return g[i]<=BG&&g[i-1]<=BG+2&&g[i+1]<=BG+2&&g[i-W]<=BG+2&&g[i+W]<=BG+2;};
 const r=Float32Array.from(m),d=new Uint8Array(N2);let q=[];for(let i=0;i<N2;i++)if(m[i]<60){d[i]=1;q.push(i);}
 for(let k=0;k<KD&&q.length;k++){const z=[];for(const i of q){const x=i%W;for(const j of [x?i-1:-1,x<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<N2&&!d[j]&&h(j)){d[j]=1;r[j]=0;z.push(j);}}q=z;}
 // haluskan batas baru 3x3
 const s2=Float32Array.from(r);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(r[i]!==m[i]||r[i-1]!==m[i-1]||r[i+1]!==m[i+1]||r[i-W]!==m[i-W]||r[i+W]!==m[i+W])s2[i]=(r[i]*4+r[i-1]+r[i+1]+r[i-W]+r[i+W])/8;}return s2;}
const out=Buffer.alloc(N*W*H*2*3);let t0=Date.now();
for(let t=0;t<N;t++){let a=kf[0],b=kf[kf.length-1];for(const f of kf){if(f<=t)a=f;if(f>=t){b=f;break;}}
 let m;if(a===b||t===a)m=M.get(a);else if(t===b)m=M.get(b);else{const s=(t-a)/(b-a);m=new Float32Array(W*H);lengkung(M.get(a),alir(P(t),P(a)),m,1-s);lengkung(M.get(b),alir(P(t),P(b)),m,s);}
 m=kikis(m,t);const o=t*W*H*6;rgb.copy(out,o,t*W*H*3,(t+1)*W*H*3);for(let i=0;i<W*H;i++){let v=(m[i]/255-.12)/.76;v=v<0?0:v>1?1:v;out[o+W*H*3+i*3]=out[o+W*H*3+i*3+1]=out[o+W*H*3+i*3+2]=v*255+.5;}}
const RAW=['-f','rawvideo','-pix_fmt','rgb24','-s',`${W}x${H*2}`,'-r','30','-i','-'];
ff(['-y',...RAW,'-c:v','libx264','-preset','slow','-crf','24','-aq-mode','3','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-movflags','+faststart',`hasil/${id}.mp4`],out);
// lembar periksa: 6 saat, baju dicerahkan di atas magenta
const T=[.08,.25,.42,.58,.75,.92].map(f=>f*N|0),S=Buffer.alloc(6*W*H*3);T.forEach((t,q)=>{const o=t*W*H*6;for(let i=0;i<W*H;i++){const k=out[o+W*H*3+i*3]/255;for(let c=0;c<3;c++)S[(q*W*H+i)*3+c]=255*(out[o+i*3+c]/255)**.55*k+[200,60,160][c]*(1-k);}});
ff(['-y','-f','rawvideo','-pix_fmt','rgb24','-s',`${W}x${H}`,'-r','1','-i','-','-vf','scale=640:360,tile=3x2','-frames:v','1',`hasil/${id}-periksa.png`],S);
console.log(id,'kunci',kf.length,'bingkai',N,((Date.now()-t0)/1000|0)+'s');
