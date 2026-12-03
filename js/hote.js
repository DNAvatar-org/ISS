// File: js/hote.js
// Desc: Page en onglet (?onglet) : la Terre à l'écran — centre et rayon apparent, en px CSS de la page — et l'angle du
//       Soleil à l'écran, envoyés à la page hôte (message 'iss:terre') : elle pose son organigramme autour, son Soleil du
//       côté du vrai, et le suit quand on tourne la caméra (bilan radiatif CO2, onglets_graphe.js). En retour, la place
//       qu'elle demande à gauche de la Terre (iss:marges) : le centre de la Terre se pose là.
// Version 1.13.0
// - v1.13.0: vue Terre en repère équatorial (cameras.js) : point sous la caméra et visée accrochée au sol par dirVueExt /
//   poserVueExt ; aube au sol : vue remise à l'endroit avant de s'accrocher.
// - v1.12.0: visée accrochée au sol : vue à l'envers (passée par-dessus un pôle, entrees.js) gardée à l'envers (pas de demi-tour).
// - v1.11.0: message iss:dormir { oui } — la page hôte endort la Terre (la boucle ne dessine plus : le canevas garde sa
//   dernière image, un grab) le temps de faire tourner sa propre 3D (le tamagoshi : sa créature animée) ; oui false la
//   réveille.
// - v1.10.0: mode bilan radiatif (ETAT.zoomEnchaine) : un point d'horizon fixe à l'écran — le bord gauche de la Terre en vue
//   Terre, l'horizon sous le Soleil dans la caméra de l'ISS — sur lequel on zoome ; iss:terre porte la Terre de référence
//   (terreRef : au zoom ×1), autour de laquelle l'hôte pose son organigramme une fois pour toutes ; vitesse par vue (×1000
//   vue Terre, ×10 caméra de l'ISS).
// - v1.9.0: iss:viser : la vue reste accrochée au sol (aussi après un glisser), collée au lieu une fois arrivée ; colle.
// - v1.8.0: caméra de l'ISS : iss:terre porte l'horizon de la haute atmosphère à l'écran, en cercle, et son point sous le
//   Soleil (horizon { cx, cy, r, x, y }) — l'hôte en fait le cercle de son organigramme.
// - v1.7.0: message iss:viser { lat, lon } — la vue extérieure glisse vers un lieu et le suit (jusqu'à un glisser).
// - v1.6.0: message iss:centre { x, y } (fractions de la page) — l'hôte place le centre de la Terre, page en plein écran.
// - v1.5.0: iss:terre porte aussi le Soleil dessiné à l'écran (soleilEcran) et, en vue Terre–Lune, l'orbite de la Lune (orbite).
// - v1.4.1: seule la vue Terre est décalée ; la caméra du satellite reste centrée sur sa visée.
// - v1.4.0: la page hôte donne l'abscisse du centre de la Terre (iss:marges gauche), à gauche du milieu s'il le faut.
// - v1.3.0: iss:terre porte la vue ('ext' / 'iss') : en caméra de l'ISS, l'hôte cache son organigramme.
// - v1.2.0: message iss:cartes — la page hôte change cartes, atmosphère et côté nuit lumineux sans recharger (terre.js poserCartes).
// Date: [November 03, 2026]
// Copyright 2026 DNAvatar.org - Arnaud Maignan
// Licensed under Apache License 2.0 with Commons Clause. See LICENSE.

/* xTerre : abscisse du centre de la Terre à l'écran [px] — le milieu de l'image, ou la place que la page hôte demande à
   gauche de la Terre (message iss:marges, url.js) : plus à gauche ou plus à droite que le milieu. */
const HOTE = {cx:NaN, cy:NaN, r:NaN, soleil:NaN, vue:null, vueVitesse:null, vitesseTerre:1000, xTerre:() => canvas.clientWidth/2, yTerre:() => canvas.clientHeight/2,
              centre:new THREE.Vector3(), oeil:new THREE.Vector3(), sol:new THREE.Vector3(), dort:false};

/* Message générique de la page hôte { type: 'iss:dormir', oui } : endormie, la boucle (main.js) ne dessine plus — le canevas
   garde sa dernière image ; une seule 3D à la fois quand l'hôte anime la sienne. */
addEventListener('message', e => {
  if(!e.data || e.data.type !== 'iss:dormir') return;
  HOTE.dort = !!e.data.oui;
});

/* Vue Terre : centre de la Terre en HOTE.xTerre(), par décalage du cadrage (setViewOffset) ; projections, visées et clics le
   suivent. La caméra du satellite n'est jamais décalée : ses visées (nadir, horizon…) restent au centre de l'image. */
/* Mode bilan radiatif (ETAT.zoomEnchaine, à chaque trame : majHote) : HOTE.xTerre() est le centre de la Terre au zoom ×1
   (distance R_REF) ; le point d'horizon, à son rayon à gauche, ne bouge plus. Vue Terre : le bord gauche de la Terre y reste
   (le centre s'éloigne à droite quand on zoome) ; caméra de l'ISS : sa visée, l'horizon sous le Soleil, y est posée — on
   zoome sur lui. Vue Terre–Lune : le centre de la Terre en HOTE.xTerre(). */
const R_REF = 250;                                 // distance de la vue Terre au zoom ×1
const rayonEcran = (d, fov, h) => Math.tan(Math.asin(Math.min(1, CFG.R/d)))/Math.tan(fov*DEG/2)*h/2;   // rayon apparent [px]
const pointHorizon = () => ({x:HOTE.xTerre() - rayonEcran(R_REF, FOV_VUE_TERRE, canvas.clientHeight), y:HOTE.yTerre()});
function decalerTerre(){
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if(!ETAT.zoomEnchaine){ camExt.setViewOffset(w, h, w/2 - HOTE.xTerre(), h/2 - HOTE.yTerre(), w, h); return; }
  const p = pointHorizon();
  const xc = VUE_EXT.mode === 'lune' ? HOTE.xTerre() : p.x + rayonEcran(VUE_EXT.r, FOV_VUE_TERRE, h);
  camExt.setViewOffset(w, h, w/2 - xc, h/2 - p.y, w, h);
  camIss.setViewOffset(w, h, w/2 - p.x, h/2 - p.y, w, h);
}
/* Message générique de la page hôte { type: 'iss:centre', x, y } : le centre de la Terre à l'écran, en fractions de la
   page (0..1) — la page reste en plein écran, la Terre se pose où l'hôte a de la place (ex. DNA Tamagoshi : à droite
   de la créature). Gardé au redimensionnement (fractions). */
addEventListener('message', e => {
  if(!e.data || e.data.type !== 'iss:centre') return;
  HOTE.xTerre = () => e.data.x*canvas.clientWidth;
  HOTE.yTerre = () => e.data.y*canvas.clientHeight;
  decalerTerre();
});

/* Centre : projection de l'origine (la Terre) par la caméra qui dessine. Rayon apparent : demi-angle asin(R/d) sous lequel
   la caméra voit la Terre, rapporté au demi-champ vertical. Soleil : angle à l'écran [rad, y vers le bas] du point de la
   Terre tourné vers lui — projection de R le long de ETAT.S, depuis le centre. soleilEcran : le disque du Soleil tel qu'il
   est dessiné, {x, y} [px], ou null hors de l'image ou caché par la Terre. orbite (vue Terre–Lune) : l'orbite de la Lune à
   l'écran, deux demi-diamètres conjugués [px] depuis le centre — vers la Lune (a) et à 90° dans son plan (b) ; sinon null.
   Envoyé quand l'un d'eux bouge d'un demi-pixel (l'angle d'un centième de radian). */
const _he = new THREE.Vector3(), _hd = new THREE.Vector3(), _hp = new THREE.Vector3(), _hv = new THREE.Vector3();
function ecranDe(v, cam, w, h){ _hp.copy(v).project(cam); return {x:(_hp.x + 1)/2*w, y:(1 - _hp.y)/2*h, z:_hp.z}; }
function soleilAEcran(cam, w, h){
  const p = ecranDe(SOL.groupe.position, cam, w, h);
  if(p.z < -1 || p.z > 1 || p.x < 0 || p.x > w || p.y < 0 || p.y > h) return null;
  cam.getWorldPosition(_he);
  _hd.copy(SOL.groupe.position).sub(_he);
  const l = _hd.length(); _hd.divideScalar(l);
  const t = -_he.dot(_hd);                          // point de la visée le plus proche du centre de la Terre
  if(t > 0 && t < l && _hv.copy(_he).addScaledVector(_hd, t).length() < CFG.R) return null;
  return {x:p.x, y:p.y};
}
function orbiteAEcran(cam, w, h, cx, cy){
  const a = ecranDe(_hv.copy(ETAT.M).multiplyScalar(CFG.LUNE_D), cam, w, h);
  const b = ecranDe(_hv.crossVectors(ETAT.Mnord, ETAT.M).normalize().multiplyScalar(CFG.LUNE_D), cam, w, h);
  return {ax:a.x - cx, ay:a.y - cy, bx:b.x - cx, by:b.y - cy};
}
/* Message générique de la page hôte { type: 'iss:viser', lat, lon, colle } : la vue extérieure glisse vers ce lieu (colle :
   sans glisser) et le garde face à la caméra pendant que la Terre tourne ; un glisser à la main choisit un autre point du
   sol, gardé de même (la vue reste accrochée au sol). */
const VISEE_HOTE = {lat:NaN, lon:NaN, th:NaN, ph:NaN, actif:false};
const _vh = new THREE.Vector3();
addEventListener('message', e => {
  if(!e.data || e.data.type !== 'iss:viser') return;
  ETAT.vue = 'ext'; if(VUE_EXT.mode === 'lune') changerModeExt('terre');   // repère de la vue Terre (cameras.js) : pas de saut
  Object.assign(VISEE_HOTE, {lat:e.data.lat, lon:e.data.lon, th:VUE_EXT.th, ph:VUE_EXT.ph, actif:true, arrive:!!e.data.colle});
});
function suivreVisee(){
  if(ETAT.noISS_mode) majBoutonSol();
  if(!VISEE_HOTE.actif || ETAT.vue !== 'ext' || VUE_EXT.mode !== 'terre') return;
  if(VUE_EXT.th !== VISEE_HOTE.th || VUE_EXT.ph !== VISEE_HOTE.ph){
    if(ETAT.noISS_mode){ lacherLeSol(); majBoutonSol(); return; }   // un glissé rend la caméra fixe dans le ciel
    // glissé à la main : le lieu visé devient le point du sol sous la caméra — la vue reste accrochée au sol, la
    // rotation de la Terre ne l'emporte plus (de près, elle filait de quelques km par seconde)
    const g = geoDeLocal(TERRE.globe.worldToLocal(dirVueExt(_vh)));
    VISEE_HOTE.lat = g.lat; VISEE_HOTE.lon = g.lon; VISEE_HOTE.arrive = true;
  }
  TERRE.globe.localToWorld(vecGeo(VISEE_HOTE.lat, VISEE_HOTE.lon, 1, _vh)).normalize();
  const {th, ph} = anglesVueExt(_vh, true);        // vue passée par-dessus un pôle : gardée à l'envers (cameras.js)
  const dth = Math.atan2(Math.sin(th - VUE_EXT.th), Math.cos(th - VUE_EXT.th));
  // glisse vers le lieu (≈ 1 s) ; une fois arrivé, collé dessus (sans le retard du glissement)
  if(VISEE_HOTE.arrive || Math.abs(dth) + Math.abs(ph - VUE_EXT.ph) < 1e-3){ VISEE_HOTE.arrive = true; VUE_EXT.th = th; VUE_EXT.ph = ph; }
  else { VUE_EXT.th += dth*0.08; VUE_EXT.ph += (ph - VUE_EXT.ph)*0.08; }
  VISEE_HOTE.th = VUE_EXT.th; VISEE_HOTE.ph = VUE_EXT.ph;
}

/* noISS_mode : la caméra est fixe dans le ciel (la Terre tourne dessous) ou accrochée au sol d'un lieu (VISEE_HOTE : le Soleil
   tourne autour de la Terre, à 15°/h). Bouton 🔒 : bascule ; un glissé sur la Terre la rend fixe (suivreVisee). */
const pointSousLaCamera = () => geoDeLocal(TERRE.globe.worldToLocal(dirVueExt(_vh)));
const accrocherAuSol = g => Object.assign(VISEE_HOTE, {lat:g.lat, lon:g.lon, th:VUE_EXT.th, ph:VUE_EXT.ph, actif:true, arrive:true});
const lacherLeSol = () => { VISEE_HOTE.actif = false; ETAT.hautCamera = 0; };
const majBoutonSol = () => $('bCamSol').classList.toggle('on', VISEE_HOTE.actif);
function basculerCameraSol(){
  if(VISEE_HOTE.actif) lacherLeSol(); else accrocherAuSol(pointSousLaCamera());
  majBoutonSol();
}
/* Lever (lever = true) ou coucher de Soleil : la caméra s'accroche à un lieu de même longitude que celui sous elle, et l'heure saute
   — à la minute près, dans les 12 h autour de l'heure actuelle — à celle où le disque du Soleil touche le BORD APPARENT de la Terre,
   tel que le zoom le montre : de la caméra (distance r), le bord est à asin(R/r) de l'axe Terre ; le Soleil, à l'infini, y est caché
   derrière la Terre quand il est à plus de 180° − asin(R/r) de la direction de la caméra (≈ 165° de loin, 90° tout près du sol).
   Lever : il est juste caché (son bord touche le limbe) et en sort ; coucher : il est juste visible et va se cacher. De loin, un lieu
   trop loin de l'équateur du Soleil ne le voit jamais passer derrière le bord : la latitude du lieu est donc cherchée, la plus proche
   de l'actuelle. À GAUCHE de l'image si le sens de rotation le permet (la Terre tournant vers l'est, le Soleil se lève à gauche quand
   le pôle Sud est en haut), sinon du côté où il le fait. Le haut de la caméra devient l'axe de la Terre (±, choisi avec le côté), la latitude
   du lieu est choisie pour que le contact se fasse à mi-hauteur de l'image (bord gauche, pas bord haut) : le Soleil, à l'infini, court alors
   en ligne quasi HORIZONTALE (sa hauteur ne varie que de sa déclinaison et de son recul derrière la Terre). Un glissé ou 🔒 rend la caméra à son haut d'origine. */
const VITESSE_AUBE = 10;                           // ×10 : le Soleil franchit le limbe en quelques secondes
const PENALITE_DROITE = 5, PENALITE_LATITUDE = 0.001, POIDS_HAUTEUR = 1;   // préférence pour la gauche, pour l'équateur (à égalité), pour le contact à mi-hauteur
function aubeAuSol(lever){
  if(VUE_EXT.mode === 'lune') vueTerre();
  const g = pointSousLaCamera(), t0 = ETAT.t, N = 1441;
  const M = [], S = [], rSol = [];                 // la Terre (matrice) et le Soleil à chaque minute de t0 − 12 h à t0 + 12 h
  for(let i = 0; i <= N; i++){
    ETAT.t = t0 + (i - 720)*60; calculerSoleil(jourDate()); orienterTerre();
    TERRE.globe.updateWorldMatrix(true, false);
    M.push(TERRE.globe.matrixWorld.clone()); S.push(ETAT.S.clone()); rSol.push(ETAT.rSol);
  }
  const limbe = Math.PI - Math.asin(CFG.R/VUE_EXT.r);
  const lieu = new THREE.Vector3(), z = new THREE.Vector3(), u = new THREE.Vector3(), axe = new THREE.Vector3(0, 1, 0).transformDirection(M[0]);
  const angle = new Array(N + 1), gauche = {1: new Array(N + 1), '-1': new Array(N + 1)};
  let meilleur = {cout: Infinity};
  for(let lat = -89; lat <= 89; lat++){
    vecGeo(lat, g.lon, 1, lieu);
    for(let i = 0; i <= N; i++){
      z.copy(lieu).applyMatrix4(M[i]).normalize();
      angle[i] = Math.acos(S[i].dot(z));
      // la droite de la caméra est haut × z (haut = ± axe de la Terre) : le Soleil est à gauche si S · (haut × z) < 0
      const x = axe.y*z.z - axe.z*z.y, y = axe.z*z.x - axe.x*z.z, w = axe.x*z.y - axe.y*z.x, sd = S[i].x*x + S[i].y*y + S[i].z*w;
      gauche[1][i] = sd < 0; gauche[-1][i] = sd > 0;
    }
    for(const haut of [1, -1]) for(let i = 0; i < N; i++){
      if((angle[i + 1] < angle[i]) !== lever) continue;      // le Soleil sort (angle qui diminue) pour un lever, entre pour un coucher
      const ecart = Math.abs(angle[i] - (limbe + (lever ? 1 : -1)*rSol[i]))*180/Math.PI;
      if(ecart > 5) continue;                                // loin du contact : inutile d'aller plus loin
      // hauteur du Soleil à l'écran au contact (angle sous lequel la caméra le voit au-dessus du centre de la Terre) : 0 = sur le
      // diamètre horizontal, c'est-à-dire exactement sur le bord GAUCHE (ou droit) de la Terre, pas sur son bord haut ou bas
      z.copy(lieu).applyMatrix4(M[i]).normalize();
      u.copy(axe).multiplyScalar(haut); u.addScaledVector(z, -u.dot(z)).normalize();
      const y = Math.abs(Math.atan2(S[i].dot(u), -S[i].dot(z)))*180/Math.PI;
      const cout = ecart + y*POIDS_HAUTEUR + Math.abs(lat)*PENALITE_LATITUDE + (gauche[haut][i] ? 0 : PENALITE_DROITE) + Math.abs(i - 720)*1e-7;
      if(cout < meilleur.cout) meilleur = {cout, lat, i, haut};
    }
  }
  ETAT.t = t0 + (meilleur.i - 720)*60; majSoleilDate(); orienterTerre();
  ETAT.vitesse = VITESSE_AUBE; ETAT.pause = false; ETAT.hautCamera = meilleur.haut;
  // vue à l'endroit (même position, passée par-dessus un pôle : cos ph < 0) : son haut est alors celui que choisit hautCamera
  if(Math.cos(VUE_EXT.ph) < 0) Object.assign(VUE_EXT, {th:VUE_EXT.th + Math.PI, ph:Math.sign(VUE_EXT.ph)*Math.PI - VUE_EXT.ph});
  accrocherAuSol({lat:meilleur.lat, lon:g.lon}); majBoutonSol(); majBoutons();
}

/* Caméra de l'ISS : l'horizon de la haute atmosphère (HORIZON_ALT au-dessus du sol, le haut de la bande d'airglow qu'ajuste
   aussi Check Photo, solveur/limbe.js) à l'écran, en cercle { cx, cy, r } [px], et son point sous le Soleil { x, y }. Œil E
   (distance d) ; le limbe est le cercle de centre Ê·Rh²/d et de rayon Rh·√(1 − Rh²/d²), perpendiculaire à Ê ; D : le Soleil
   projeté dans son plan, T = Ê × D. Trois de ses points (sous le Soleil, et à ±20° autour) projetés → le cercle qui passe
   par eux. */
const HORIZON_ALT = 1;                             // [unités de CFG : 100 km]
const _hE = new THREE.Vector3(), _hD = new THREE.Vector3(), _hT = new THREE.Vector3(), _hP = new THREE.Vector3();
function horizonSoleilAEcran(cam, w, h){
  cam.getWorldPosition(_hE);
  const d = _hE.length(), Rh = CFG.R + HORIZON_ALT, centre = Rh*Rh/d, rho = Rh*Math.sqrt(1 - Rh*Rh/(d*d));
  _hE.divideScalar(d);
  _hD.copy(ETAT.S).addScaledVector(_hE, -ETAT.S.dot(_hE)).normalize();
  _hT.crossVectors(_hE, _hD);
  const ecran = (phi) => {
    _hP.copy(_hE).multiplyScalar(centre).addScaledVector(_hD, rho*Math.cos(phi)).addScaledVector(_hT, rho*Math.sin(phi)).project(cam);
    return {x:(_hP.x + 1)/2*w, y:(1 - _hP.y)/2*h};
  };
  const a = ecran(-20*DEG), b = ecran(0), c = ecran(20*DEG);
  // cercle par trois points
  const D2 = 2*(a.x*(b.y - c.y) + b.x*(c.y - a.y) + c.x*(a.y - b.y));
  const A = a.x*a.x + a.y*a.y, B = b.x*b.x + b.y*b.y, C = c.x*c.x + c.y*c.y;
  const cx = (A*(b.y - c.y) + B*(c.y - a.y) + C*(a.y - b.y))/D2, cy = (A*(c.x - b.x) + B*(a.x - c.x) + C*(b.x - a.x))/D2;
  return {cx, cy, r:Math.hypot(b.x - cx, b.y - cy), x:b.x, y:b.y};
}

let HOTE_DERNIER = '';
function majHote(){
  suivreVisee();
  if(!URL_P.has('onglet')) return;
  if(ETAT.zoomEnchaine) decalerTerre();            // le point d'horizon fixe suit le zoom
  // mode bilan radiatif : à chaque changement de vue, sa vitesse — ?vitesse (×1000 sans) vue Terre et Terre–Lune, ×10 caméra de l'ISS
  if(ETAT.zoomEnchaine && ETAT.vue !== HOTE.vueVitesse){ HOTE.vueVitesse = ETAT.vue; ETAT.vitesse = ETAT.vue === 'iss' ? 10 : HOTE.vitesseTerre; }
  const cam = ETAT.vue === 'iss' ? camIss : camExt;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  HOTE.centre.set(0, 0, 0).project(cam);
  cam.getWorldPosition(HOTE.oeil);
  const demiAngle = Math.asin(Math.min(1, CFG.R/HOTE.oeil.length()));
  const cx = (HOTE.centre.x + 1)/2*w, cy = (1 - HOTE.centre.y)/2*h;
  const r = Math.tan(demiAngle)/Math.tan(cam.fov*DEG/2)*h/2;
  HOTE.sol.copy(ETAT.S).multiplyScalar(CFG.R).project(cam);
  const soleil = Math.atan2((1 - HOTE.sol.y)/2*h - cy, (HOTE.sol.x + 1)/2*w - cx);
  const vue = ETAT.vue;                             // 'ext' (Terre vue de loin) ou 'iss' (caméra de l'ISS : l'organigramme sur l'horizon)
  const soleilEcran = soleilAEcran(cam, w, h);
  const orbite = vue === 'ext' && VUE_EXT.mode === 'lune' ? orbiteAEcran(cam, w, h, cx, cy) : null;
  const horizon = vue === 'iss' ? horizonSoleilAEcran(cam, w, h) : null;
  // la Terre au zoom ×1, sous le point d'horizon fixe : l'hôte y pose son organigramme, qui ne bouge plus avec le zoom
  const terreRef = {cx:HOTE.xTerre(), cy:HOTE.yTerre(), r:rayonEcran(R_REF, FOV_VUE_TERRE, h)};
  // signature au demi-pixel (angle au centième) : rien n'est envoyé tant qu'elle ne change pas
  const px = (v) => Math.round(2*v);
  const sig = [px(cx), px(cy), px(r), Math.round(100*soleil), vue, JSON.stringify(soleilEcran && [px(soleilEcran.x), px(soleilEcran.y)]),
               JSON.stringify(orbite && [px(orbite.ax), px(orbite.ay), px(orbite.bx), px(orbite.by)]),
               JSON.stringify(horizon && [px(horizon.cx), px(horizon.cy), px(horizon.r), px(horizon.x), px(horizon.y)]),
               px(terreRef.cx), px(terreRef.cy), px(terreRef.r)].join(' ');
  if(sig === HOTE_DERNIER) return;
  HOTE_DERNIER = sig;
  HOTE.cx = cx; HOTE.cy = cy; HOTE.r = r; HOTE.soleil = soleil; HOTE.vue = vue;
  window.parent.postMessage({type:'iss:terre', cx, cy, r, soleil, vue, soleilEcran, orbite, horizon, terreRef}, '*');
}

/* La page hôte change d'époque : nouvelles cartes, atmosphère, côté nuit lumineux, sans recharger la page (sa vue et son Soleil
   restent, donc l'organigramme posé autour aussi). */
addEventListener('message', e => {
  if(e.data.type !== 'iss:cartes') return;
  poserCartes(e.data);
  poserPays(e.data.pays);                          // une Terre d'avant les frontières : pas de pays (geo.js)
});
