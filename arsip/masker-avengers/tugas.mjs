// Antrean bingkai kunci (tiap LANGKAH bingkai + bingkai terakhir), klaim lewat berkas .klaim agar beberapa proses bisa berbagi.
import {writeFileSync,existsSync,renameSync} from 'node:fs';import {ff} from './inti.mjs';
export const IDS='black-widow,black-panther,loki,scarlet-witch,captain-america,ant-man,hulk,vision,thanos,falcon,iron-man,thor,spider-man,doctor-strange'.split(',');
export const jumlah=(id)=>id==='iron-man'?180:179;
export const kunci=(id,L)=>{const n=jumlah(id),k=[];for(let i=0;i<n-1;i+=L)k.push(i);k.push(n-1);return k;};
export function* antre(tahap){for(const L of tahap)for(const id of IDS)for(const f of kunci(id,L)){const p=`kunci/${id}-${String(f).padStart(3,'0')}`;if(existsSync(p+'.gray'))continue;try{writeFileSync(p+'.klaim','',{flag:'wx'});}catch{continue;}yield{id,f,p};}}
export const ambil=(id,f)=>ff(['-ss',((f+.01)/30).toFixed(4),'-i',`kerja/${id}.mp4`,'-frames:v','1','-vf','scale=1024:1024:flags=bicubic','-pix_fmt','rgb24','-f','rawvideo','-']);
export function simpan(p,u8){writeFileSync(p+'.tmp',u8);renameSync(p+'.tmp',p+'.gray');}
