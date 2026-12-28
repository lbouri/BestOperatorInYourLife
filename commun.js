// Fonctions partagées par l'accueil et le comparateur
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');

async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Erreur '+r.status+' du service');return r.json();}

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
const GENRES={r:'région',d:'département',e:'intercommunalité'};
// Une part non nulle ne doit pas s'afficher « 0 % », ni une part incomplète « 100 % »
const pourcent=x=>(x>0&&x<1?'&lt;1':x<100&&x>99?'&gt;99':Math.round(x))+'&nbsp;%';
// Une ligne par opérateur : tri = [[opérateur, {note, bonne, faible, g5, mal}]]
const lignesTerritoire=tri=>tri.map(([op,r],i)=>`<div class="op ${classe(op)}"><div class="ligne"><span class="nom">${i+1}. ${nomLogo(op)}</span><strong>${r.note.toFixed(0)} / 100</strong></div><div class="barre" aria-hidden="true"><i style="width:${r.note.toFixed(0)}%"></i></div>`+
  `<div>Bonne couverture : <strong>${pourcent(r.bonne)}</strong> des habitants · faible&nbsp;: ${pourcent(r.faible)} · 5G&nbsp;: ${pourcent(r.g5)}</div>`+
  (r.mal.length?`<div class="mu">Faible notamment à : ${r.mal.map(esc).join(', ')}</div>`:'')+'</div>').join('');
