/* Isara : tableau de bord des applications. Toutes les données sont dans data/apps.json. */
{
  const ISARA_VERSION = '0.1.0';

  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const couleur = c => /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : '#164a5c';
  // Lien accepté : https://… ou chemin relatif du site (ex. telechargements/insomnia/Insomnia-1.4.exe)
  const lienOk = u => { u = String(u || '').trim(); return /^https:\/\//i.test(u) || (/^[\w./-]+$/.test(u) && !u.includes('..') && !u.startsWith('/')); };
  const TODO = '<span class="todo">à compléter</span>';
  const initiale = nom => esc(Array.from(nom)[0] || '?');

  let apps = [], maj = '', filtre = 'tout';
  try { filtre = localStorage.getItem('isara-filtre') || 'tout'; } catch (e) {}

  $('#ver').textContent = 'v' + ISARA_VERSION;

  /* ---------- Accueil ---------- */
  const tuile = a => {
    const d = (a.versions || [])[0];
    return `<a class="app" href="#${esc(a.id)}" style="--c:${couleur(a.couleur)}">
      <span class="ico" aria-hidden="true">${initiale(a.nom)}</span>
      <span>
        <span class="nm">${esc(a.nom)}</span><br>
        <span class="pill">v${esc(a.version || '?')}</span>
        <span class="meta">${d && d.date ? esc(d.date) : (a.type === 'exe' ? 'à installer' : 'PWA')}</span>
      </span>
    </a>`;
  };

  function accueil() {
    const q = $('#q').value.trim().toLowerCase();
    const sel = apps.filter(a => (filtre === 'tout' || a.type === filtre) &&
      (a.nom.toLowerCase().includes(q) || String(a.resume || '').toLowerCase().includes(q)));
    const groupes = [['exe', 'À installer (1.x)'], ['pwa', 'Applications web (0.x)']];
    const html = groupes.map(([t, titre]) => {
      const xs = sel.filter(a => a.type === t);
      return xs.length ? `<h2 class="grp">${titre}</h2><div class="grid">${xs.map(tuile).join('')}</div>` : '';
    }).join('');
    $('#list').innerHTML = html || '<div class="empty">Aucune appli ne correspond.</div>';
    document.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === filtre));
  }

  /* ---------- Fiche ---------- */
  function boutons(a) {
    const out = [];
    if (a.type === 'pwa' || a.ouvrir) {
      out.push(lienOk(a.ouvrir)
        ? `<a class="btn" href="${esc(a.ouvrir)}" target="_blank" rel="noopener">Ouvrir l'appli <small>↗</small></a>`
        : `<span class="btn off">Lien de l'appli : ${TODO}</span>`);
    }
    for (const t of a.telechargements || []) {
      const ext = /android/i.test(t.plateforme) ? 'APK' : /windows/i.test(t.plateforme) ? 'EXE' : 'fichier';
      out.push(lienOk(t.fichier)
        ? `<a class="btn" href="${esc(t.fichier)}" ${/^https:/i.test(t.fichier) ? 'target="_blank" rel="noopener"' : 'download'}>Télécharger pour ${esc(t.plateforme)} <small>${ext}</small></a>`
        : `<span class="btn off">${esc(t.plateforme)} (${ext}) : fichier à ajouter</span>`);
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

  function fiche(a) {
    const V = a.versions || [], R = a.feuille_de_route || [];
    const statut = s => { const k = String(s || 'piste').toLowerCase(); return `<span class="st ${k === 'prévu' || k === 'en cours' ? 'prevu' : k === 'fait' ? 'fait' : ''}">${esc(k)}</span>`; };
    const el = $('#vue-fiche');
    el.style.setProperty('--c', couleur(a.couleur));
    el.innerHTML = `
      <button class="back" id="retour">← Toutes les applis</button>
      <div class="hd">
        <span class="ico big" aria-hidden="true">${initiale(a.nom)}</span>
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
        </div>
        <section class="hist">
          <h2 style="font-size:22px;margin-bottom:12px">Historique des versions</h2>
          ${V.length ? `<div class="vers">${V.map(version).join('')}</div>` : `<div class="empty">Aucune note de version pour l'instant. ${TODO}</div>`}
        </section>
        <div class="box rmb">
          <h2>Feuille de route</h2>
          ${R.length ? `<ul class="rm">${R.map(r => `<li>${statut(r.statut)}<span>${esc(r.titre)}${r.cible ? ` <span class="meta">(v${esc(r.cible)})</span>` : ''}</span></li>`).join('')}</ul>` : `<div class="empty">Feuille de route ${TODO}</div>`}
        </div>
      </div>`;
    $('#retour').addEventListener('click', () => { location.hash = ''; });
  }

  /* ---------- Navigation par #id ---------- */
  function route() {
    const id = decodeURIComponent(location.hash.slice(1));
    const a = apps.find(x => x.id === id);
    $('#vue-accueil').hidden = !!a;
    $('#vue-fiche').hidden = !a;
    if (a) { fiche(a); document.title = a.nom + ' · Isara'; window.scrollTo(0, 0); }
    else { document.title = 'Isara'; }
  }

  /* ---------- Chargement ---------- */
  $('#q').addEventListener('input', accueil);
  document.querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => {
    filtre = b.dataset.f;
    try { localStorage.setItem('isara-filtre', filtre); } catch (e) {}
    accueil();
  }));
  window.addEventListener('hashchange', route);

  fetch('data/apps.json', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => {
      maj = d.maj || '';
      apps = (d.apps || []).filter(a => a && a.id && a.nom).map(a => ({ ...a, id: String(a.id), nom: String(a.nom) }));
      const exe = apps.filter(a => a.type === 'exe').length;
      const nbv = apps.reduce((n, a) => n + (a.versions || []).length, 0);
      $('#sum').innerHTML = `<b>${apps.length}</b> applis, dont <b>${exe}</b> à installer · <b>${nbv}</b> versions publiées`;
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(maj);
      $('#foot').textContent = `Isara v${ISARA_VERSION}` + (m ? ` · données du ${new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : '');
      accueil();
      route();
    })
    .catch(() => {
      $('#sum').textContent = '';
      $('#list').innerHTML = '<div class="err">Impossible de lire data/apps.json. Vérifie la connexion, ou que le fichier JSON est valide.</div>';
    });

  /* ---------- Service worker et mise à jour ---------- */
  if ('serviceWorker' in navigator) {
    let recharge = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recharge) { recharge = true; location.reload(); } });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(reg => {
        const proposer = w => {
          $('#maj').hidden = false;
          $('#maj-ok').onclick = () => w.postMessage('SKIP_WAITING');
        };
        if (reg.waiting && navigator.serviceWorker.controller) proposer(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w && w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) proposer(w);
          });
        });
        // Vérifie les mises à jour quand l'appli revient au premier plan
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      }).catch(() => {});
    });
  }
}
