#!/usr/bin/env node
/* Isara : intègre le CHANGELOG.md d'une appli dans data/apps.json.

   Utilisation :
     node scripts/integrer.mjs --changelog chemin/CHANGELOG.md --appli macroc
                               [--isara dossier-isara] [--source compte/depot]
                               [--fichier chemin/app.apk ...]

   Format attendu du CHANGELOG.md (le plus récent en haut) :

     # Macroc

     ## À venir
     ### 1.0
     - Une idée prévue pour la 1.0
     - Piste : une idée pas encore décidée

     ## 0.10 — 2026-12-08 — Lot 10
     ### Nouveautés
     - …
     ### Correctifs
     - …

   Règles de fusion :
   - chaque version du CHANGELOG remplace celle de même numéro dans Isara, ou s'ajoute en haut ;
   - les versions qu'Isara connaît déjà et qui ne sont pas dans le CHANGELOG sont gardées ;
   - la version actuelle de l'appli devient la première du CHANGELOG ;
   - la section « À venir », si elle existe, remplace la feuille de route ;
   - un fichier .apk/.aab va sur Android, .exe/.msi/.msix sur Windows ; l'ancien fichier
     de même type est retiré de telechargements/<appli>/ pour ne garder que le dernier.
   Aucune dépendance : Node 18 ou plus. */

import fs from 'node:fs';
import path from 'node:path';

/* ---------- Arguments ---------- */
const args = { fichier: [] };
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i].replace(/^--/, '');
  const v = process.argv[i + 1];
  if (v === undefined || v.startsWith('--')) { args[k] = true; continue; }
  if (k === 'fichier') args.fichier.push(v); else args[k] = v;
  i++;
}
const stop = msg => { console.error('Isara : ' + msg); process.exit(1); };
if (!args.changelog) stop('indique --changelog');
const racine = path.resolve(args.isara || '.');
const cheminJson = path.join(racine, 'data', 'apps.json');
if (!fs.existsSync(args.changelog)) stop(`CHANGELOG introuvable : ${args.changelog}`);
if (!fs.existsSync(cheminJson)) stop(`data/apps.json introuvable dans ${racine}`);

const sansAccents = s => String(s || '').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').normalize('NFD').replace(/\p{M}/gu, '');
const slug = s => sansAccents(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const appliId = slug(args.appli || '');
if (!appliId) stop('indique --appli (identifiant de l\'appli dans Isara)');

/* ---------- Lecture du CHANGELOG ---------- */
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dateFr = s => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) return String(s || '').trim();
  const j = +m[3];
  return `${j === 1 ? '1er' : j} ${MOIS[+m[2] - 1]} ${m[1]}`;
};
const propre = s => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\s+/g, ' ').trim();
const majuscule = s => s ? s[0].toLocaleUpperCase('fr') + s.slice(1) : s;
const estVersion = s => /^v?\d+(\.[\w-]+)*$/i.test(s.trim());

function lire(texte) {
  const res = { nom: '', versions: [], avenir: null };
  let courante = null, rubrique = 'nouveautes', cible = '', puce = null;
  const finPuce = () => { puce = null; };
  for (const brute of texte.replace(/\r/g, '').split('\n')) {
    const l = brute.replace(/\s+$/, '');
    let m;
    if ((m = /^#\s+(.+)$/.exec(l))) {
      res.nom = propre(m[1]).replace(/^(change ?log|journal des modifications|historique)\s*[—–:-]?\s*/i, '').replace(/\s*[—–:-]?\s*(change ?log|historique)$/i, '').trim();
      finPuce(); continue;
    }
    if ((m = /^##\s+(.+)$/.exec(l))) {
      finPuce();
      const h = propre(m[1]);
      if (/^(à venir|a venir|prévu|prochainement|unreleased|feuille de route)\b/i.test(h)) {
        res.avenir = res.avenir || []; courante = null; cible = ''; continue;
      }
      const parts = h.split(/\s+[—–-]\s+/);
      const num = parts[0].replace(/^\[|\]$/g, '').replace(/^v(?=\d)/i, '').trim();
      if (!estVersion(num)) { courante = null; continue; }
      const date = parts[1] && /\d/.test(parts[1]) ? dateFr(parts[1].replace(/^\[|\]$/g, '')) : '';
      const titre = parts.slice(date ? 2 : 1).join(' — ').trim();
      courante = { version: num, date, ...(titre ? { titre } : {}), nouveautes: [], correctifs: [] };
      res.versions.push(courante);
      rubrique = 'nouveautes';
      continue;
    }
    if ((m = /^###\s+(.+)$/.exec(l))) {
      finPuce();
      const h = propre(m[1]);
      if (courante) rubrique = /correct|fix|bug|répar/i.test(h) ? 'correctifs' : 'nouveautes';
      else if (res.avenir) cible = estVersion(h.replace(/^version\s+/i, '')) ? h.replace(/^version\s+/i, '').replace(/^v(?=\d)/i, '') : '';
      continue;
    }
    if ((m = /^\s?[-*+]\s+(.+)$/.exec(l))) {
      let t = propre(m[1]);
      if (courante) {
        let r = rubrique;
        if (/^(correctif|correction|fix)\s*:\s*/i.test(t)) { r = 'correctifs'; t = t.replace(/^\S+\s*:\s*/, ''); }
        else if (/^(nouveauté|ajout)\s*:\s*/i.test(t)) { r = 'nouveautes'; t = t.replace(/^\S+\s*:\s*/, ''); }
        t = majuscule(t);
        if (t) { courante[r].push(t); puce = { liste: courante[r], i: courante[r].length - 1 }; }
      } else if (res.avenir) {
        let statut = 'prévu';
        if (/^(piste|idée|idee)\s*:\s*/i.test(t)) { statut = 'piste'; t = t.replace(/^\S+\s*:\s*/, ''); }
        else if (/^en cours\s*:\s*/i.test(t)) { statut = 'en cours'; t = t.replace(/^en cours\s*:\s*/i, ''); }
        else if (/^fait\s*:\s*/i.test(t)) { statut = 'fait'; t = t.replace(/^fait\s*:\s*/i, ''); }
        t = majuscule(t);
        if (t) { res.avenir.push({ statut, titre: t, ...(cible ? { cible } : {}) }); puce = { liste: null, obj: res.avenir[res.avenir.length - 1] }; }
      }
      continue;
    }
    // ligne de suite d'une puce (indentée), y compris sous-puces
    if (puce && /^\s{2,}\S/.test(l)) {
      const t = propre(l.replace(/^\s*[-*+]\s+/, ''));
      if (puce.liste) puce.liste[puce.i] += (/^\s*[-*+]\s/.test(l) ? ' ; ' : ' ') + t;
      else puce.obj.titre += ' ' + t;
      continue;
    }
    if (!l.trim()) continue;
    finPuce();
  }
  return res;
}

const cl = lire(fs.readFileSync(args.changelog, 'utf8'));
if (!cl.versions.length) stop('aucune version trouvée dans le CHANGELOG (titres attendus : « ## 0.10 — 2026-12-08 »)');

/* ---------- Fusion dans apps.json ---------- */
const donnees = JSON.parse(fs.readFileSync(cheminJson, 'utf8'));
donnees.apps = Array.isArray(donnees.apps) ? donnees.apps : [];
/* Doublons : deux fiches pour la même appli (même nom, ou même dépôt source).
   On garde la première (celle créée à la main, avec son identifiant d'origine),
   on y verse les versions et téléchargements de l'autre, puis on supprime l'autre. */
const cle = v => String(v || '').trim().toLowerCase().replace(/^v(?=\d)/, '');
const memeSource = (a, b) => a.source && b.source && String(a.source).toLowerCase() === String(b.source).toLowerCase();
function fusionner(base, autre) {
  base.versions = Array.isArray(base.versions) ? base.versions : [];
  for (const v of [...(autre.versions || [])].reverse()) {
    const i = base.versions.findIndex(x => cle(x.version) === cle(v.version));
    if (i >= 0) base.versions[i] = { ...base.versions[i], ...v };
    else base.versions.unshift(v);
  }
  if (autre.source) { base.version = autre.version || base.version; base.source = autre.source; }
  for (const k of ['resume', 'ouvrir', 'remarque']) if (!base[k] && autre[k]) base[k] = autre[k];
  if ((autre.feuille_de_route || []).length && autre.source) base.feuille_de_route = autre.feuille_de_route;
  base.telechargements = Array.isArray(base.telechargements) ? base.telechargements : [];
  for (const t of autre.telechargements || []) {
    const x = base.telechargements.find(y => (y.plateforme || '').toLowerCase() === (t.plateforme || '').toLowerCase());
    if (!x) base.telechargements.push(t); else if (t.fichier) x.fichier = t.fichier;
  }
  base.plateformes = [...new Set([...(base.plateformes || []), ...(autre.plateformes || [])])];
}
let fusions = 0;
for (let i = 0; i < donnees.apps.length; i++) {
  for (let j = donnees.apps.length - 1; j > i; j--) {
    const a = donnees.apps[i], b = donnees.apps[j];
    if (slug(a.nom) === slug(b.nom) || memeSource(a, b)) {
      fusionner(a, b);
      donnees.apps.splice(j, 1);
      fusions++;
      console.log(`Isara : doublon fusionné, « ${b.nom} » (${b.id}) versé dans « ${a.nom} » (${a.id}).`);
    }
  }
}

// L'appli existe-t-elle déjà ? Par identifiant, par dépôt source, puis par nom.
const nomCl = slug(args.nom || cl.nom);
let app = donnees.apps.find(a => a.id === appliId)
  || (args.source && donnees.apps.find(a => memeSource(a, { source: args.source })))
  || donnees.apps.find(a => slug(a.nom) === appliId || (nomCl && slug(a.nom) === nomCl));
const nouvelle = !app;
if (!app) {
  const exe = /^[1-9]/.test(cl.versions[0].version);
  app = {
    id: appliId, nom: args.nom || cl.nom || appliId, couleur: '#164a5c', resume: '', type: exe ? 'exe' : 'pwa',
    plateformes: exe ? [] : ['PWA'], version: '', ouvrir: '', telechargements: [], remarque: '', versions: [], feuille_de_route: []
  };
  donnees.apps.push(app);
}
app.versions = Array.isArray(app.versions) ? app.versions : [];
const avant = JSON.stringify(app);

for (const v of [...cl.versions].reverse()) {
  const i = app.versions.findIndex(x => cle(x.version) === cle(v.version));
  if (i >= 0) {
    const ancien = app.versions[i];
    app.versions[i] = { ...v, date: v.date || ancien.date || '', ...(v.titre || ancien.titre ? { titre: v.titre || ancien.titre } : {}) };
  } else {
    app.versions.unshift(v);
  }
}
app.version = cl.versions[0].version;
if (cl.avenir) app.feuille_de_route = cl.avenir;
if (args.source) app.source = String(args.source);

/* ---------- Fichiers APK / EXE ---------- */
const plateformeDe = f => /\.(apk|aab)$/i.test(f) ? 'Android' : /\.(exe|msi|msix)$/i.test(f) ? 'Windows' : /\.(dmg|pkg)$/i.test(f) ? 'macOS' : /\.(appimage|deb|rpm)$/i.test(f) ? 'Linux' : '';
const nomFichier = s => sansAccents(s).replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+/, '') || 'fichier';
const copies = [];
for (const f of args.fichier) {
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { console.warn(`Isara : fichier ignoré (introuvable) : ${f}`); continue; }
  const taille = fs.statSync(f).size;
  if (taille > 95 * 1024 * 1024) { console.warn(`Isara : ${path.basename(f)} dépasse 95 Mo, ignoré (mets-le dans une Release GitHub et colle son lien dans Isara).`); continue; }
  const plateforme = plateformeDe(f);
  if (!plateforme) { console.warn(`Isara : type de fichier non reconnu, ignoré : ${f}`); continue; }
  const ext = path.extname(f).toLowerCase();
  const dossier = path.join(racine, 'telechargements', app.id);
  fs.mkdirSync(dossier, { recursive: true });
  const nom = nomFichier(path.basename(f));
  for (const vieux of fs.readdirSync(dossier)) {
    if (vieux !== nom && path.extname(vieux).toLowerCase() === ext) fs.rmSync(path.join(dossier, vieux));
  }
  const cible = path.join(dossier, nom);
  const identique = fs.existsSync(cible) && fs.readFileSync(cible).equals(fs.readFileSync(f));
  if (!identique) fs.copyFileSync(f, cible);
  const lien = `telechargements/${app.id}/${nom}`;
  app.telechargements = Array.isArray(app.telechargements) ? app.telechargements : [];
  const t = app.telechargements.find(x => (x.plateforme || '').toLowerCase() === plateforme.toLowerCase());
  if (t) t.fichier = lien; else app.telechargements.push({ plateforme, fichier: lien });
  if (!(app.plateformes || []).includes(plateforme)) app.plateformes = [...(app.plateformes || []).filter(p => p !== 'PWA' || app.type !== 'exe'), plateforme];
  if (!identique) copies.push(lien);
}

/* ---------- Écriture ---------- */
const change = nouvelle || fusions || copies.length || JSON.stringify(app) !== avant;
if (change) {
  donnees.maj = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  fs.writeFileSync(cheminJson, JSON.stringify(donnees, null, 2) + '\n');
}
const resume = `${app.nom} ${app.version}` + (copies.length ? ` + ${copies.length} fichier(s)` : '');
console.log(change ? `Isara : ${nouvelle ? 'nouvelle appli ' : ''}${resume} intégré (${cl.versions.length} version(s) lue(s)).` : `Isara : rien de nouveau pour ${app.nom}.`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `change=${change ? 'oui' : 'non'}\nresume=${resume.replace(/\n/g, ' ')}\n`);
