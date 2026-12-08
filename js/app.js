/* Isara : tableau de bord des applications.
   Lecture : data/apps.json du site.
   Édition : avec un jeton GitHub enregistré sur l'appareil, Isara lit et écrit directement
   dans le dépôt (data/apps.json et telechargements/), ce qui relance le déploiement. */
{
  const ISARA_VERSION = '0.4.1';
  const MAX_FICHIER = 95 * 1024 * 1024; // GitHub refuse les fichiers de plus de 100 Mo
  const API = 'https://api.github.com';

  /* ---------- Outils ---------- */
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const couleur = c => /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : '#164a5c';
  const lienOk = u => { u = String(u || '').trim(); return /^https:\/\//i.test(u) || (/^[\w./-]+$/.test(u) && !u.includes('..') && !u.startsWith('/')); };
  const TODO = '<span class="todo">à compléter</span>';
  const initiale = nom => esc(Array.from(String(nom || '?'))[0] || '?');
  const icone = (a, big) => lienOk(a.icone) && !/^https?:/i.test(a.icone)
    ? `<img class="ico img${big ? ' big' : ''}" src="${esc(a.icone)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ico${big ? ' big' : ''}',textContent:this.dataset.l}))" data-l="${initiale(a.nom)}">`
    : `<span class="ico${big ? ' big' : ''}" aria-hidden="true">${initiale(a.nom)}</span>`;
  const clone = o => JSON.parse(JSON.stringify(o));
  const sansAccents = s => String(s || '').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').normalize('NFD').replace(/\p{M}/gu, '');
  const slug = s => sansAccents(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const nomFichier = s => sansAccents(s || 'fichier').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+/, '') || 'fichier';
  const taille = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1024)) + ' Ko';
  const lignes = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  function toast(msg, erreur) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('bad', !!erreur);
    t.hidden = false;
    clearTimeout(toast.h);
    toast.h = setTimeout(() => { t.hidden = true; }, erreur ? 9000 : 5000);
  }

  /* ---------- État ---------- */
  let donnees = { maj: '', site: {}, apps: [] };
  let apps = [];
  let shaJson = '';              // version de data/apps.json lue dans le dépôt
  let filtre = ['tout', 'pc', 'mobile', 'web'].includes(lsGet('isara-filtre')) ? lsGet('isara-filtre') : 'tout';
  let brouillon = null;          // fiche en cours de modification
  let brouillonId = '';          // '' = nouvelle appli
  let enAttente = {};            // chemin -> File, envoyés à l'enregistrement
  let occupe = false;

  /* ---------- Connexion GitHub ---------- */
  function depotDevine() {
    const h = location.hostname, m = /^([\w-]+)\.github\.io$/i.exec(h);
    if (!m) return { proprio: '', depot: '' };
    const seg = location.pathname.split('/').filter(Boolean)[0];
    return { proprio: m[1], depot: seg && !seg.includes('.') ? seg : h };
  }
  function config() {
    let c = {};
    try { c = JSON.parse(lsGet('isara-github') || '{}') || {}; } catch (e) {}
    const d = depotDevine();
    return { jeton: c.jeton || '', proprio: c.proprio || d.proprio, depot: c.depot || d.depot, branche: c.branche || 'main' };
  }
  const edition = () => !!config().jeton;

  async function gh(chemin, opts = {}) {
    const c = config();
    const r = await fetch(API + chemin.replace('{depot}', `repos/${encodeURIComponent(c.proprio)}/${encodeURIComponent(c.depot)}`), {
      ...opts,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + c.jeton, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }
    });
    if (!r.ok) {
      let m = '';
      try { m = (await r.json()).message || ''; } catch (e) {}
      const err = new Error(m || ('Erreur ' + r.status));
      err.status = r.status;
      throw err;
    }
    return r.status === 204 ? null : r.json();
  }
  const messageErreur = e => e.status === 401 ? 'Jeton refusé : il est peut-être expiré. Va dans Réglages pour en coller un nouveau.'
    : e.status === 403 ? "Accès refusé : le jeton n'a pas le droit d'écrire (Contents : Read and write) sur ce dépôt."
    : e.status === 404 ? 'Dépôt ou branche introuvable : vérifie les Réglages.'
    : e.status === 409 || e.status === 422 ? 'Le dépôt a changé entre-temps. Recharge la page et refais la modification.'
    : (e.message === 'Failed to fetch' ? 'Pas de connexion internet.' : e.message);

  const versB64 = txt => { const b = new TextEncoder().encode(txt); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const depuisB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const fichierB64 = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => ko(new Error('Lecture du fichier impossible')); r.readAsDataURL(f); });

  async function lireDepot() {
    const c = config();
    const j = await gh(`/{depot}/contents/data/apps.json?ref=${encodeURIComponent(c.branche)}`);
    shaJson = j.sha;
    return JSON.parse(depuisB64(j.content));
  }

  // Un seul commit pour apps.json et les fichiers envoyés : un seul déploiement.
  async function enregistrer(nouvelles, message, progres) {
    const c = config();
    progres('Vérification du dépôt…');
    const actuel = await gh(`/{depot}/contents/data/apps.json?ref=${encodeURIComponent(c.branche)}`);
    if (shaJson && actuel.sha !== shaJson) { const e = new Error('conflit'); e.status = 409; throw e; }
    const ref = await gh(`/{depot}/git/ref/heads/${encodeURIComponent(c.branche)}`);
    const base = await gh(`/{depot}/git/commits/${ref.object.sha}`);
    const arbre = [];
    const texteJson = JSON.stringify(nouvelles);
    const chemins = Object.keys(enAttente).filter(p => texteJson.includes(JSON.stringify(p)));
    for (let i = 0; i < chemins.length; i++) {
      const f = enAttente[chemins[i]];
      progres(`Envoi de ${f.name} (${i + 1}/${chemins.length}, ${taille(f.size)})…`);
      const blob = await gh('/{depot}/git/blobs', { method: 'POST', body: JSON.stringify({ content: await fichierB64(f), encoding: 'base64' }) });
      arbre.push({ path: chemins[i], mode: '100644', type: 'blob', sha: blob.sha });
    }
    progres('Enregistrement des données…');
    const texte = JSON.stringify(nouvelles, null, 2) + '\n';
    const bj = await gh('/{depot}/git/blobs', { method: 'POST', body: JSON.stringify({ content: versB64(texte), encoding: 'base64' }) });
    arbre.push({ path: 'data/apps.json', mode: '100644', type: 'blob', sha: bj.sha });
    const t = await gh('/{depot}/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree: arbre }) });
    const cm = await gh('/{depot}/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [ref.object.sha] }) });
    await gh(`/{depot}/git/refs/heads/${encodeURIComponent(c.branche)}`, { method: 'PATCH', body: JSON.stringify({ sha: cm.sha }) });
    shaJson = bj.sha;
    enAttente = {};
  }

  async function sauver(nouvelles, message) {
    if (occupe) return false;
    occupe = true;
    const btns = document.querySelectorAll('[data-sauver]');
    btns.forEach(b => { b.disabled = true; });
    const st = $('#etat');
    try {
      nouvelles.maj = aujourdhui();
      await enregistrer(nouvelles, message, m => { if (st) st.textContent = m; });
      appliquer(nouvelles);
      toast('Enregistré. Le site public sera à jour dans 1 à 2 minutes.');
      return true;
    } catch (e) {
      toast(messageErreur(e), true);
      return false;
    } finally {
      occupe = false;
      btns.forEach(b => { b.disabled = false; });
      if (st) st.textContent = '';
    }
  }

  /* ---------- Lecture ---------- */
  function appliquer(d) {
    donnees = { maj: d.maj || '', site: d.site || {}, apps: Array.isArray(d.apps) ? d.apps : [] };
    apps = donnees.apps.filter(a => a && a.id && a.nom).map(a => ({ ...a, id: String(a.id), nom: String(a.nom) }));
    $('#titre').textContent = donnees.site.titre || 'Nos applications';
    const n = c => apps.filter(a => categories(a).includes(c)).length;
    const nbv = apps.reduce((t, a) => t + (a.versions || []).length, 0);
    $('#sum').innerHTML = `<b>${apps.length}</b> applis : <b>${n('pc')}</b> sur PC, <b>${n('mobile')}</b> sur mobile, <b>${n('web')}</b> sur le web · <b>${nbv}</b> versions publiées`;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(donnees.maj);
    $('#foot-txt').textContent = `Isara v${ISARA_VERSION}` + (m ? ` · données du ${new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : '');
    accueil();
    route();
  }

  async function charger() {
    if (edition()) {
      try { appliquer(await lireDepot()); return; }
      catch (e) { toast('Lecture du dépôt impossible : ' + messageErreur(e) + ' Affichage de la version publiée.', true); }
    }
    try {
      const r = await fetch('data/apps.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      appliquer(await r.json());
    } catch (e) {
      $('#sum').textContent = '';
      $('#list').innerHTML = '<div class="err">Impossible de lire data/apps.json. Vérifie la connexion, ou que le fichier JSON est valide.</div>';
    }
  }

  /* ---------- Accueil ---------- */
  const tuile = a => {
    const d = (a.versions || [])[0];
    return `<a class="app" href="#${esc(a.id)}" style="--c:${couleur(a.couleur)}">
      ${icone(a)}
      <span><span class="nm">${esc(a.nom)}</span><br>
        <span class="pill">v${esc(a.version || '?')}</span>
        <span class="meta">${d && d.date ? esc(d.date) : (a.type === 'exe' ? 'à installer' : 'PWA')}</span></span>
    </a>`;
  };

  /* Catégories : une appli PC + Android (Scribis) est dans les deux, mais comptée une fois. */
  function categories(a) {
    const txt = [...(a.plateformes || []), ...(a.telechargements || []).map(t => `${t.plateforme || ''} ${t.fichier || ''}`)].join(' ').toLowerCase();
    const c = [];
    if (/windows|\bpc\b|macos|linux|\.exe\b|\.msi|\.msix|\.dmg/.test(txt)) c.push('pc');
    if (/android|\bios\b|iphone|\.apk|\.aab/.test(txt)) c.push('mobile');
    if (a.type !== 'exe' || /\bpwa\b|\bweb\b/.test(txt)) c.push('web');
    if (!c.length) c.push('pc');
    return c;
  }

  function accueil() {
    const q = $('#q').value.trim().toLowerCase();
    const s = donnees.site || {};
    const sel = apps.filter(a => a.nom.toLowerCase().includes(q) || String(a.resume || '').toLowerCase().includes(q));
    const groupes = [['pc', s.groupe_pc || 'Logiciels PC'], ['mobile', s.groupe_mobile || 'Applications mobiles'], ['web', s.groupe_pwa || 'Applications web']]
      .filter(([c]) => filtre === 'tout' || filtre === c);
    const html = groupes.map(([c, titre]) => {
      const xs = sel.filter(a => categories(a).includes(c));
      return xs.length ? `<h2 class="grp">${esc(titre)}</h2><div class="grid">${xs.map(tuile).join('')}</div>` : '';
    }).join('');
    $('#list').innerHTML = html || '<div class="empty">Aucune appli ne correspond.</div>';
    document.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === filtre));
    const ed = edition();
    $('#outils').hidden = !ed;
    $('#lien-reglages').textContent = ed ? 'Réglages' : 'Modifier le site';
  }

  /* ---------- Fiche ---------- */
  const extension = t => { const m = /\.(\w{2,8})(?:$|\?)/.exec(String(t.fichier || '')); return m ? m[1].toUpperCase() : /android/i.test(t.plateforme) ? 'APK' : /windows/i.test(t.plateforme) ? 'EXE' : 'fichier'; };
  function boutons(a) {
    const out = [];
    if (a.type !== 'exe' || a.ouvrir) {
      out.push(lienOk(a.ouvrir)
        ? `<a class="btn" href="${esc(a.ouvrir)}" target="_blank" rel="noopener">Ouvrir l'appli <small>↗</small></a>`
        : `<span class="btn off">Lien de l'appli : ${TODO}</span>`);
    }
    for (const t of a.telechargements || []) {
      const ext = extension(t);
      out.push(lienOk(t.fichier)
        ? `<a class="btn" href="${esc(t.fichier)}" ${/^https:/i.test(t.fichier) ? 'target="_blank" rel="noopener"' : 'download'}>Télécharger pour ${esc(t.plateforme || '?')} <small>${esc(ext)}</small></a>`
        : `<span class="btn off">${esc(t.plateforme || '?')} (${esc(ext)}) : fichier à ajouter</span>`);
    }
    return out.join('');
  }

  const liste = (titre, xs) => xs && xs.length ? `<h3>${titre}</h3><ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  function version(v, i) {
    const corps = liste('Nouveautés', v.nouveautes) + liste('Correctifs', v.correctifs);
    return `<details class="v${i === 0 ? ' last' : ''}"${i === 0 ? ' open' : ''}>
      <summary><span class="num">${esc(v.version)}</span><span class="tt">${esc(v.titre || '')}${i === 0 ? '<span class="tag">actuelle</span>' : ''}</span><span class="when">${esc(v.date || '')}</span></summary>
      <div class="body">${corps || '<p class="todo">Notes à compléter</p>'}</div>
    </details>`;
  }
  const statut = s => { const k = String(s || 'piste').toLowerCase(); return `<span class="st ${k === 'prévu' || k === 'en cours' ? 'prevu' : k === 'fait' ? 'fait' : ''}">${esc(k)}</span>`; };

  function fiche(a) {
    const V = a.versions || [], R = a.feuille_de_route || [];
    const el = $('#vue-fiche');
    el.style.setProperty('--c', couleur(a.couleur));
    el.innerHTML = `
      <div class="nav"><a class="back" href="#">← Toutes les applis</a>${edition() ? `<a class="edit" href="#modifier:${esc(a.id)}">Modifier</a>` : ''}</div>
      <div class="hd">
        ${icone(a, true)}
        <div><h1>${esc(a.nom)}</h1><div class="meta">${esc((a.plateformes || []).join(' · '))}</div></div>
      </div>
      <p class="lead">${a.resume ? esc(a.resume) : 'Description ' + TODO}</p>
      <div class="cols">
        <div class="box info">
          <dl class="facts">
            <div><dt>Version</dt><dd>${esc(a.version || '?')}</dd></div>
            <div><dt>Dernière sortie</dt><dd>${V[0] && V[0].date ? esc(V[0].date) : TODO}</dd></div>
          </dl>
          <div class="dl">${boutons(a)}</div>
          ${a.remarque ? `<p class="note">${esc(a.remarque)}</p>` : ''}
          ${source(a)}
        </div>
        <section class="hist">
          <h2 class="h2">Historique des versions</h2>
          ${V.length ? `<div class="vers">${V.map(version).join('')}</div>` : `<div class="empty">Aucune note de version pour l'instant. ${TODO}</div>`}
        </section>
        <div class="box rmb">
          <h2>Feuille de route</h2>
          ${R.length ? `<ul class="rm">${R.map(r => `<li>${statut(r.statut)}<span>${esc(r.titre)}${r.cible ? ` <span class="meta">(v${esc(r.cible)})</span>` : ''}</span></li>`).join('')}</ul>` : `<div class="empty">Feuille de route ${TODO}</div>`}
        </div>
      </div>`;
  }

  const source = a => /^[\w.-]+\/[\w.-]+$/.test(String(a.source || ''))
    ? `<p class="auto">Mise à jour automatique depuis le CHANGELOG.md de <a href="https://github.com/${esc(a.source)}" target="_blank" rel="noopener">${esc(a.source)}</a></p>` : '';

  /* ---------- Éditeur d'une fiche ---------- */
  const champ = (label, k, val, opts = {}) => `<label class="f${opts.large ? ' large' : ''}"><span>${label}</span>${
    opts.zone ? `<textarea data-k="${k}" rows="${opts.rows || 3}" placeholder="${esc(opts.ph || '')}">${esc(val)}</textarea>`
    : opts.choix ? `<select data-k="${k}">${opts.choix.map(([v, l]) => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
    : `<input data-k="${k}" type="${opts.type || 'text'}" value="${esc(val)}" placeholder="${esc(opts.ph || '')}"${opts.ro ? ' readonly' : ''}${opts.type === 'url' ? ' inputmode="url" autocapitalize="off"' : ''}>`}</label>`;

  let apercuUrl = '';
  function apercu(a) {
    const f = enAttente[a.icone];
    if (apercuUrl) { URL.revokeObjectURL(apercuUrl); apercuUrl = ''; }
    if (f) { apercuUrl = URL.createObjectURL(f); return `<img class="ico big img" src="${apercuUrl}" alt="Aperçu du logo">`; }
    return icone(a, true);
  }

  function editeur() {
    const a = brouillon, nouv = !brouillonId;
    const el = $('#vue-edit');
    el.style.setProperty('--c', couleur(a.couleur));
    const T = a.telechargements, V = a.versions, R = a.feuille_de_route;
    const c = config();
    const releases = c.proprio && c.depot ? `https://github.com/${encodeURIComponent(c.proprio)}/${encodeURIComponent(c.depot)}/releases/new` : '';
    const retour = nouv ? '#' : '#' + esc(brouillonId);
    el.innerHTML = `
      <div class="nav"><a class="back" href="${retour}">← ${nouv ? 'Accueil' : 'Retour à la fiche'}</a></div>
      <h1 class="eh">${nouv ? 'Nouvelle appli' : 'Modifier ' + esc(a.nom)}</h1>
      ${a.source ? `<p class="auto">Cette appli est mise à jour automatiquement depuis son CHANGELOG.md : une version modifiée ici sera remplacée à la prochaine publication si elle figure dans le CHANGELOG.</p>` : ''}

      <fieldset class="box"><legend>Fiche</legend>
        <div class="fg">
          ${champ('Nom', 'nom', a.nom)}
          ${champ('Identifiant (adresse #…)', 'id', a.id, { ro: !nouv, ph: 'calculé depuis le nom' })}
          ${champ('Type', 'type', a.type || 'pwa', { choix: [['pwa', 'PWA (0.x)'], ['exe', 'À installer : APK / EXE (1.x)']] })}
          ${champ('Version actuelle', 'version', a.version, { ph: '0.1' })}
          ${champ('Plateformes (séparées par des virgules)', 'plateformes', (a.plateformes || []).join(', '), { ph: 'Windows, Android' })}
          <label class="f"><span>Couleur</span><input data-k="couleur" type="color" value="${esc(couleur(a.couleur))}"></label>
          <div class="f large"><span>Logo</span>
            <div class="logo">
              ${apercu(a)}
              <div class="acts">
                <label class="mini file">${a.icone ? 'Changer le logo' : 'Ajouter un logo'}<input type="file" data-logo="1" accept="image/png,image/jpeg,image/webp"></label>
                ${a.icone ? '<button type="button" class="mini del" data-logo-del="1">Retirer</button>' : ''}
              </div>
            </div>
            <span class="hint">Image carrée, PNG de préférence, 1 Mo au plus. Un logo ajouté ici n'est jamais remplacé par la publication automatique.</span>
          </div>
          ${champ('Résumé', 'resume', a.resume, { zone: true, large: true, rows: 2 })}
          ${champ("Lien pour ouvrir l'appli (PWA)", 'ouvrir', a.ouvrir, { type: 'url', large: true, ph: 'https://…' })}
          ${champ('Remarque', 'remarque', a.remarque, { zone: true, large: true, rows: 2 })}
        </div>
      </fieldset>

      <fieldset class="box"><legend>Téléchargements (APK, EXE…)</legend>
        ${T.map((t, i) => {
          const f = enAttente[t.fichier];
          return `<div class="row">
            <div class="fg">
              ${champ('Plateforme', `telechargements.${i}.plateforme`, t.plateforme, { ph: 'Android' })}
              ${champ('Fichier ou lien', `telechargements.${i}.fichier`, t.fichier, { ph: 'https://… ou envoie un fichier' })}
            </div>
            ${f ? `<p class="pend">Sera envoyé à l'enregistrement : ${esc(f.name)} (${taille(f.size)})</p>` : ''}
            <div class="acts">
              <label class="mini file">Choisir un fichier<input type="file" data-up="${i}" accept=".apk,.aab,.exe,.msi,.msix,.zip"></label>
              <button type="button" class="mini del" data-del="telechargements.${i}">Retirer</button>
            </div>
          </div>`;
        }).join('') || '<p class="hint">Aucun téléchargement.</p>'}
        <button type="button" class="add" data-add="telechargements">+ Ajouter une plateforme</button>
        <p class="hint">Jusqu'à 95 Mo, le fichier est envoyé dans le dépôt quand tu enregistres. Au-delà, ${releases ? `<a href="${releases}" target="_blank" rel="noopener">crée une Release GitHub</a>` : 'crée une Release GitHub'}, glisse le fichier dedans, puis colle ici le lien du fichier publié.</p>
      </fieldset>

      <fieldset class="box"><legend>Historique des versions</legend>
        <button type="button" class="add" data-add="versions">+ Nouvelle version (en haut)</button>
        ${V.map((v, i) => `<details class="row ver"${i === 0 ? ' open' : ''}>
          <summary><b>${esc(v.version || 'Sans numéro')}</b> <span class="meta">${esc(v.date || '')}</span></summary>
          <div class="fg">
            ${champ('Numéro', `versions.${i}.version`, v.version, { ph: '0.10' })}
            ${champ('Date', `versions.${i}.date`, v.date, { ph: '8 déc. 2026' })}
            ${champ('Titre (facultatif)', `versions.${i}.titre`, v.titre, { large: true, ph: 'Lot 10' })}
            ${champ('Nouveautés (une par ligne)', `versions.${i}.nouveautes`, (v.nouveautes || []).join('\n'), { zone: true, large: true, rows: 4 })}
            ${champ('Correctifs (un par ligne)', `versions.${i}.correctifs`, (v.correctifs || []).join('\n'), { zone: true, large: true, rows: 3 })}
          </div>
          <div class="acts">
            <button type="button" class="mini" data-monter="versions.${i}"${i === 0 ? ' disabled' : ''}>Monter</button>
            <button type="button" class="mini" data-descendre="versions.${i}"${i === V.length - 1 ? ' disabled' : ''}>Descendre</button>
            <button type="button" class="mini del" data-del="versions.${i}">Supprimer</button>
          </div>
        </details>`).join('')}
      </fieldset>

      <fieldset class="box"><legend>Feuille de route</legend>
        ${R.map((r, i) => `<div class="row">
          <div class="fg">
            ${champ('Statut', `feuille_de_route.${i}.statut`, r.statut || 'piste', { choix: [['piste', 'Piste'], ['prévu', 'Prévu'], ['en cours', 'En cours'], ['fait', 'Fait']] })}
            ${champ('Version visée', `feuille_de_route.${i}.cible`, r.cible, { ph: '1.5' })}
            ${champ('Description', `feuille_de_route.${i}.titre`, r.titre, { zone: true, large: true, rows: 2 })}
          </div>
          <div class="acts">
            <button type="button" class="mini" data-monter="feuille_de_route.${i}"${i === 0 ? ' disabled' : ''}>Monter</button>
            <button type="button" class="mini del" data-del="feuille_de_route.${i}">Supprimer</button>
          </div>
        </div>`).join('') || '<p class="hint">Aucune étape.</p>'}
        <button type="button" class="add" data-add="feuille_de_route">+ Ajouter une étape</button>
      </fieldset>

      ${nouv ? '' : `<div class="danger"><button type="button" class="mini del" id="suppr">Supprimer cette appli</button><span id="suppr-ok" hidden> Sûr ? <button type="button" class="mini del" id="suppr-oui" data-sauver>Oui, supprimer</button></span></div>`}

      <div class="savebar"><span id="etat" class="meta" aria-live="polite"></span><a class="ghost" href="${retour}" id="annuler">Annuler</a><button type="button" class="primary" id="sauver" data-sauver>Enregistrer</button></div>`;
  }

  function poser(chemin, val) {
    const p = chemin.split('.');
    let o = brouillon;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    const k = p[p.length - 1];
    if (k === 'nouveautes' || k === 'correctifs') val = lignes(val);
    if (k === 'plateformes') val = val.split(',').map(x => x.trim()).filter(Boolean);
    o[k] = val;
  }
  const lire = chemin => chemin.split('.').reduce((o, k) => o && o[k], brouillon);

  $('#vue-edit').addEventListener('input', e => {
    const k = e.target.dataset.k;
    if (!k || !brouillon) return;
    poser(k, e.target.value);
    if (k === 'couleur') $('#vue-edit').style.setProperty('--c', couleur(e.target.value));
  });
  $('#vue-edit').addEventListener('change', e => {
    if (e.target.dataset.logo && brouillon) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const ext = /png$/i.test(f.type) ? 'png' : /jpe?g$/i.test(f.type) ? 'jpg' : /webp$/i.test(f.type) ? 'webp' : '';
      if (!ext) { toast('Choisis une image PNG, JPEG ou WebP.', true); e.target.value = ''; return; }
      if (f.size > 1024 * 1024) { toast(`${f.name} fait ${taille(f.size)} : 1 Mo au plus pour un logo.`, true); e.target.value = ''; return; }
      if (enAttente[brouillon.icone]) delete enAttente[brouillon.icone];
      brouillon.icone = `icons/apps/${brouillon.id || slug(brouillon.nom) || 'appli'}-perso.${ext}`;
      enAttente[brouillon.icone] = f;
      editeur();
      return;
    }
    const i = e.target.dataset.up;
    if (i == null || !brouillon) return;
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (f.size > MAX_FICHIER) { toast(`${f.name} fait ${taille(f.size)} : trop lourd pour le dépôt (95 Mo max). Mets-le dans une Release GitHub et colle son lien.`, true); e.target.value = ''; return; }
    const id = brouillon.id || slug(brouillon.nom) || 'appli';
    const chemin = `telechargements/${id}/${nomFichier(f.name)}`;
    const t = brouillon.telechargements[+i];
    if (t.fichier && enAttente[t.fichier]) delete enAttente[t.fichier];
    t.fichier = chemin;
    if (!t.plateforme) t.plateforme = /\.(apk|aab)$/i.test(f.name) ? 'Android' : /\.(exe|msi|msix)$/i.test(f.name) ? 'Windows' : '';
    enAttente[chemin] = f;
    editeur();
  });
  $('#vue-edit').addEventListener('click', async e => {
    if (e.target.id === 'annuler') { brouillon = null; enAttente = {}; return; }
    const b = e.target.closest('button');
    if (!b || !brouillon) return;
    const d = b.dataset;
    if (d.logoDel) { if (enAttente[brouillon.icone]) delete enAttente[brouillon.icone]; brouillon.icone = ''; editeur(); return; }
    if (d.add) {
      const L = brouillon[d.add];
      if (d.add === 'versions') L.unshift({ version: '', date: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }), titre: '', nouveautes: [], correctifs: [] });
      else if (d.add === 'telechargements') L.push({ plateforme: '', fichier: '' });
      else L.push({ statut: 'prévu', cible: '', titre: '' });
      editeur();
    } else if (d.del || d.monter || d.descendre) {
      const ch = d.del || d.monter || d.descendre;
      const cut = ch.lastIndexOf('.');
      const L = lire(ch.slice(0, cut)), idx = +ch.slice(cut + 1);
      if (d.del) { const [x] = L.splice(idx, 1); if (x && x.fichier) delete enAttente[x.fichier]; }
      else { const j = d.monter ? idx - 1 : idx + 1; if (j >= 0 && j < L.length) [L[idx], L[j]] = [L[j], L[idx]]; }
      editeur();
    } else if (b.id === 'suppr') {
      $('#suppr-ok').hidden = false;
    } else if (b.id === 'suppr-oui') {
      const nouvelles = clone(donnees);
      nouvelles.apps = nouvelles.apps.filter(x => x.id !== brouillonId);
      const nom = brouillon.nom;
      if (await sauver(nouvelles, `Isara : suppression de ${nom}`)) { brouillon = null; location.hash = ''; }
    } else if (b.id === 'sauver') {
      await valider();
    }
  });

  async function valider() {
    const a = clone(brouillon);
    a.nom = String(a.nom || '').trim();
    if (!a.nom) return toast("Donne un nom à l'appli.", true);
    if (!brouillonId) {
      a.id = slug(a.id || a.nom);
      if (!a.id) return toast('Identifiant invalide.', true);
      if (apps.some(x => x.id === a.id) || ['reglages', 'nouvelle-appli'].includes(a.id)) return toast(`L'identifiant « ${a.id} » est déjà pris : choisis-en un autre.`, true);
      // un fichier choisi avant que l'identifiant soit fixé change de dossier
      for (const t of a.telechargements) {
        const f = enAttente[t.fichier];
        if (f && !t.fichier.startsWith(`telechargements/${a.id}/`)) { delete enAttente[t.fichier]; t.fichier = `telechargements/${a.id}/${nomFichier(f.name)}`; enAttente[t.fichier] = f; }
      }
      const fl = enAttente[a.icone];
      if (fl) { const ext = a.icone.split('.').pop(); delete enAttente[a.icone]; a.icone = `icons/apps/${a.id}-perso.${ext}`; enAttente[a.icone] = fl; }
    }
    if (!a.icone) delete a.icone;
    a.ouvrir = String(a.ouvrir || '').trim();
    if (a.ouvrir && !/^https:\/\//i.test(a.ouvrir)) return toast("Le lien de l'appli doit commencer par https://", true);
    a.telechargements = a.telechargements.map(t => ({ plateforme: String(t.plateforme || '').trim(), fichier: String(t.fichier || '').trim() })).filter(t => t.plateforme || t.fichier);
    const mauvais = a.telechargements.find(t => t.fichier && !lienOk(t.fichier));
    if (mauvais) return toast(`Lien de téléchargement invalide : ${mauvais.fichier}. Il doit commencer par https://`, true);
    a.versions = a.versions.filter(v => v.version || v.titre || (v.nouveautes || []).length || (v.correctifs || []).length);
    if (a.versions.some(v => !String(v.version || '').trim())) return toast('Chaque version doit avoir un numéro.', true);
    a.versions.forEach(v => { if (!v.titre) delete v.titre; v.nouveautes = v.nouveautes || []; v.correctifs = v.correctifs || []; });
    a.feuille_de_route = a.feuille_de_route.filter(r => String(r.titre || '').trim()).map(r => { const o = { statut: r.statut || 'piste', titre: String(r.titre).trim() }; if (r.cible) o.cible = String(r.cible).trim(); return o; });
    const nouvelles = clone(donnees);
    if (brouillonId) nouvelles.apps = nouvelles.apps.map(x => x.id === brouillonId ? a : x);
    else nouvelles.apps.push(a);
    const v0 = a.versions[0];
    if (await sauver(nouvelles, `${a.nom} : ${brouillonId ? 'mise à jour de la fiche' : 'nouvelle appli'}${v0 ? ' (v' + v0.version + ')' : ''}`)) {
      brouillon = null;
      location.hash = a.id;
    }
  }

  /* ---------- Réglages (connexion et textes de l'accueil) ---------- */
  function reglages() {
    const c = config(), s = donnees.site || {};
    $('#vue-reglages').innerHTML = `
      <div class="nav"><a class="back" href="#">← Accueil</a></div>
      <h1 class="eh">Réglages</h1>
      <fieldset class="box"><legend>Connexion à GitHub</legend>
        <p class="hint">Pour modifier le site, Isara écrit directement dans ton dépôt GitHub avec un jeton personnel. Le jeton reste uniquement sur cet appareil. La marche à suivre pour le créer est dans le README.</p>
        <div class="fg">
          <label class="f"><span>Compte GitHub</span><input id="r-proprio" value="${esc(c.proprio)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
          <label class="f"><span>Dépôt</span><input id="r-depot" value="${esc(c.depot)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
          <label class="f"><span>Branche</span><input id="r-branche" value="${esc(c.branche)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
          <label class="f large"><span>Jeton (commence par github_pat_)</span><input id="r-jeton" type="password" value="${esc(c.jeton)}" autocomplete="off" placeholder="github_pat_…"></label>
        </div>
        <div class="acts">
          <button type="button" class="primary" id="r-test">Tester et enregistrer</button>
          ${c.jeton ? '<button type="button" class="mini del" id="r-out">Oublier le jeton sur cet appareil</button>' : ''}
        </div>
        <p id="r-msg" class="hint" aria-live="polite">${c.jeton ? 'Connecté : le bouton Modifier apparaît sur chaque fiche.' : ''}</p>
      </fieldset>
      ${edition() ? `<fieldset class="box"><legend>Textes de l'accueil</legend>
        <div class="fg">
          <label class="f large"><span>Titre</span><input id="s-titre" value="${esc(s.titre || 'Nos applications')}"></label>
          <label class="f"><span>Groupe des logiciels PC</span><input id="s-pc" value="${esc(s.groupe_pc || 'Logiciels PC')}"></label>
          <label class="f"><span>Groupe des applis mobiles</span><input id="s-mobile" value="${esc(s.groupe_mobile || 'Applications mobiles')}"></label>
          <label class="f"><span>Groupe des applis web</span><input id="s-pwa" value="${esc(s.groupe_pwa || 'Applications web')}"></label>
        </div>
        <div class="acts"><button type="button" class="primary" id="s-ok" data-sauver>Enregistrer les textes</button><span id="etat" class="meta" aria-live="polite"></span></div>
      </fieldset>` : ''}`;
  }

  $('#vue-reglages').addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'r-test') {
      const n = { proprio: $('#r-proprio').value.trim(), depot: $('#r-depot').value.trim(), branche: $('#r-branche').value.trim() || 'main', jeton: $('#r-jeton').value.trim() };
      const msg = $('#r-msg');
      if (!n.proprio || !n.depot || !n.jeton) { msg.textContent = 'Remplis le compte, le dépôt et le jeton.'; return; }
      const ancien = lsGet('isara-github');
      lsSet('isara-github', JSON.stringify(n));
      msg.textContent = 'Vérification…';
      b.disabled = true;
      try {
        const r = await gh('/{depot}');
        if (!r.permissions || !r.permissions.push) throw Object.assign(new Error(''), { status: 403 });
        await gh(`/{depot}/branches/${encodeURIComponent(n.branche)}`);
        await charger();
        toast('Connecté. Le bouton Modifier apparaît sur chaque fiche.');
      } catch (err) {
        lsSet('isara-github', ancien);
        msg.textContent = messageErreur(err);
      } finally {
        b.disabled = false;
      }
    } else if (b.id === 'r-out') {
      lsSet('isara-github', null);
      shaJson = '';
      toast('Jeton oublié sur cet appareil.');
      await charger();
    } else if (b.id === 's-ok') {
      const nouvelles = clone(donnees);
      nouvelles.site = { ...(nouvelles.site || {}), titre: $('#s-titre').value.trim() || 'Nos applications', groupe_pc: $('#s-pc').value.trim(), groupe_mobile: $('#s-mobile').value.trim(), groupe_pwa: $('#s-pwa').value.trim() };
      if (await sauver(nouvelles, "Isara : textes de l'accueil")) location.hash = '';
    }
  });

  /* ---------- Navigation ---------- */
  function montrer(vue) {
    for (const v of ['accueil', 'fiche', 'edit', 'reglages']) $('#vue-' + v).hidden = v !== vue;
  }
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h === 'reglages') { montrer('reglages'); reglages(); document.title = 'Réglages · Isara'; return; }
    if (h === 'nouvelle-appli' || h.startsWith('modifier:')) {
      if (!edition()) { location.hash = 'reglages'; return; }
      const id = h === 'nouvelle-appli' ? '' : h.slice(9);
      const a = apps.find(x => x.id === id);
      if (id && !a) { if (apps.length) location.hash = ''; return; }
      if (!brouillon || brouillonId !== id) {
        brouillon = a ? clone(a) : { id: '', nom: '', couleur: '#164a5c', resume: '', type: 'pwa', plateformes: ['PWA'], version: '0.1', ouvrir: '', telechargements: [], remarque: '', versions: [], feuille_de_route: [] };
        ['telechargements', 'versions', 'feuille_de_route'].forEach(k => { if (!Array.isArray(brouillon[k])) brouillon[k] = []; });
        brouillonId = id;
        enAttente = {};
      }
      montrer('edit'); editeur(); window.scrollTo(0, 0);
      document.title = (a ? 'Modifier ' + a.nom : 'Nouvelle appli') + ' · Isara';
      return;
    }
    const a = apps.find(x => x.id === h);
    if (a) { montrer('fiche'); fiche(a); document.title = a.nom + ' · Isara'; window.scrollTo(0, 0); }
    else { montrer('accueil'); document.title = 'Isara'; }
  }

  /* ---------- Démarrage ---------- */
  $('#ver').textContent = 'v' + ISARA_VERSION;
  $('#q').addEventListener('input', accueil);
  document.querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => { filtre = b.dataset.f; lsSet('isara-filtre', filtre); accueil(); }));
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', e => { if (Object.keys(enAttente).length || occupe) { e.preventDefault(); e.returnValue = ''; } });
  charger();

  /* ---------- Service worker et mise à jour ---------- */
  if ('serviceWorker' in navigator) {
    let recharge = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recharge && !occupe && !brouillon) { recharge = true; location.reload(); } });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(reg => {
        const proposer = w => { $('#maj').hidden = false; $('#maj-ok').onclick = () => w.postMessage('SKIP_WAITING'); };
        if (reg.waiting && navigator.serviceWorker.controller) proposer(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) proposer(w); });
        });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      }).catch(() => {});
    });
  }
}
