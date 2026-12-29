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
// Sous les résultats : parmi les réseaux où une offre convient au budget, le mieux noté ; à moins de 3 points, le moins cher
// Les curseurs avancent par paliers ; un prix maximum de 0 veut dire « sans limite »
const CLE_BUDGET='budget-v1', BUDGETS=[2,3,5,8,10,12,15,18,20,25,30,40,0], VOLUMES=[0,1,5,10,20,30,40,60,80,100,130,150,200,250,300,350,500,9999];
const texteBudget=v=>v?v+' € par mois':'sans limite';
const texteData=v=>!v?'peu importe':v===9999?'illimité':v+' Go';
const curseur=(nom,titre,valeurs,v,texte)=>`<label class="curseur"><span>${titre} : <output>${texte(v)}</output></span><input type="range" data-curseur="${nom}" min="0" max="${valeurs.length-1}" step="1" value="${valeurs.indexOf(v)}" aria-label="${titre}" aria-valuetext="${texte(v)}"></label>`;
// Lit un curseur et met son libellé à jour
function lireCurseur(champ,valeurs,texte){
  const v=valeurs[+champ.value];
  champ.setAttribute('aria-valuetext',texte(v));champ.parentElement.querySelector('output').textContent=texte(v);
  return v;
}
let choisi;
function budgetMemorise(){
  if(choisi)return choisi;
  try{const [max,go]=JSON.parse(localStorage.getItem(CLE_BUDGET));if(BUDGETS.includes(max)&&VOLUMES.includes(go))return [max,go];}catch{}
  return [0,20];
}
// classement = [[opérateur, note]] ; max = 0 : sans limite
function choisirForfaits(marques,classement,max,go){
  const lignes=classement.filter(([op])=>FICHIERS[op]).map(([op,note])=>({op,note,offre:marques.filter(m=>m.reseau===op)
    .flatMap(m=>m.offres.filter(o=>!o.engagement&&o.go>=go&&(!max||o.prix<=max)).map(o=>({m,o}))).sort((a,b)=>a.o.prix-b.o.prix||b.o.go-a.o.go)[0]}));
  const possibles=lignes.filter(l=>l.offre), haut=Math.max(...possibles.map(l=>l.note));
  return {lignes,choix:possibles.filter(l=>haut-l.note<3).sort((a,b)=>a.offre.o.prix-b.offre.o.prix||b.note-a.note)[0]};
}
const carteSim=o=>o.sim?'SIM '+euros(o.sim):'SIM offerte';
const decrire=({m,o})=>`${esc(m.nom)}, ${volume(o.go)}, <strong>${euros(o.prix)}</strong>${o.ensuite?` <span class="mu">puis ${esc(o.ensuite)}</span>`:''} <span class="mu">· ${carteSim(o)}</span>`;
async function proposerForfaits(cible,classement){
  if(!cible||!classement.some(([op])=>FICHIERS[op]))return;
  let j;try{j=await chargerForfaits();}catch{return;}
  const [max,go]=budgetMemorise();
  cible.innerHTML='<div class="carte"><h3>Forfaits selon votre budget</h3><div class="budget">'+
    curseur('max','Prix maximum',BUDGETS,max,texteBudget)+curseur('go','Données au minimum',VOLUMES,go,texteData)+
    '</div><div class="choix-forfait" aria-live="polite"></div>'+
    '<p class="mu"><a href="changer.html">Changer d’opérateur en gardant son numéro</a></p></div>';
  const remplir=()=>{
    const [max,go]=budgetMemorise(), {lignes,choix}=choisirForfaits(j.marques,classement,max,go);
    cible.querySelector('.choix-forfait').innerHTML=(!choix?'<p class="verdict">Aucun forfait relevé à ce prix.</p>':
      `<p class="verdict">Meilleur choix : <strong>${nomOp(choix.op)}</strong> avec ${esc(choix.offre.m.nom)}, <strong>${euros(choix.offre.o.prix)}</strong> par mois</p>`+
      (choix!==lignes[0]&&!lignes[0].offre?`<p>Le réseau le mieux noté, ${nomOp(lignes[0].op)}, n’a pas d’offre à ce prix.</p>`:''))+
      '<ul>'+lignes.map(l=>`<li class="${classe(l.op)}">${badge(l.op)}<span><strong>${nomOp(l.op)}</strong><br>${l.offre?decrire(l.offre):'<span class="mu">rien à ce prix</span>'}</span>`+
        (l.offre?`<a href="forfaits.html#reseau=${FICHIERS[l.op]}" aria-label="Voir les forfaits sur le réseau ${nomOp(l.op)}">Voir</a>`:'')+'</li>').join('')+'</ul>'+
      `<p class="mu">Réseaux dans l’ordre du classement ; à moins de 3 points d’écart, le moins cher l’emporte. Offres sans engagement, prix relevés le ${jour(j.releve)}${ageJours(j.releve)>45?' : à revérifier, ils datent':''}.</p>`;
  };
  const champ=nom=>cible.querySelector(`[data-curseur="${nom}"]`);
  cible.querySelectorAll('[data-curseur]').forEach(c=>c.oninput=()=>{
    choisi=[lireCurseur(champ('max'),BUDGETS,texteBudget),lireCurseur(champ('go'),VOLUMES,texteData)];
    try{localStorage.setItem(CLE_BUDGET,JSON.stringify(choisi));}catch{}
    remplir();
  });
  remplir();
}
// Une part non nulle ne doit pas s'afficher « 0 % », ni une part incomplète « 100 % »
const pourcent=x=>(x>0&&x<1?'&lt;1':x<100&&x>99?'&gt;99':Math.round(x))+'&nbsp;%';
// Une ligne par opérateur : tri = [[opérateur, {note, bonne, faible, g5, mal}]]
const lignesTerritoire=tri=>tri.map(([op,r],i)=>`<div class="op ${classe(op)}"><div class="ligne"><span class="nom">${i+1}. ${nomLogo(op)}</span><strong>${r.note.toFixed(0)} / 100</strong></div><div class="barre" aria-hidden="true"><i style="width:${r.note.toFixed(0)}%"></i></div>`+
  `<div>Bonne couverture : <strong>${pourcent(r.bonne)}</strong> des habitants · faible&nbsp;: ${pourcent(r.faible)} · 5G&nbsp;: ${pourcent(r.g5)}</div>`+
  (r.mal.length?`<div class="mu">Faible notamment à : ${r.mal.map(esc).join(', ')}</div>`:'')+'</div>').join('');

// Adresses et lieux nommés (mairie, gare…) ; les intercommunalités, départements et régions n'ont pas de point utile
// Comparaison de noms sans accents, traits d'union ni majuscules
const nu=t=>String(t).normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[-’' ]+/g,' ').trim().toLowerCase();
async function chercher(q,limite){
  const j=await json('https://data.geopf.fr/geocodage/search?autocomplete=1&index=address,poi&limit=10&q='+encodeURIComponent(q));
  const trouves=j.features.filter(f=>![f.properties.category].flat().some(c=>c==='epci'||c==='département'||c==='région')).map(f=>{
    const [lon,lat]=f.geometry.coordinates, x=f.properties, un=v=>[v].flat()[0]||'';
    const label=x.type==='municipality'?`${x.name} (${x.postcode})`:
      x.label||[un(x.toponym||x.name),[un(x.postcode),un(x.city)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    const cle=un(x.toponym||x.name)+'|'+un(x.citycode);
    // À score voisin, l'adresse l'emporte : pour une commune, elle vise le bourg plutôt que le centre géométrique
    // Un nom de commune saisi seul désigne la commune, pas un lieu-dit ou une rue homonyme ailleurs
    const commune=x.type==='municipality'&&nu(x.name)===nu(q);
    return {lat,lon,label,cle,score:x.score??1,rang:(x.score??1)+(x._type==='address'?.05:0)+(commune?.1:0)};
  }).sort((a,b)=>b.rang-a.rang);
  return trouves.filter((p,i)=>trouves.findIndex(q=>q.cle===p.cle)===i).slice(0,limite);
}

// Sous ce score, la réponse du géocodage est souvent un autre endroit
const SUR=.6;
// Liste de suggestions d'adresses sous un champ ; renvoie la fonction qui la ferme
function suggestions(champ,liste,surSaisie,surChoix,source=chercher,mini=3){
  let props=[], actif=-1, attente, tour=0;
  const fermer=()=>{clearTimeout(attente);tour++;liste.hidden=true;actif=-1;champ.setAttribute('aria-expanded','false');champ.removeAttribute('aria-activedescendant');};
  const choisir=i=>{const p=props[i];fermer();surChoix(p);};
  const marquer=()=>[...liste.children].forEach((li,i)=>{
    li.setAttribute('aria-selected',i===actif);if(i===actif)champ.setAttribute('aria-activedescendant',li.id);
  });
  champ.oninput=()=>{
    surSaisie();fermer();
    const q=champ.value.trim(), moi=tour;if(q.length<mini)return;
    attente=setTimeout(async()=>{
      let trouves;try{trouves=await source(q,5);}catch{return;}
      if(moi!==tour||!trouves.length)return;
      props=trouves;liste.innerHTML=props.map((p,i)=>`<li role="option" id="${liste.id}-${i}">${esc(p.label)}</li>`).join('');
      [...liste.children].forEach((li,i)=>{li.onpointerdown=e=>e.preventDefault();li.onclick=()=>choisir(i);});
      liste.hidden=false;champ.setAttribute('aria-expanded','true');
    },300);
  };
  champ.onkeydown=e=>{
    if(liste.hidden)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();actif=e.key==='ArrowDown'?(actif+1)%props.length:(actif<=0?props.length:actif)-1;marquer();}
    else if(e.key==='Enter'&&actif>=0){e.preventDefault();choisir(actif);}
    else if(e.key==='Escape')fermer();
  };
  champ.onblur=fermer;
  return fermer;
}
// Recherche du bandeau : le lieu trouvé est classé sur comparer.html, sans toucher aux lieux enregistrés
const CLE_CHERCHE='chercher';
(()=>{
  const form=$('cherche'), champ=$('q');
  const aller=p=>{
    champ.value='';champ.blur();
    if(window.ouvrirRecherche)return ouvrirRecherche(p);
    try{sessionStorage.setItem(CLE_CHERCHE,JSON.stringify(p));}catch{}
    location.href='comparer.html#chercher';
  };
  const fermer=suggestions(champ,$('sugg-q'),()=>champ.setCustomValidity(''),p=>aller(p));
  form.onsubmit=async e=>{
    e.preventDefault();fermer();
    const q=champ.value.trim();if(!q)return champ.focus();
    const refuser=t=>{champ.setCustomValidity(t);champ.reportValidity();};
    let p;try{[p]=await chercher(q,1);}catch{return refuser('Recherche indisponible, réessayez.');}
    if(!p)return refuser('Adresse introuvable.');
    aller({...p,doute:p.score<SUR?q:''});
  };
})();
