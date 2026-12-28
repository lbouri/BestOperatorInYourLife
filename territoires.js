// Calcule, commune par commune, les chiffres par intercommunalité, département, région et pour la France.
// Usage : node territoires.js   (après build.py : lit site/data/, écrit site/data/territoires.json et france.json)
const fs=require('fs');
const {SEUIL,niveau,lisible,retenir,signaux,debitDe,partVille,densites}=require('./calcul.js');

const GEO='https://geo.api.gouv.fr/';
async function lire(chemin){
  for(let essai=1;;essai++){
    try{
      const r=await fetch(GEO+chemin,{signal:AbortSignal.timeout(120000)});
      if(!r.ok)throw Error('Erreur '+r.status+' : '+chemin);
      return await r.json();
    }catch(err){if(essai===3)throw err;}
  }
}

const tuiles=new Map();
function tuile(nom){
  if(!tuiles.has(nom)){
    let brute=[];
    try{brute=JSON.parse(fs.readFileSync(`site/data/${nom}.json`,'utf8'));}catch(err){if(err.code!=='ENOENT')throw err;}
    tuiles.set(nom,brute);
  }
  return lisible(tuiles.get(nom));
}
function antennes(p,rayon){
  const dLat=rayon/110, dLon=rayon/(110*Math.cos(p.lat*Math.PI/180)), t=x=>Math.floor(x*10), liste=[];
  for(let x=t(p.lat-dLat);x<=t(p.lat+dLat);x++)for(let y=t(p.lon-dLon);y<=t(p.lon+dLon);y++)retenir(liste,tuile(`${x}_${y}`),p,rayon);
  return liste;
}

// Résultat de chaque opérateur à la mairie d'une commune
function evaluer(p){
  const ville=partVille(antennes(p,2));
  const sig=signaux(antennes(p,ville<1?12:3),ville), dens=densites(sig);
  return Object.fromEntries(Object.entries(sig).map(([op,o])=>
    [op,{couv:Math.max(...Object.values(o.bandes)),deb:debitDe(o),g5:o.g5,densite:dens[op]}]));
}

// Paris, Lyon et Marseille sont remplacées par leurs arrondissements
const PARENTS={751:'75056',693:'69123',132:'13055'};
async function communes(){
  const champs='fields=nom,code,mairie,centre,population,codeDepartement,codeRegion,codeEpci';
  const [toutes,arrondissements]=await Promise.all([lire('communes?'+champs),lire('communes?type=arrondissement-municipal&'+champs)]);
  const parCode=new Map(toutes.map(c=>[c.code,c])), remplacees=new Set();
  for(const a of arrondissements){
    const mere=parCode.get(PARENTS[a.code.slice(0,3)]);
    if(!mere)continue;
    remplacees.add(mere.code);
    toutes.push({...a,codeDepartement:mere.codeDepartement,codeRegion:mere.codeRegion,codeEpci:mere.codeEpci});
  }
  return toutes.filter(c=>!remplacees.has(c.code)&&(c.mairie||c.centre));
}

(async()=>{
  const [liste,departements,regions,epcis]=await Promise.all(
    [communes(),lire('departements?fields=nom,code'),lire('regions?fields=nom,code'),lire('epcis?fields=nom,code')]);
  const mini=+(process.env.MIN_COMMUNES??30000);
  if(liste.length<mini)throw Error('Liste des communes incomplète : '+liste.length);

  const territoires=new Map();
  const declarer=(id,type,nom)=>territoires.set(id,{id,type,nom,n:0,hab:0,ops:{}});
  declarer('FR','f','France métropolitaine');
  for(const r of regions)declarer('R'+r.code,'r',r.nom);
  for(const d of departements)declarer('D'+d.code,'d',d.nom);
  for(const e of epcis)declarer('E'+e.code,'e',e.nom);

  // Les plus peuplées d'abord ; chaque commune n'est évaluée qu'une fois
  const evaluees=[...liste].sort((a,b)=>(b.population||0)-(a.population||0)).map(c=>{
    const [lon,lat]=(c.mairie||c.centre).coordinates;
    const metropole=!/^9[78]/.test(c.codeDepartement||'99');
    const ids=[metropole&&'FR','R'+c.codeRegion,'D'+c.codeDepartement,'E'+c.codeEpci].filter(id=>territoires.has(id));
    return {nom:c.nom,hab:c.population||0,res:evaluer({lat,lon}),ids};
  });
  for(const {hab,res,ids} of evaluees)for(const id of ids){
    const t=territoires.get(id);
    t.n++;t.hab+=hab;
    for(const [op,r] of Object.entries(res)){
      const s=t.ops[op]??={c:0,d:0,s:0,bonne:0,moyenne:0,g5:0,mal:[]};
      s.c+=hab*100*r.couv;s.d+=hab*100*r.deb;s.s+=hab*100*r.densite;
      if(niveau(r.couv)===2)s.bonne+=hab;
      if(niveau(r.couv)===1)s.moyenne+=hab;
      if(r.g5>=SEUIL/100)s.g5+=hab;
    }
  }
  // Une fois connus les opérateurs de chaque territoire : ses trois plus grandes communes mal couvertes
  for(const {nom,res,ids} of evaluees)for(const id of ids)
    for(const [op,s] of Object.entries(territoires.get(id).ops))
      if(s.mal.length<3&&!niveau(res[op]?.couv??0))s.mal.push(nom);

  const un=x=>Math.round(10*x)/10;
  const finis=[...territoires.values()].filter(t=>t.hab&&Object.keys(t.ops).length).map(t=>({...t,
    ops:Object.fromEntries(Object.entries(t.ops).map(([op,s])=>{
      // L'arrondi ne doit pas ramener à 0 ou 100 % une part qui ne l'est pas
      const part=x=>x>0&&x<t.hab?Math.min(99.9,Math.max(.1,un(100*x/t.hab))):un(100*x/t.hab);
      const c=un(s.c/t.hab), d=un(s.d/t.hab), dens=un(s.s/t.hab);
      // note : réglage d'origine (60, 25, 15) ; la page la recalcule selon les curseurs
      return [op,{note:un(.6*c+.25*d+.15*dens),c,d,s:dens,bonne:part(s.bonne),faible:part(t.hab-s.bonne-s.moyenne),g5:part(s.g5),mal:s.mal}];
    }))}));
  const date=new Date().toISOString().slice(0,10);
  const ecrire=(nom,donnees)=>fs.writeFileSync(`site/data/${nom}.json`,JSON.stringify(donnees));
  ecrire('territoires',{date,t:finis.filter(t=>t.type!=='f')});
  ecrire('france',{date,france:finis.find(t=>t.type==='f'),regions:finis.filter(t=>t.type==='r')});
  console.log(liste.length,'communes,',finis.length,'territoires');
})().catch(err=>{console.error(err);process.exit(1);});
