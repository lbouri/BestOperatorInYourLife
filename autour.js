// Sous chaque lieu : la carte des antennes autour et les mises en service récentes.
// Utilise les fonctions de comparer.html (tuile, lisible, km, chargerCarte, fond, meta).
const RAYON_NEUF=5, DECALAGES={'ORANGE':[-7,-7],'SFR':[7,-7],'BOUYGUES TELECOM':[-7,7],'FREE MOBILE':[7,7]};
const nouveautesLues=new Map(), cartes=new Map();
let lieuxAffiches=[];
const cleLieu=l=>l.lat+','+l.lon;
const eloignement=(p,q)=>km([p.lon,p.lat],[q.lon,q.lat]);
function nomsTuiles(p,rayon){
  const dLat=rayon/110, dLon=rayon/(110*Math.cos(rad(p.lat))), t=x=>Math.floor(x*10), noms=[];
  for(let x=t(p.lat-dLat);x<=t(p.lat+dLat);x++)for(let y=t(p.lon-dLon);y<=t(p.lon+dLon);y++)noms.push(x+'_'+y);
  return noms;
}
const nomSysteme=s=>(s.startsWith('5G')?'5G ':'4G ')+(s.match(/\d{3,5}(?!.*\d)/)?.[0]||'')+' MHz';
// 800 MHz avant 1800 MHz
const trier=s=>[...s].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
const court=d=>new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'long',timeZone:'UTC'});

// Opérateurs trop faibles, lieu par lieu, pour le signalement
function lieuxFaibles(lieux){
  const lignes=lieux.map(l=>{
    const qui=Object.entries(l.res).filter(([,r])=>r.couv*100<SEUIL).map(([o])=>nomOp(o));
    return qui.length?`<li>${esc(l.label)} : ${qui.join(', ')}</li>`:'';
  }).join('');
  return lignes?`<p>Réseau faible d’après les antennes :</p><ul>${lignes}</ul>`:'';
}

// Mises en service du dernier mois à moins de 5 km, regroupées par opérateur et par site
async function nouveautes(p){
  const m=await meta;if(!m.nouveau)return null;
  const listes=await Promise.all(nomsTuiles(p,RAYON_NEUF).map(n=>tuile('nouveau/'+n))), sites=new Map();
  for(const [op,site,lat,lon,date,systeme,neuf] of listes.flat()){
    const d=eloignement(p,{lat,lon});if(d>RAYON_NEUF)continue;
    const cle=op+'|'+site, s=sites.get(cle)||{op,lat,lon,d,date,neuf:!!neuf,systemes:new Set()};
    s.systemes.add(nomSysteme(systeme));if(date>s.date)s.date=date;sites.set(cle,s);
  }
  return {depuis:m.nouveau.depuis,sites,liste:[...sites.values()].sort((a,b)=>a.d-b.d)};
}
const lireNouveautes=l=>{
  const cle=cleLieu(l);
  if(!nouveautesLues.has(cle)){const n=nouveautes(l);n.catch(()=>nouveautesLues.delete(cle));nouveautesLues.set(cle,n);}
  return nouveautesLues.get(cle);
};
function texteNouveautes(n){
  if(!n)return '';
  const titre=`à moins de ${RAYON_NEUF}&nbsp;km depuis le ${court(n.depuis)}`;
  if(!n.liste.length)return `<p class="mu">Aucune antenne mise en service ${titre}.</p>`;
  const ligne=s=>`<li class="${classe(s.op)}">${badge(s.op)}<span><strong>${nomOp(s.op)}</strong> : ${s.neuf?'nouveau site':'ajout'} à ${distance(s.d)}<br><span class="mu">${trier(s.systemes).join(', ')} · ${court(s.date)}</span></span></li>`;
  const [debut,reste]=[n.liste.slice(0,4),n.liste.slice(4)];
  return `<p><strong>★ Du nouveau</strong> ${titre} :</p><ul>${debut.map(ligne).join('')}</ul>`+
    (reste.length?`<details><summary>${reste.length} de plus</summary><ul>${reste.map(ligne).join('')}</ul></details>`:'');
}

// Sites visibles autour du lieu : le rayon s'élargit tant qu'il y en a trop peu
async function sitesAutour(p){
  for(const rayon of [2,5,12]){
    const lues=await Promise.all(nomsTuiles(p,rayon).map(tuile)), sites=new Map();
    for(const t of lues)for(const a of lisible(t)){
      if(!a.systemes.length)continue;
      const d=eloignement(p,a);if(d>rayon)continue;
      const cle=a.op+'|'+a.site, s=sites.get(cle)||{cle,op:a.op,lat:a.lat,lon:a.lon,d,systemes:new Set()};
      for(const x of a.systemes)s.systemes.add(x.techno+' '+x.b+' MHz');
      sites.set(cle,s);
    }
    if(sites.size>=8||rayon===12)return {rayon,sites:[...sites.values()]};
  }
}

async function ouvrirCarte(lieu,zone){
  zone.innerHTML='<p class="mu" role="status">Chargement de la carte…</p>';
  let L,autour,neuf;
  try{[L,autour,neuf]=await Promise.all([chargerCarte(),sitesAutour(lieu),lireNouveautes(lieu).catch(()=>null)]);}
  catch{zone.innerHTML='<p class="mu" role="status">Carte indisponible pour le moment. Touchez de nouveau le bouton pour réessayer.</p>';zone.dataset.echec='1';return;}
  if(!zone.isConnected)return;
  delete zone.dataset.echec;
  const ops=[...new Set(autour.sites.map(s=>s.op))].sort((a,b)=>Object.keys(DECALAGES).indexOf(a)-Object.keys(DECALAGES).indexOf(b));
  zone.innerHTML=`<div class="reseaux-carte" role="group" aria-label="Antennes affichées">`+
    ['',...ops].map(o=>`<button type="button" data-op="${esc(o)}" aria-pressed="${!o}">${o?nomLogo(o):'Tous'} <small>${autour.sites.filter(s=>!o||s.op===o).length}</small></button>`).join('')+
    '</div><div class="carte-autour" role="region" aria-label="Carte des antennes"></div>'+
    `<p class="mu">Sites 4G et 5G à moins de ${autour.rayon}&nbsp;km. Anneau sombre : 5G.${neuf?.liste.length?' ★ : mise en service récente.':''} Touchez un point pour le détail.</p>`;
  const element=zone.querySelector('.carte-autour'), plan=L.map(element,{scrollWheelZoom:false});
  plan.attributionControl.setPrefix(false);fond(L,plan);
  plan.fitBounds(L.latLng(lieu.lat,lieu.lon).toBounds(autour.rayon*1600),{padding:[4,4]});
  L.marker([lieu.lat,lieu.lon],{title:lieu.label,zIndexOffset:1000,icon:L.divIcon({className:'repere',html:'⌂',iconSize:[26,26]})}).bindPopup(esc(lieu.label)).addTo(plan);
  const couche=L.layerGroup().addTo(plan);
  const montrer=choisi=>{
    couche.clearLayers();
    for(const s of autour.sites){
      if(choisi&&s.op!==choisi)continue;
      const n=neuf?.sites.get(s.cle), cinq=[...s.systemes].some(x=>x.startsWith('5G')), [dx,dy]=choisi?[0,0]:DECALAGES[s.op]||[0,0];
      L.marker([s.lat,s.lon],{title:(NOMS[s.op]||s.op)+' à '+distance(s.d),icon:L.divIcon({className:'antenne '+classe(s.op)+(cinq?' cinq':'')+(n?' neuve':''),html:n?'★':'',iconSize:[18,18],iconAnchor:[9-dx,9-dy]})})
        .bindPopup(`<strong>${nomOp(s.op)}</strong> à ${distance(s.d)}<br>${trier(s.systemes).join(', ')}`+
          (n?`<br>★ ${n.neuf?'Nouveau site':'Ajouté'} le ${court(n.date)} : ${trier(n.systemes).join(', ')}`:''),{maxWidth:240}).addTo(couche);
    }
    zone.querySelectorAll('.reseaux-carte button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.op===choisi));
  };
  zone.querySelectorAll('.reseaux-carte button').forEach(b=>b.onclick=()=>montrer(b.dataset.op));
  montrer('');
  const observateur=new ResizeObserver(()=>{if(element.offsetWidth)plan.invalidateSize();});
  observateur.observe(element);
  cartes.set(cleLieu(lieu),{zone,plan,observateur});
}

const blocAutour=l=>`<div class="neuf"></div><button type="button" class="voir-antennes">Voir les antennes autour</button><div class="autour"></div>`;

// Appelée après chaque affichage : les cartes déjà ouvertes sont replacées telles quelles
function installerAutour(lieux){
  lieuxAffiches=lieux;
  const boutons=$('out').querySelectorAll('.voir-antennes');
  lieux.forEach((l,i)=>{
    const bouton=boutons[i], carte=bouton.parentElement, ouverte=cartes.get(cleLieu(l));
    let zone=carte.querySelector('.autour');
    if(ouverte&&!ouverte.zone.isConnected){zone.replaceWith(ouverte.zone);zone=ouverte.zone;bouton.hidden=true;}
    bouton.onclick=()=>{bouton.disabled=true;ouvrirCarte(l,zone).then(()=>{bouton.disabled=false;bouton.hidden=!zone.dataset.echec;});};
    lireNouveautes(l).then(n=>{carte.querySelector('.neuf').innerHTML=texteNouveautes(n);}).catch(()=>{});
  });
}

function fermerCartesAutour(){
  for(const c of cartes.values()){c.observateur.disconnect();c.plan.remove();}
  cartes.clear();
}
