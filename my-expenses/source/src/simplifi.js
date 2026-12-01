// Reads the Quicken Simplifi CSV and maps it to the new categories.
export const SF={
 income:[['Personal Income:Paycheck','salario'],['Personal Income:Bonus','bonos'],['Personal Income:Commission','bonos'],["Ana's ORCL Severance Package",'severance'],['Mami:Mami $500','mami'],
  ['Personal Income:Interest Earned','intereses'],['Personal Income:Credit Car Rewards','intereses'],['Personal Income','otros']],
 incomeSkipPayee:/fid bkg|fidelity|online transfer|transfer (to|from) /i,
 skipPre:['Checking','Credit Card Payment','Cash Management (Joint WROS)','Citi® Accelerate Savings','Amazon Chase','Costco Anywhere Visa® Card by Citi','Ana Citi Double Cash® Card 7592','Pete Citi Double Cash® Card 2865','Trumbul Selling','Transfer','Financial:IBonds','Oracle Refund','Fees & Charges'],
 skipExact:['Mami'],
 rules:[['Home:Mortgage','vivienda'],['Home:Rent','vivienda'],['Home:HOA Dues','vivienda'],['Avalon Waltham','vivienda'],['Home:Home Insurance','seguros'],['Auto & Transport:Car Insurance','seguros'],['Home','casa'],
  ['Utilities:Music','suscripciones'],['Utilities:Cloud Storage','suscripciones'],['Utilities:Internet','internet'],['Utilities:Phone','internet'],['Utilities:TV','internet'],['Utilities','servicios'],
  ['Groceries:Alcohol','vino'],['Groceries','super'],['Dining & Drinks','restaurantes'],['Auto & Transport','carro'],['Financial','carro'],['Health','salud'],['Electric Toothbrush','salud'],['Personal Care','personal'],
  ['Shopping','compras'],['Gifts','regalos'],['Mami','mami'],['Travel','viajes'],['Subscriptions & Memberships','suscripciones'],['Education','educacion'],['Sports','deporte'],['Taxes','impuestos'],
  ['Moving back to BOS expenses','mudanza']],
 payeeSkip:/payment|transfer|epay|thank you|wise inc|refund credit balance/i,
 payee:[[/whole foods|costco|wegmans|market basket|trader joe|stop & shop/i,'super'],[/total ?wine/i,'vino'],[/home depot/i,'casa'],[/cvs|walgreens/i,'salud'],[/tax/i,'impuestos'],[/artistry homeown/i,'vivienda'],[/amazon|target|wal ?mart/i,'compras']]
};
export const norm=s=>String(s||'').replace(/ /g,' ').trim();
const isPre=(c,p)=>c===p||c.startsWith(p+':');
export function sfDefault(cat,payee,excl){ // returns "g:id", "i:id" or null (= not imported)
 const c=cat&&cat!=='NA'?cat:'';
 for(const [p,i] of SF.income)if(isPre(c,p))return SF.incomeSkipPayee.test(payee)?null:'i:'+i; // income: Simplifi's exclusion flag is ignored
 if(excl)return null;
 if(/online transfer|transfer to |transfer from /i.test(payee))return null;
 if(SF.skipExact.includes(c))return null;
 if(SF.skipPre.some(p=>isPre(c,p)))return null;
 if(c&&c!=='Uncategorized'){for(const [p,i] of SF.rules)if(c.startsWith(p))return 'g:'+i;return 'g:otros'}
 if(SF.payeeSkip.test(payee))return null;
 for(const [r,i] of SF.payee)if(r.test(payee))return 'g:'+i;
 return 'g:otros'}
function parseCSV(t){const rows=[];let row=[],f='',q=false;
 for(let i=0;i<t.length;i++){const ch=t[i];
  if(q){if(ch==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=ch}
  else if(ch==='"')q=true;else if(ch===','){row.push(f);f=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=ch}
 if(f||row.length){row.push(f);rows.push(row)}return rows.filter(r=>r.some(x=>x.trim()))}
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function sfDate(s){let m=s.match(/([A-Za-z]{3})\w*\.? (\d{1,2}), (\d{4})/);if(m&&MON[m[1].toLowerCase()])return m[3]+'-'+String(MON[m[1].toLowerCase()]).padStart(2,'0')+'-'+m[2].padStart(2,'0');
 m=s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');m=s.match(/(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:null}
function fnv(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)}return (h>>>0).toString(36)}
export function sfRows(text){const rows=parseCSV(text.replace(/^﻿/,''));const H=rows.shift().map(h=>norm(h).toLowerCase());
 const ix=n=>H.indexOf(n);const iD=ix('date'),iA=ix('account'),iP=ix('payee'),iC=ix('category'),iE=ix('exclusion'),iM=ix('amount'),iN=ix('notes');
 if(iD<0||iP<0||iM<0)throw new Error('formato');
 const seen={};return rows.map(r=>{const date=sfDate(r[iD]||''),payee=norm(r[iP]).replace(/^'-\s*/,''),cat=norm(iC>=0?r[iC]:''),acc=norm(iA>=0?r[iA]:''),amt=parseFloat(String(r[iM]).replace(/[^0-9.\-]/g,''));
  const key=[date,acc,payee,amt,cat].join('|');seen[key]=(seen[key]||0)+1;
  return {date,payee,cat,acc,amt,excl:iE>=0&&/yes|true/i.test(r[iE]||''),notes:iN>=0?norm(r[iN]):'',id:'sf-'+fnv(key)+'-'+seen[key]}}).filter(r=>r.date&&isFinite(r.amt)&&r.amt!==0)}
