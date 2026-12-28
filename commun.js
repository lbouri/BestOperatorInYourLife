// Fonctions partagées par l'accueil et le comparateur
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');

// Un chargement raté (réseau coupé, service saturé) est retenté deux fois avant d'abandonner
async function obtenir(url,delai=10000){
  for(let essai=1;;essai++){
    try{
      const r=await fetch(url,{signal:AbortSignal.timeout(delai)});
      if(essai===3||!(r.status===429||r.status>=500))return r;
    }catch(err){if(essai===3)throw err;}
    await new Promise(ok=>setTimeout(ok,600*essai));
  }
}
async function json(url){const r=await obtenir(url);if(!r.ok)throw Error('Erreur '+r.status+' du service');return r.json();}

// Thème clair par défaut ; le choix est mémorisé sur l'appareil
function theme(sombre){
  document.documentElement.dataset.theme=sombre?'dark':'light';
  $('theme').setAttribute('aria-pressed',sombre);
  document.querySelector('meta[name=theme-color]').content=sombre?'#0f1117':'#ffffff';
}
theme(document.documentElement.dataset.theme==='dark');
$('theme').onclick=()=>{
  const sombre=document.documentElement.dataset.theme!=='dark';theme(sombre);
  try{localStorage.setItem('theme',sombre?'dark':'light');}catch{}
};
const NOMS={'ORANGE':'Orange','SFR':'SFR','BOUYGUES TELECOM':'Bouygues Telecom','FREE MOBILE':'Free Mobile',
  'OUTREMER TELECOM':'Outremer Telecom','FREE CARAIBES':'Free Caraïbes','DIGICEL':'Digicel','TELCO OI':'Telco OI','ZEOP':'Zeop'};
const nomOp=o=>esc(NOMS[o]||o);
// Logo officiel s'il est déposé dans logos/, sinon une simple initiale
const FICHIERS={'ORANGE':'orange','SFR':'sfr','BOUYGUES TELECOM':'bouygues','FREE MOBILE':'free'};
let logos=[];
// Deux lettres quand l'initiale se confondrait avec celle d'un autre opérateur
const SIGLES={'OUTREMER TELECOM':'OT'};
function badge(o){
  const f=logos.find(n=>n.split('.')[0].toLowerCase()===FICHIERS[o]);
  return f?`<img class="badge" src="logos/${esc(f)}" alt="">`:`<span class="badge" aria-hidden="true">${esc(SIGLES[o]||(NOMS[o]||o)[0])}</span>`;
}
const classe=o=>FICHIERS[o]||'';
const nomLogo=o=>`<span class="nom ${classe(o)}">${badge(o)}${nomOp(o)}</span>`;
// Moins de 3 points d'écart : trop proche pour désigner un seul opérateur
const tete=tri=>tri.filter(([,s])=>tri[0][1]-s<3).map(([o])=>nomOp(o));
const teteCles=tri=>tri.filter(([,s])=>tri[0][1]-s<3).map(([o])=>o);
const GENRES={r:'région',d:'département',e:'intercommunalité'};

// Importance de la couverture, du débit et de la densité, réglée par l'utilisateur et gardée sur l'appareil
const ORIGINE=[60,25,15], CLE_POIDS='poids-v1';
const repartition=v=>{if(!v.some(x=>x))v=ORIGINE;const total=v[0]+v[1]+v[2];return v.map(x=>x/total);};
function poidsMemorises(){
  try{const v=JSON.parse(localStorage.getItem(CLE_POIDS));if(Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&x>=0))return v;}catch{}
  return ORIGINE;
}
// r = {couv, deb, densite}, chacun de 0 à 1 ; p = répartition dont la somme fait 1
const noter=(r,p)=>100*(p[0]*r.couv+p[1]*r.deb+p[2]*r.densite);
// Territoires : les trois critères sont publiés (c, d, s sur 100), la note est recalculée selon les réglages
const classerTerritoire=(t,p)=>Object.entries(t.ops).map(([o,r])=>[o,{...r,note:r.c===undefined?r.note:p[0]*r.c+p[1]*r.d+p[2]*r.s}]).sort((a,b)=>b[1].note-a[1].note);

// Forfaits
const euros=x=>x.toLocaleString('fr-FR',{minimumFractionDigits:x%1?2:0,maximumFractionDigits:2})+'&nbsp;€';
const volume=go=>go===9999?'Illimité':go===0?'2&nbsp;h d’appels':go<1?go*1000+'&nbsp;Mo':go+'&nbsp;Go';
const jour=d=>d.length===7?new Date(d+'-15').toLocaleDateString('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'}):new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const ageJours=d=>Math.floor((Date.now()-new Date(d.length===7?d+'-15':d))/864e5);
let catalogue;
function chargerForfaits(){
  catalogue??=json('forfaits.json');
  catalogue.catch(()=>{catalogue=null;});
  return catalogue;
}
// Sous les résultats : le forfait d'au moins 20 Go le moins cher sur chaque réseau en tête
async function proposerForfaits(cible,ops){
  if(!cible)return;
  let j;try{j=await chargerForfaits();}catch{return;}
  const lignes=ops.map(op=>{
    const moins=j.marques.filter(m=>m.reseau===op).flatMap(m=>m.offres.filter(o=>o.go>=20).map(o=>({m,o}))).sort((a,b)=>a.o.prix-b.o.prix||b.o.go-a.o.go)[0];
    return moins?`<li class="${classe(op)}">${badge(op)}<span><strong>${nomOp(op)} dès ${euros(moins.o.prix)}</strong> par mois<br><span class="mu">${esc(moins.m.nom)}, ${volume(moins.o.go)}</span></span><a href="forfaits.html#reseau=${FICHIERS[op]}" aria-label="Voir les forfaits sur le réseau ${nomOp(op)}">Voir</a></li>`:'';
  }).join('');
  if(!lignes)return;
  cible.innerHTML=`<div class="carte"><h3>Forfaits sur ${ops.length>1?'les réseaux':'le réseau'} en tête</h3><ul>${lignes}</ul>`+
    `<p class="mu">20 Go et plus, prix relevés le ${jour(j.releve)}${ageJours(j.releve)>45?' : à revérifier, ils datent':''}.</p></div>`;
}
// Une part non nulle ne doit pas s'afficher « 0 % », ni une part incomplète « 100 % »
const pourcent=x=>(x>0&&x<1?'&lt;1':x<100&&x>99?'&gt;99':Math.round(x))+'&nbsp;%';
// Une ligne par opérateur : tri = [[opérateur, {note, bonne, faible, g5, mal}]]
const lignesTerritoire=tri=>tri.map(([op,r],i)=>`<div class="op ${classe(op)}"><div class="ligne"><span class="nom">${i+1}. ${nomLogo(op)}</span><strong>${r.note.toFixed(0)} / 100</strong></div><div class="barre" aria-hidden="true"><i style="width:${r.note.toFixed(0)}%"></i></div>`+
  `<div>Bonne couverture : <strong>${pourcent(r.bonne)}</strong> des habitants · faible&nbsp;: ${pourcent(r.faible)} · 5G&nbsp;: ${pourcent(r.g5)}</div>`+
  (r.mal.length?`<div class="mu">Faible notamment à : ${r.mal.map(esc).join(', ')}</div>`:'')+'</div>').join('');
