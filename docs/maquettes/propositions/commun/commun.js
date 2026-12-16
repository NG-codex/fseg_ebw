/* Commun aux propositions 4, 5 et 6 : données d'exemple au format des contrats existants (packages/contrats),
   textes repris des catalogues fr.json et en.json, connexion interactive, barre du scénario. */
window.P = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ic = (n, c = '') => `<span class="ms ${c}" aria-hidden="true">${n}</span>`;
  const LOGOS = { fseg: '../../../apps/web/src/assets/logo-fseg.png', univ: '../../../apps/web/src/assets/logo-universite.jpeg' };
  const logos = (lang = 'fr') => `<span class="disque"><img src="${LOGOS.fseg}" alt="${lang === 'en' ? 'Faculty logo' : 'Logo de la faculté'}"></span>`
    + `<span class="disque"><img src="${LOGOS.univ}" alt="${lang === 'en' ? 'University logo' : "Logo de l'université"}"></span>`;

  // GET /etablissement/entete (public, EntetePublic) : valeurs du jeu fictif (apps/api/src/seed/semer.ts).
  const ENTETE = {
    nomUniversiteFr: "Université d'Ebolowa", nomUniversiteEn: 'University of Ebolowa',
    nomFaculteFr: 'Faculté des sciences économiques et de gestion', nomFaculteEn: 'Faculty of Economics and Management',
    sigleUniversite: 'UEB', sigleFaculte: 'FSEG',
    lignesEnteteFr: ['RÉPUBLIQUE DU CAMEROUN', 'Paix – Travail – Patrie', "UNIVERSITÉ D'EBOLOWA", 'FACULTÉ DES SCIENCES ÉCONOMIQUES ET DE GESTION'],
    lignesEnteteEn: ['REPUBLIC OF CAMEROON', 'Peace – Work – Fatherland', 'UNIVERSITY OF EBOLOWA', 'FACULTY OF ECONOMICS AND MANAGEMENT'],
  };
  const nomFac = (l) => (l === 'en' ? ENTETE.nomFaculteEn : ENTETE.nomFaculteFr);
  const nomUniv = (l) => (l === 'en' ? ENTETE.nomUniversiteEn : ENTETE.nomUniversiteFr);

  // Textes de e01 (fr.json, en.json). Seuls « envoi », « maj », « videI », « videM » et « deconnecte » seraient de nouvelles clés.
  const T = {
    fr: { titre: 'Connexion', invitation: 'Connectez-vous pour accéder à votre espace', identifiant: 'Identifiant', motDePasse: 'Mot de passe',
      oublie: 'Mot de passe oublié ?', aideOublie: "Adressez-vous à l'administrateur de l'application.", afficher: 'Afficher ou masquer le mot de passe',
      seConnecter: 'Se connecter', envoi: 'Connexion…', maj: 'La touche Majuscule est activée.', videI: 'Saisissez votre identifiant.', videM: 'Saisissez votre mot de passe.',
      identifiants: 'Identifiant ou mot de passe incorrect.', bloqueJusqua: (h) => `Compte temporairement bloqué après plusieurs essais. Réessayez après ${h}.`,
      bloqueBouton: (h) => `Bloqué jusqu'à ${h}`, inactif: "Ce compte est désactivé. Contactez l'administrateur.",
      sessionExpiree: 'Votre session a expiré. Reconnectez-vous.', deconnecte: 'Vous êtes déconnecté.', app: 'Gestion académique de la FSEG',
      mdp: { titre: 'Choisissez votre mot de passe', texte: 'Pour votre première connexion, vous devez choisir un nouveau mot de passe.', nouveau: 'Nouveau mot de passe',
        confirmation: 'Confirmation', regles: 'Règles du mot de passe', criteres: ['Au moins 10 caractères', 'Au moins une lettre', 'Au moins un chiffre', 'Les deux saisies identiques'],
        respecte: '(respecté)', nonRespecte: '(non respecté)', enregistrer: 'Enregistrer' } },
    en: { titre: 'Sign in', invitation: 'Sign in to access your workspace', identifiant: 'Username', motDePasse: 'Password',
      oublie: 'Forgot password?', aideOublie: 'Please contact the administrator of the application.', afficher: 'Show or hide the password',
      seConnecter: 'Sign in', envoi: 'Signing in…', maj: 'Caps Lock is on.', videI: 'Enter your username.', videM: 'Enter your password.',
      identifiants: 'Incorrect username or password.', bloqueJusqua: (h) => `Account temporarily locked after several attempts. Try again after ${h}.`,
      bloqueBouton: (h) => `Locked until ${h}`, inactif: 'This account is deactivated. Please contact the administrator.',
      sessionExpiree: 'Your session has expired. Please sign in again.', deconnecte: 'You are signed out.', app: 'FSEG academic management',
      mdp: { titre: 'Choose your password', texte: 'As this is your first sign-in, you must choose a new password.', nouveau: 'New password',
        confirmation: 'Confirm password', regles: 'Password rules', criteres: ['At least 10 characters', 'At least one letter', 'At least one digit', 'Both entries match'],
        respecte: '(met)', nonRespecte: '(not met)', enregistrer: 'Save' } },
  };

  // GET /moi et GET /tableau-de-bord (TableauDeBordSchema) : un compte au profil « Responsable des examens », données d'exemple.
  const MOI = { nom: 'MBARGA', prenoms: 'Hélène', initiales: 'HM', profil: 'Responsable des examens' };
  const TABLEAU = {
    utilisateur: { nom: 'MBARGA', prenoms: 'Hélène' },
    profils: [{ code: 'RE', libelle: 'Responsable des examens' }],
    annee: { id: 'a2026', libelle: '2026-2027' },
    cartes: [
      { code: 'EPREUVES_A_CONTROLER', compteur: 6, ecran: 'E-12', filtres: { session: 's1n' }, complements: {},
        details: [{ id: 'm1', code: 'ECO201', intitule: 'Microéconomie II', intituleEn: null, compteur: 2 }, { id: 'm2', code: 'ECO205', intitule: 'Statistique descriptive', intituleEn: null, compteur: 2 },
          { id: 'm3', code: 'GES203', intitule: 'Comptabilité de gestion', intituleEn: null, compteur: 1 }, { id: 'm4', code: 'DRT201', intitule: 'Droit des affaires', intituleEn: null, compteur: 1 }] },
      { code: 'NOTES_TD_A_VALIDER', compteur: 3, ecran: 'E-09', filtres: { session: 's1n' }, complements: {},
        details: [{ id: 'm5', code: 'ECO203', intitule: 'Macroéconomie II', intituleEn: null, compteur: 1 }, { id: 'm6', code: 'GES201', intitule: 'Marketing fondamental', intituleEn: null, compteur: 1 },
          { id: 'm7', code: 'ANG201', intitule: 'Anglais des affaires', intituleEn: null, compteur: 1 }] },
      { code: 'PROGRAMMES_A_VALIDER', compteur: 12, ecran: 'E-22', filtres: {}, complements: {}, details: [] },
      { code: 'ACQUIS_A_VALIDER', compteur: 2, ecran: 'E-22', filtres: {}, complements: {}, details: [] },
    ],
    sessions: [
      { id: 's1n', semestre: 1, type: 'NORMALE', etat: 'SAISIE', progression: 29 },
      { id: 's1r', semestre: 1, type: 'RATTRAPAGE', etat: 'OUVERTE', progression: 11 },
    ],
    indicateurs: { inscrits: 365, payantsS1: 306, payantsS2: 195 },
  };
  const CARTES = {
    EPREUVES_A_CONTROLER: ['épreuve à contrôler', 'épreuves à contrôler'],
    NOTES_TD_A_VALIDER: ['matière : notes de TD à valider', 'matières : notes de TD à valider'],
    PROGRAMMES_A_VALIDER: ['programme à valider', 'programmes à valider'],
    ACQUIS_A_VALIDER: ['acquis historique à valider', 'acquis historiques à valider'],
  };
  const UNITE_DETAIL = { EPREUVES_A_CONTROLER: ['épreuve', 'épreuves'] };
  const libelleCarte = (c) => CARTES[c.code][c.compteur > 1 ? 1 : 0];
  const ECRANS = { 'E-12': "Contrôle et levée d'anonymat", 'E-09': 'Notes de TD', 'E-22': 'Parcours' };
  const ETATS = { OUVERTE: 'Ouverte', SAISIE: 'Saisie', CONTROLEE: 'Contrôlée', ANONYMAT_LEVE: 'Anonymat levé', CALCULEE: 'Calculée', PV_PROVISOIRE: 'PV provisoire', DELIBEREE: 'Délibérée', PUBLIEE: 'Publiée', VERROUILLEE: 'Verrouillée' };
  const CYCLES = {
    NORMALE: ['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE', 'CALCULEE', 'PUBLIEE', 'VERROUILLEE'],
    RATTRAPAGE: ['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE', 'CALCULEE', 'PV_PROVISOIRE', 'DELIBEREE', 'PUBLIEE', 'VERROUILLEE'],
  };
  const TYPES = { NORMALE: 'Session normale', RATTRAPAGE: 'Session de rattrapage' };
  const nomSession = (s) => `${TYPES[s.type]}, semestre ${s.semestre}`;
  const rang = (s) => CYCLES[s.type].indexOf(s.etat);
  const pct = (a, b) => Math.round((a / b) * 100);
  const nf = (n) => n.toLocaleString('fr-FR');

  // Menu commun (apps/web/src/layout/menu.ts), filtré par les droits de ce compte : ni inscriptions, ni paramétrage, ni administration.
  const MENU = [
    { libelle: 'Tableau de bord', icone: 'dashboard', etape: 3 },
    { libelle: 'Étudiants', icone: 'group', etape: 4 },
    { libelle: 'Évaluations', icone: 'grading', enfants: ['Notes de TD', "Contrôle et levée d'anonymat"] },
    { libelle: 'Sessions et jury', icone: 'event_note' },
    { libelle: 'Résultats', icone: 'fact_check' },
    { libelle: 'Éditions', icone: 'print' },
  ];

  // GET /etudiants (LigneEtudiantSchema) : la colonne Paiement n'est servie qu'avec le droit F-14.
  const E = (matricule, noms, prenoms, sexe, age, niveau, formation, paye, secoursNonConfirme = false) =>
    ({ matricule, noms, prenoms, sexe, age, inscription: { niveau, formation }, paiement: { paye, total: 2 }, secoursNonConfirme });
  const ETUDIANTS = [
    E('25EM0142A', 'MBALLA', 'Ange Christelle', 'F', 21, 'L2', 'Économie', 2), E('24EM0087A', 'NGONO', 'Brigitte', 'F', 22, 'L3', 'Gestion', 2),
    E('26EM0011A', 'ESSOMBA', 'Paul Hervé', 'M', 19, 'L1', 'Économie', 0), E('25EM0219C', 'OWONA', 'Lydie', 'F', 26, 'M2', 'Économie', 2),
    E('26EM0034A', 'BELLO', 'Ibrahim', 'M', 20, 'L1', 'Gestion', 1), E('24EM0310A', 'FOUDA', 'Rodrigue', 'M', 23, 'L3', 'Économie', 0),
    E('25EM0076A', 'NDZANA', 'Merveille', 'F', 20, 'L2', 'Gestion', 2), E('26EM0005C', 'TCHAMBA', 'Alain', 'M', 24, 'M1', 'Économie', 1),
    E('26EM0127A', 'ABENA', 'Josiane', 'F', 18, 'L1', 'Gestion', 1, true), E('26EM0121A', 'NKOMBA', 'Rose', 'F', 19, 'L1', 'Économie', 1),
  ];
  function tableEtudiants(silhouette) {
    const tete = '<thead><tr><th>Matricule</th><th>Noms et prénoms</th><th>Sexe</th><th>Âge</th><th>Niveau et formation</th><th>Paiement</th><th><span class="sr">Remarque</span></th></tr></thead>';
    const corps = silhouette
      ? Array.from({ length: 9 }, (_, i) => `<tr>${[90, 200, 24, 30, 130, 80, 0].map((w) => `<td>${w ? `<span class="sq" style="height:12px;width:${Math.max(18, w - ((i * 13) % 30))}px"></span>` : ''}</td>`).join('')}</tr>`).join('')
      : ETUDIANTS.map((e) => `<tr tabindex="0"><td class="code">${e.matricule}</td><td><span class="nom-et">${e.noms}</span> ${e.prenoms}</td><td>${e.sexe}</td><td>${e.age}</td>
          <td>${e.inscription.niveau}, ${e.inscription.formation}</td>
          <td><span class="pay"><span>${'<i class="oui"></i>'.repeat(e.paiement.paye)}${'<i></i>'.repeat(e.paiement.total - e.paiement.paye)}</span>${e.paiement.paye} sur ${e.paiement.total}</span></td>
          <td>${e.secoursNonConfirme ? '<span class="badge b-or">Secours non confirmé</span>' : ''}</td></tr>`).join('');
    return `<table class="tab">${tete}<tbody class="${silhouette ? '' : 'arrive'}" ${silhouette ? 'aria-busy="true"' : ''}>${corps}</tbody></table>`;
  }

  /* ───── Connexion ───── */
  const etat = { lang: 'fr', essais: 0 };
  const msg = (genre, icone, texte, role = 'status') => `<div class="msg msg-${genre}" role="${role}">${ic(icone, 'plein')}<span>${texte}</span></div>`;
  const avis = (type, l) => (type === 'expiree' ? msg('att', 'schedule', T[l].sessionExpiree) : type === 'deconnecte' ? msg('info', 'check_circle', T[l].deconnecte) : '');
  const langues = (cls = '') => `<div class="langues ${cls}" role="group" aria-label="Langue / Language">
    <button type="button" data-lang="fr" lang="fr" aria-pressed="${etat.lang === 'fr'}">Français</button><button type="button" data-lang="en" lang="en" aria-pressed="${etat.lang === 'en'}">English</button></div>`;
  function formConnexion(type, { ligne = false } = {}) {
    const t = T[etat.lang];
    return `<form id="fConnexion" class="f-connexion${ligne ? ' en-ligne' : ''}" novalidate lang="${etat.lang}">
      <div id="bandeau" class="bandeau">${avis(type, etat.lang)}</div>
      <div class="champs">
        <div class="champ"><label for="ident">${t.identifiant}</label><div class="saisie" id="sIdent"><input id="ident" class="code" autocomplete="username" spellcheck="false"></div><p class="indice err" id="eIdent" hidden></p></div>
        <div class="champ"><label for="mdp">${t.motDePasse}</label><div class="saisie" id="sMdp"><input id="mdp" type="password" autocomplete="current-password">
          <button type="button" class="oeil" id="oeil" aria-label="${t.afficher}" aria-pressed="false">${ic('visibility')}</button></div>
          <p class="indice maj" id="maj" hidden>${ic('keyboard_capslock')}${t.maj}</p><p class="indice err" id="eMdp" hidden></p></div>
        <button type="submit" class="btn btn-plein btn-grand" id="envoyer"><span>${t.seConnecter}</span></button>
      </div>
      <div class="oubli"><button type="button" class="lien" id="oubli" aria-expanded="false">${t.oublie}</button><div class="aide" id="aide" hidden>${t.aideOublie}</div></div>
    </form>`;
  }
  function lierLangues(apres) { $$('[data-lang]').forEach((b) => b.addEventListener('click', () => { etat.lang = b.dataset.lang; apres(); })); }
  function lierConnexion({ ok, premier }) {
    const t = T[etat.lang];
    $('#oubli').addEventListener('click', (e) => { const a = $('#aide'); a.hidden = !a.hidden; e.currentTarget.setAttribute('aria-expanded', String(!a.hidden)); });
    $('#oeil').addEventListener('click', (e) => { const m = $('#mdp'); const v = m.type === 'password'; m.type = v ? 'text' : 'password'; e.currentTarget.setAttribute('aria-pressed', String(v)); e.currentTarget.innerHTML = ic(v ? 'visibility_off' : 'visibility'); });
    const maj = (e) => { if (e.getModifierState) $('#maj').hidden = !e.getModifierState('CapsLock'); };
    ['keydown', 'keyup'].forEach((ev) => $('#mdp').addEventListener(ev, maj));
    [['ident', 'sIdent', 'eIdent'], ['mdp', 'sMdp', 'eMdp']].forEach(([i, s, e]) => $('#' + i).addEventListener('input', () => {
      if (!$('#envoyer').disabled) $('#bandeau').innerHTML = ''; $('#' + s).classList.remove('faute'); $('#' + e).hidden = true; }));
    $('#fConnexion').addEventListener('submit', (e) => {
      e.preventDefault();
      const i = $('#ident').value.trim(), m = $('#mdp').value;
      if (!i) { $('#sIdent').classList.add('faute'); $('#eIdent').hidden = false; $('#eIdent').textContent = t.videI; }
      if (!m) { $('#sMdp').classList.add('faute'); $('#eMdp').hidden = false; $('#eMdp').textContent = t.videM; }
      if (!i || !m) { (i ? $('#mdp') : $('#ident')).focus(); return; }
      const b = $('#envoyer'); b.disabled = true; b.innerHTML = `<span class="roue"></span><span>${t.envoi}</span>`;
      plusTard(() => {
        if (m === 'essai') { etat.essais = 0; ok(); return; }
        if (m === 'premier') { etat.essais = 0; premier(); return; }
        const remettre = () => { b.disabled = false; b.innerHTML = `<span>${t.seConnecter}</span>`; $('#mdp').value = ''; $('#mdp').focus(); };
        if (m === 'inactif') { $('#bandeau').innerHTML = msg('err', 'person_off', t.inactif, 'alert'); remettre(); return; }
        etat.essais++;
        if (etat.essais >= 3) {
          etat.essais = 0;
          const h = new Date(Date.now() + 15 * 60000).toLocaleTimeString(etat.lang === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
          $('#bandeau').innerHTML = msg('err', 'lock_clock', t.bloqueJusqua(h), 'alert'); b.innerHTML = `${ic('lock_clock')}<span>${t.bloqueBouton(h)}</span>`; return;
        }
        $('#bandeau').innerHTML = msg('err', 'error', t.identifiants, 'alert'); remettre();
      }, 800);
    });
  }
  function formMotDePasse() {
    const t = T[etat.lang].mdp;
    return `<form id="fMdp" class="f-mdp" novalidate>
      <div class="champ"><label for="n1">${t.nouveau}</label><div class="saisie"><input id="n1" type="password" autocomplete="new-password"></div></div>
      <div class="champ"><label for="n2">${t.confirmation}</label><div class="saisie"><input id="n2" type="password" autocomplete="new-password"></div></div>
      <div class="regles"><p class="sr">${t.regles}</p><div class="jauge" id="jauge" aria-hidden="true"><span></span><span></span><span></span><span></span></div><ul class="criteres" id="criteres"></ul></div>
      <button type="submit" class="btn btn-plein btn-grand">${t.enregistrer}</button></form>`;
  }
  function lierMotDePasse(fin) {
    const t = T[etat.lang].mdp;
    const maj = () => {
      const n = $('#n1').value, c = $('#n2').value;
      const r = [n.length >= 10, /[A-Za-zÀ-ÿ]/.test(n), /\d/.test(n), n.length > 0 && n === c];
      $('#criteres').innerHTML = r.map((ok, i) => `<li class="${ok ? 'ok' : ''}">${ic(ok ? 'check_circle' : 'radio_button_unchecked', ok ? 'plein' : '')}${t.criteres[i]}<span class="sr"> ${ok ? t.respecte : t.nonRespecte}</span></li>`).join('');
      const nb = r.filter(Boolean).length;
      $$('#jauge span').forEach((s, i) => s.classList.toggle('ok', i < nb));
    };
    ['#n1', '#n2'].forEach((s) => $(s).addEventListener('input', maj)); maj();
    $('#fMdp').addEventListener('submit', (e) => { e.preventDefault(); fin(); });
  }

  /* ───── Scénario ───── */
  const PROPOSITIONS = [['parcours-v3.html', "v3 : le fil de l'année"], ['parcours-v4-toghu.html', 'v4 : Toghu'], ['parcours-v5-guichet.html', 'v5 : Guichet'], ['parcours-v6-cycle.html', 'v6 : Le cycle']];
  let courant = 0, minuteurs = [], ETAPES = [], CONF = {};
  const plusTard = (f, ms) => { minuteurs.push(setTimeout(f, ms)); };
  function mode(el, m, anime) {
    if (anime) { el.dataset.mode = m; return; }
    el.classList.add('sans-transition'); el.dataset.mode = m; void el.offsetWidth; requestAnimationFrame(() => el.classList.remove('sans-transition'));
  }
  function notes() {
    const e = ETAPES[courant];
    $('#notes').innerHTML = `<h2>${CONF.nom} : ${e.titre}</h2><h3>L'idée</h3><p>${e.idee}</p>${e.essai ? `<h3>Essayer</h3><p class="essai">${e.essai}</p>` : ''}
      <h3>Déjà dans le système</h3><ul>${e.utilise.map((u) => `<li>${u}</li>`).join('')}</ul><h3>Police</h3><p>${CONF.police}</p>`;
  }
  function aller(i, o = {}) {
    minuteurs.forEach(clearTimeout); minuteurs = [];
    courant = Math.max(0, Math.min(ETAPES.length - 1, i));
    const e = ETAPES[courant];
    $('#choix').value = courant; $('#resume').textContent = e.resume; notes();
    document.title = `${e.titre} — ${CONF.nom}`; history.replaceState(null, '', `#etape-${courant + 1}`);
    e.entrer(o);
  }
  function scenario(conf) {
    CONF = conf; ETAPES = conf.etapes;
    document.body.insertAdjacentHTML('beforeend', `<aside class="notes" id="notes" aria-label="Explications"></aside>
      <nav class="scenario" aria-label="Étapes de la proposition">
        <button type="button" id="prec" aria-label="Étape précédente">${ic('chevron_left')}</button>
        <select id="choix" aria-label="Aller à l'étape">${ETAPES.map((e, i) => `<option value="${i}">${i + 1} sur ${ETAPES.length} : ${e.titre}</option>`).join('')}</select>
        <button type="button" id="suiv" aria-label="Étape suivante">${ic('chevron_right')}</button>
        <span class="resume" id="resume"></span>
        <label>Proposition <select id="autre">${PROPOSITIONS.map(([f, n]) => `<option value="${f}" ${f === conf.fichier ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <button type="button" id="voirNotes" aria-expanded="false">${ic('info')}Explications</button></nav>`);
    $('#choix').addEventListener('change', () => aller(Number($('#choix').value), { direct: true }));
    $('#prec').addEventListener('click', () => aller(courant - 1, { direct: true }));
    $('#suiv').addEventListener('click', () => aller(courant + 1));
    $('#autre').addEventListener('change', (e) => { location.href = `${e.target.value}#etape-${courant + 1}`; });
    $('#voirNotes').addEventListener('click', (e) => { const n = $('#notes'); n.classList.toggle('ouvert'); e.currentTarget.setAttribute('aria-expanded', String(n.classList.contains('ouvert'))); });
    document.addEventListener('keydown', (e) => {
      if (e.target.closest('input, select, textarea')) return;
      if (e.key === 'ArrowRight') aller(courant + 1);
      if (e.key === 'ArrowLeft') aller(courant - 1, { direct: true });
    });
    const h = location.hash.match(/etape-(\d+)/);
    aller(h ? Number(h[1]) - 1 : 0, { direct: !!h });
  }

  return { $, $$, ic, logos, ENTETE, nomFac, nomUniv, T, MOI, TABLEAU, libelleCarte, UNITE_DETAIL, ECRANS, ETATS, CYCLES, TYPES, nomSession, rang, pct, nf,
    MENU, ETUDIANTS, tableEtudiants, etat, msg, avis, langues, formConnexion, lierLangues, lierConnexion, formMotDePasse, lierMotDePasse,
    plusTard, mode, aller, scenario, get courant() { return courant; } };
})();
