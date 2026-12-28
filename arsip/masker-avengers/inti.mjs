import ort from 'onnxruntime-node';
import { spawnSync } from 'node:child_process';
export const FF=process.env.FFMPEG||'ffmpeg';
export const VID='public/video/avengers/';
export const MODEL={isnet:{f:'isnet-general-use',mean:[.5,.5,.5],std:[1,1,1]},biref:{f:'BiRefNet-general-bb_swin_v1_tiny-epoch_232',mean:[.485,.456,.406],std:[.229,.224,.225],sig:true}};
export async function sesi(n,ep){return ort.InferenceSession.create(`model/${MODEL[n].f}.onnx`,{executionProviders:[ep],...(ep==='dml'?{enableMemPattern:false,executionMode:'sequential'}:{intraOpNumThreads:8})});}
// rgb 1024x1024 -> Float32 alpha 1024x1024
export async function matte(s,n,rgb,gamma=0.6){
  const M=MODEL[n],N=1024*1024,x=new Float32Array(N*3),lut=[0,1,2].map(c=>Float32Array.from({length:256},(_,v)=>((v/255)**gamma-M.mean[c])/M.std[c]));
  for(let i=0;i<N;i++)for(let c=0;c<3;c++)x[c*N+i]=lut[c][rgb[i*3+c]];
  const o=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',x,[1,3,1024,1024])});
  const a=Float32Array.from(o[s.outputNames[M.sig?s.outputNames.length-1:0]].data);
  if(M.sig){for(let i=0;i<N;i++)a[i]=1/(1+Math.exp(-a[i]));}
  else{let lo=1e9,hi=-1e9;for(const v of a){if(v<lo)lo=v;if(v>hi)hi=v;}for(let i=0;i<N;i++)a[i]=(a[i]-lo)/(hi-lo);}
  return a;}
export const ff=(args,input)=>{const r=spawnSync(FF,['-v','error',...args],{input,maxBuffer:1<<30});if(r.status)throw new Error(r.stderr+'');return r.stdout;};
