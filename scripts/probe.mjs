import { readFile } from 'node:fs/promises';
const states = JSON.parse(await readFile('src/data/states.json','utf8'));
const API='https://collegecalcai.com/api/v1/colleges';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let last=0;
async function get(params){
  const wait=last+650-Date.now(); if(wait>0) await sleep(wait); last=Date.now();
  const u=API+'?'+new URLSearchParams({...params,limit:'25'});
  const r=await fetch(u,{headers:{'X-Client-Name':'AdmitIndex'}});
  if(!r.ok){console.log('ERR',r.status,u); return {total:0,colleges:[]};}
  return r.json();
}
const totals={}; let sum=0;
for(const code of Object.keys(states)){
  const j=await get({state:code});
  if(j.total){totals[code]=j.total;sum+=j.total;console.log(code,j.total);}
}
console.log('SUM',sum,'states',Object.keys(totals).length);
for(const code of Object.keys(totals).filter(c=>totals[c]>25)){
  let max=0; const buckets=[];
  for(let lo=0;lo<100;lo+=5){
    const hi=lo+4;
    const j=await get({state:code,minAcceptanceRate:String(lo),maxAcceptanceRate:String(hi)});
    buckets.push(`${lo}-${hi}:${j.total}`); max=Math.max(max,j.total);
  }
  console.log(code,totals[code],'max5=',max,buckets.join(' '));
}
