// node pasang.mjs <id...>: menyalin klip bertumpuk + gambar diam ke proyek dan menandai JSON
import {copyFileSync,readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';import {ff} from './inti.mjs';const A=process.cwd()+'/';
mkdirSync('cadangan',{recursive:true});
for(const id of process.argv.slice(2)){const v=A+`public/video/avengers/${id}.mp4`,g=A+`public/gambar/avengers/${id}-diam.jpg`,j=A+`konten/avengers/${id}.json`;for(const [p,n] of [[v,id+'.mp4'],[g,id+'-diam.jpg'],[j,id+'.json']])if(!existsSync('cadangan/'+n))copyFileSync(p,'cadangan/'+n);
copyFileSync(`hasil/${id}.mp4`,v);const k=JSON.parse(readFileSync(j));k.video={berkas:k.video.berkas,lebar:960,tinggi:540,masker:true,gambar:k.video.gambar,detikDiam:k.video.detikDiam??0};k.lisensi.pemakaianAI='Klip dipotong dan dikecilkan dengan ffmpeg; siluet tubuh dibuat dengan model pemisah latar BiRefNet; gambar diam diambil dari bingkai klip';writeFileSync(j,JSON.stringify(k,null,2)+'\n');
ff(['-y','-ss',String(k.video.detikDiam),'-i',v,'-frames:v','1','-q:v','2',g]);console.log('pasang',id);}
