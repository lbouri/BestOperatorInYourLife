// Barème partagé entre la page (index.html) et le calcul des territoires à la publication (territoires.js)
const PORTEES={700:[2,10],800:[2,10],900:[2,10],1800:[1.2,5],2100:[1,4],2600:[.8,2],3500:[.4,1.2],26000:[.15,0]};
const DEBIT={700:1,800:1,900:1,1800:2,2100:1.5,2600:2,3500:6,26000:6};
// Perte en traversant un mur, en dB, pour les bandes basses (700 à 900 MHz), moyennes (1800 à 2100) et hautes (2600 et plus).
// Ce sont des ordres de grandeur : les fréquences basses traversent mieux.
const MURS={__proto__:null,fins:[3,5,7],moyens:[6,9,14],epais:[10,15,22]};
// Le signal décroît comme la distance puissance 3,5 : perdre L dB revient à diviser la portée par 10^(L/35)
const facteurMurs=(murs,b)=>MURS[murs]?10**(-MURS[murs][b<1000?0:b<2600?1:2]/35):1;
const rad=x=>x*Math.PI/180;
const borne=x=>Math.min(1,Math.max(0,x));
// Sous cet indice de couverture, un opérateur est jugé insuffisant
const SEUIL=60;
// 2 : bonne couverture, 1 : moyenne, 0 : faible ou absente
const niveau=c=>c>=.9?2:c>=SEUIL/100?1:0;
// Somme des poids de DEBIT de 700 à 3500 MHz : toutes les bandes proches valent 1
const DEBIT_MAX=14.5;

// Décodage d'une tuile, gardé en mémoire : un trajet la consulte des dizaines de fois
const decodees=new WeakMap();
function lisible(brute){
  if(!decodees.has(brute))decodees.set(brute,brute.map(([op,site,lat,lon,azimuts,systemes])=>({op,site,lat,lon,
    az:(String(azimuts).match(/\d+(\.\d+)?/g)||[]).map(Number),
    systemes:systemes.filter(x=>/^(LTE|5G)/.test(x)).map(x=>({b:+x.match(/\b(700|800|900|1800|2100|2600|3500|26000)\b/)?.[1],techno:x.startsWith('5G')?'5G':'4G'})).filter(x=>x.b)})));
  return decodees.get(brute);
}

// Ajoute à la liste les antennes d'une tuile décodée situées à moins de rayon km de p
function retenir(liste,antennesTuile,p,rayon){
  const dLat=rayon/110, dLon=rayon/(110*Math.cos(rad(p.lat)));
  for(const a of antennesTuile){
    if(Math.abs(a.lat-p.lat)>dLat*1.01||Math.abs(a.lon-p.lon)>dLon*1.01)continue;
    const dl=rad(p.lon-a.lon),p1=rad(a.lat),p2=rad(p.lat);
    const h=Math.sin((p2-p1)/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;
    const d=12742*Math.asin(Math.sqrt(h));
    if(d>rayon)continue;
    const cap=Math.atan2(Math.sin(dl)*Math.cos(p2),Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl))*180/Math.PI;
    for(const sys of a.systemes)liste.push({op:a.op,b:sys.b,d,cap,az:a.az,site:a.site,techno:sys.techno});
  }
}

// Meilleur signal par bande et par site, pour chaque opérateur ; ville va de 0 (campagne) à 1
function signaux(proches,ville,murs){
  const sig={};
  for(const a of proches){
    const [enVille,enCampagne]=PORTEES[a.b], portee=(enCampagne+(enVille-enCampagne)*ville)*facteurMurs(murs,a.b);
    if(portee<=0)continue;
    let s=1/(1+(a.d/portee)**3.5);
    if(a.az.length){
      const e=Math.min(...a.az.map(z=>Math.abs((((a.cap-z+180)%360)+360)%360-180)));
      s*=Math.max(.3,Math.cos(rad(Math.min(e,90)*.8)));
    }
    const o=sig[a.op]??={bandes:{},sites:{},g5:0};
    o.bandes[a.b]=Math.max(o.bandes[a.b]||0,s);o.sites[a.site]=Math.max(o.sites[a.site]||0,s);
    if(a.techno==='5G')o.g5=Math.max(o.g5,s);
  }
  return sig;
}
const debitDe=o=>Math.min(1,Object.entries(o.bandes).reduce((t,[b,s])=>t+DEBIT[b]*s,0)/DEBIT_MAX);
// Densité : total des signaux par site, rapporté à l'opérateur le mieux équipé au même endroit
function densites(sig){
  const somme=o=>Object.values(o.sites).reduce((t,s)=>t+s,0), maxi=Math.max(0,...Object.values(sig).map(somme));
  return Object.fromEntries(Object.entries(sig).map(([op,o])=>[op,maxi?somme(o)/maxi:0]));
}
// Part « ville » selon le nombre de sites à moins de 2 km
const partVille=proches=>borne((new Set(proches.map(a=>a.site)).size-2)/12);

if(typeof module!=='undefined')module.exports={SEUIL,MURS,niveau,lisible,retenir,signaux,debitDe,partVille,densites};
