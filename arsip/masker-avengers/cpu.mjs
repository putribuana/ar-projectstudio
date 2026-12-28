import {sesi,matte} from './inti.mjs';import {antre,ambil,simpan} from './tugas.mjs';
const s=await sesi('biref','cpu');let n=0;const t0=Date.now();
for(const j of antre([12,6])){const a=await matte(s,'biref',ambil(j.id,j.f),0.4);simpan(j.p,Uint8Array.from(a,v=>v*255+.5));n++;console.log(j.id,j.f,((Date.now()-t0)/n/1000).toFixed(1)+'s/bingkai');}
console.log('SELESAI');process.exit(0);
