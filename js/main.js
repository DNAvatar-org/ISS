// File: js/main.js
// Desc: Point d'entrée : chargement des textures (seul asynchrone), puis boucle de rendu.
// Version 1.1.13
// - v1.1.13: ?vuesAuZoom (url.js appliquerVuesAuZoomURL), après provenance=CO2.
// - v1.1.12: endormie par la page hôte (hote.js, iss:dormir), la boucle ne dessine plus : sa dernière image reste.
// - v1.1.11: ?veille=<ms> (une page hôte qui garde la Terre en décor : le tamagoshi) — sans geste ni message depuis
//   VEILLE.repos, la Terre n'est redessinée que toutes les <ms> : le canevas garde sa dernière image, le processeur se
//   repose ; un geste, un message de l'hôte, un redimensionnement la réveillent aussitôt.
// - v1.1.10: ?pays= (appliquerPaysURL) ; niveau de zoom à chaque trame (majZoom).
// - v1.1.8: hors vue ISS, la lumière du Soleil ne suit plus la nuit ni l'éclipse du satellite.
// - v1.1.7: cônes d'axe de la Terre (terre.js) visibles en vue Terre seulement.
// - v1.1.6: en onglet, la Terre à l'écran est envoyée à la page hôte à chaque image (hote.js, 'iss:terre').
// - v1.1.5: (drapeaux, url.js) (url.js), appliquée en dernier (après la date, qui remet la vitesse à ×1).
// - v1.1.4: visées « soleil » / « lune » = horizon sous l'astre (horizon.js), repères du joystick seulement.
// Date: [October 22, 2026]
// Copyright 2026 DNAvatar.org - Arnaud Maignan
// Licensed under Apache License 2.0 with Commons Clause. See LICENSE.

const TEX = {};
const _pos = new THREE.Vector3();
let dernier = 0;

// La veille (?veille=<ms>) : periode entre deux images au repos (0 : pas de veille), repos (ms sans geste ni message avant
// de s'endormir), geste et image : les derniers instants (ms)
const VEILLE = { periode: URL_P.has('veille') ? Number(URL_P.get('veille')) : 0, repos: 4000, geste: 0, image: 0 };
for(const t of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'message', 'resize']){
  addEventListener(t, () => { VEILLE.geste = performance.now(); }, {capture: true, passive: true});
}

function redimensionner(){
  const w = innerWidth, h = innerHeight;
  document.documentElement.style.setProperty('--alt', h + 'px');   // hauteur visible : 100vh dépasse l'écran sur mobile (barre d'adresse)
  renderer.setSize(w, h);
  camExt.aspect = camIss.aspect = w/h;
  camExt.updateProjectionMatrix();
  decalerTerre();                                  // cadrage décalé pour la page hôte (hote.js) ; sinon centré
  poseDimensionner();
}

// Place tout selon ETAT.t.
function majScene(){
  majSats(ETAT.t);                                 // position et orientation de chaque satellite, anneaux compris
  orienterTerre();                                 // rotation réelle (temps sidéral de la date)
  majLune();
  TERRE.uLune.value.copy(LUNE.mesh.position);
  TERRE.uRS.value = ETAT.rSol;
  scene.updateMatrixWorld();

  // éclipses : part du Soleil cachée par la Lune vue de l'ISS, part cachée par la Terre vue de la Lune
  ETAT.ecl = 1 - partSoleil(OBS.groupe.position, LUNE.mesh.position, CFG.R_LUNE);
  ETAT.eclLune = eclipseLune();
  const nuit = enNuit(OBS.groupe.position);
  ETAT.nuitISS = nuit;
  const vueIss = ETAT.vue === 'iss';               // l'appareil est dans le satellite : sa nuit et ses éclipses ; sinon, au Soleil
  SOL.lumiere.intensity = vueIss && nuit ? 0 : 2.5*(1 - (vueIss ? ETAT.ecl : 0));
  majAtmo();                                       // exposition : luminescence la nuit, invisible au Soleil
  if(ETAT.montrer.trace) majTrace(OBS.groupe.position, ETAT.t);

  const iss = ETAT.vue === 'iss', m = ETAT.montrer;
  for(const sat of SATS){
    const dedans = iss && sat === OBS;             // caméra à l'intérieur : pas de modèle devant l'objectif
    sat.modele.visible = !dedans && AFFICHER_SATS; sat.marque.visible = !dedans && AFFICHER_SATS;
    sat.anneau.visible = m.orbite && AFFICHER_SATS;
  }
  TERRE.trace.visible = m.trace;
  TERRE.cones.visible = ETAT.vue === 'ext' && VUE_EXT.mode === 'terre';   // cônes d'axe : vue Terre
  REP.lignes.forEach(l => l.visible = m.reperes && !iss);
  REP.pastilles.forEach(p => p.visible = m.reperes && iss);
  // taille apparente constante quel que soit le zoom (sinon, à 2° de champ, la pastille déborde de l'écran)
  const kz = Math.tan(VUE_ISS.fov*DEG/2)/Math.tan(30*DEG);
  REP.pastilles.forEach(p => p.scale.set(1400*kz, 350*kz, 1));
  REP.lune.scale.set(1400*kz, 350*kz, 1);
  REP.lune.visible = m.reperes && iss;
  SOL.groupe.visible = true;

  majCamExt(); majCamIss(); majCone(); colorerSoleil();
  (ETAT.vue === 'iss' ? camIss : camExt).getWorldQuaternion(SOL.disque.quaternion);   // disque du Soleil parallèle à l'image (soleil.js)
  // Soleil et voûte à l'infini : posés relativement à l'observateur, quelle que soit la vue (aucune parallaxe).
  // Le Soleil réel est 390 fois plus loin que la Lune ; dessiné à distance fixe du centre, il semblait sur son orbite.
  SOL.groupe.position.copy(ETAT.vue === 'iss' ? OBS.groupe.position : camExt.position).addScaledVector(ETAT.S, CFG.SUN_D);
  const fLune = majEblouissement(ETAT.vue === 'iss' ? camIss : camExt);   // vu de la caméra qui dessine
  majCouronne(fLune);
  majCiel();
  // pastille « Lune » : direction vue de l'observateur (la parallaxe de ~1° depuis l'ISS est réelle)
  REP.lune.position.copy(LUNE.mesh.position).sub(CIEL.groupe.position).setLength(CFG.SKY_R*0.93).add(CIEL.groupe.position);
}

function dessiner(){
  renderer.render(scene, ETAT.vue === 'iss' ? camIss : camExt);
}

function boucle(ms){
  requestAnimationFrame(boucle);
  if(HOTE.dort) return;                            // endormie par la page hôte (hote.js) : sa dernière image reste
  // en veille : l'image d'avant reste à l'écran
  if(VEILLE.periode > 0 && !POSE.actif && ms - VEILLE.geste > VEILLE.repos && ms - VEILLE.image < VEILLE.periode) return;
  VEILLE.image = ms;
  const dtReel = Math.min(VEILLE.periode > 0 ? VEILLE.periode/1000 + 0.1 : 0.1, (ms - dernier)/1000); dernier = ms;
  majSoleilDate();
  const dtSim = ETAT.pause ? 0 : dtReel*ETAT.vitesse;

  if(POSE.actif && dtSim > 0){
    // plusieurs sous-images par trame, pour que les traînées soient continues
    const n = Math.min(80, Math.max(1, Math.ceil(dtSim/posePas())));
    for(let i=0;i<n && POSE.actif;i++){
      ETAT.t += dtSim/n; majScene(); dessiner(); poseAjouter();
    }
  }else{
    ETAT.t += dtSim; majScene(); dessiner();
  }
  // bornes 2000 – 2035 (dates.js) : le temps s'arrête au 31 déc. 2035 à 23:59:59 ; on ne descend pas sous le 1er janv. 2000
  if(jourDate() >= DATES.max){
    ETAT.t -= (jourDate() - DATES.max + 1/86400)*86400; ETAT.pause = true;
  }else if(jourDate() < DATES.min){
    ETAT.t += (DATES.min - jourDate())*86400; ETAT.pause = true;
  }
  if(TUILES_ACTIVES && ms - TUILES.derniere > GIBS.periode){ TUILES.derniere = ms; majTuiles(); }   // pas avec ?jour= (url.js)
  majBoutonRec(); majVisee(); majSelections(); majCurseurTheta(); majCurseurFocale(); majDateUI(); majJaugeVitesse(); dessinerJoystick(ms); majCalque(); majGeo(); majURL(ms); majHote(); majZoom();
}

function demarrer(){
  for(const t of [TEX.jour, TEX.nuit]){
    t.wrapS = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  }
  creerCiel();
  creerTerre(TEX);
  creerTuiles();
  ETAT.date0 = CFG.JOUR_REF;                       // jour du tweet ; t ≈ 0
  calculerSoleil(jourDate());
  creerSoleil();
  TEX.lune.anisotropy = 4;
  creerLune(TEX.lune);
  creerEblouissement(); creerCouronne();
  creerSats();
  OBS.groupe.add(camIss);
  creerCone();
  creerReperes();
  creerGeo();                                       // pays et coordonnées (geo.js)
  preparerFond(); creerJoystick();
  creerUI();
  creerSolveur(); creerEncart();                   // « Check Photo » (js/solveur/)
  choisirPreset('pole');
  const avisURL = appliquerSatURL();               // ?sat= (url.js) : avant t, qui dépend de l'observateur
  ETAT.t = tEntree(0) - 300;                       // cinq minutes avant l'entrée dans l'ombre
  avisURL.push(...appliquerVueURL());              // ?vue= : visée prédéfinie
  avisURL.push(...appliquerViseeURL());            // ?cap=&site= : visée libre (après vue=, prioritaire)
  avisURL.push(...appliquerFocaleURL());           // ?focale= (mm)
  avisURL.push(...appliquerDateURL());             // ?date=&heure= : date + heure → en pause
  if(URL_P.get('date') === null) allerAujourdhui(); // sans date : aujourd'hui, maintenant, en temps réel
  avisURL.push(...appliquerCamURL());              // ?cam= : vue extérieure (après la date : Lune du jour)
  avisURL.push(...appliquerMontrerURL());          // ?montrer=orbite,reperes,trace,cone
  avisURL.push(...appliquerLimbeURL());            // ?limbe=x,y;x,y;… : limbe de la prochaine photo (Check Photo)
  avisURL.push(...photoDeLURL());                  // ?photo= : une photo du catalogue (Check Photo)
  avisURL.push(...appliquerAtmURL());              // ?atm= : lue au chargement (url.js), avis ici
  appliquerOngletURL();                            // ?onglet : dans l'onglet d'une page hôte (ni signature ni ⛶)
  avisURL.push(...appliquerPaysURL());             // ?pays=false : une Terre sans frontières (geo.js)
  appliquerZenURL();                               // ?zen : plein écran au démarrage (fenêtres et signature masquées)
  avisURL.push(...appliquerModesURL());            // ?noISS_mode, ?fenetresHote, ?zoomEnchaine, ?vueBiais, ?atmGrossie, ?vitesse
  avisURL.push(...appliquerVuesAuZoomURL());       // ?vuesAuZoom : le zoom choisit la vue
  if(avisURL.length) avis(avisURL);
  addEventListener('resize', redimensionner); redimensionner();
  requestAnimationFrame(boucle);
}

// Chargement des cartes : jour (geoview) et nuit (steamNight), comme dans jpp/topology-v4.
const mgr = new THREE.LoadingManager();
mgr.onError = url => {
  erreurEl.hidden = false;
  erreurEl.appendChild(document.createTextNode('Texture illisible : ' + String(url).slice(0, 60)));
  throw new Error('Texture introuvable : ' + url);
};
mgr.onLoad = demarrer;
const chargeur = new THREE.TextureLoader(mgr);
TEX.jour = chargeur.load(CARTE_JOUR);   // CARTE_JOUR / CARTE_NUIT : url.js (?jour= / ?nuit=)
TEX.nuit = chargeur.load(CARTE_NUIT);
TEX.lune = chargeur.load(CARTES.lune);
