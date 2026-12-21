(() => {
  const { pages: total, largeur, hauteur } = window.CATALOGUE;
  const $ = (id) => document.getElementById(id);
  const num = (n) => String(n).padStart(2, '0');
  const sansAnimation = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let livre, index = 0, large = false;

  // Seules les pages proches sont chargées : l'ouverture reste rapide
  function charger(i) {
    for (let p = i - 2; p <= i + 4; p++) {
      const img = document.querySelector(`#cadre img[data-page="${p}"]`);
      if (img && !img.src) img.src = `pages/${num(p + 1)}.webp`;
    }
  }

  function majInterface() {
    const double = large && index > 0 && index + 1 < total;
    $('compteur').textContent = double ? `Pages ${index + 1}-${index + 2} sur ${total}` : `Page ${index + 1} sur ${total}`;
    $('curseur').value = index + 1;
    $('curseur').style.setProperty('--avance', `${(index / Math.max(total - 1, 1)) * 100}%`);
    $('btn-prec').disabled = index === 0;
    $('btn-suiv').disabled = index >= total - (large ? 2 : 1);
    // Couverture centrée sur grand écran
    $('cadre').style.transform = large && index === 0 ? 'translateX(-25%)' : '';
    charger(index);
  }

  function construire() {
    const scene = $('scene'), ratio = hauteur / largeur;
    const W = scene.clientWidth - 16, H = scene.clientHeight - 24;
    large = W >= (H / ratio) * 1.5;
    const boite = Math.floor(Math.min(W, (H / ratio) * (large ? 2 : 1)));

    if (livre) livre.destroy();
    const cadre = $('cadre');
    cadre.innerHTML = '';
    cadre.style.width = `${boite}px`;
    const el = document.createElement('div');
    cadre.appendChild(el);

    for (let i = 0; i < total; i++) {
      const page = document.createElement('div');
      page.className = 'page';
      page.innerHTML = `<img data-page="${i}" alt="Page ${i + 1} du catalogue" draggable="false">`;
      el.appendChild(page);
    }

    livre = new St.PageFlip(el, {
      width: largeur, height: hauteur, size: 'stretch',
      minWidth: large ? 50 : Math.ceil(boite / 2) + 1, maxWidth: 2000,
      minHeight: 50, maxHeight: 2000,
      showCover: true, usePortrait: true, startPage: index,
      mobileScrollSupport: false, swipeDistance: 20,
      flippingTime: sansAnimation ? 1 : 700, maxShadowOpacity: 0.35
    });
    charger(index);
    livre.loadFromHTML(el.querySelectorAll('.page'));
    livre.on('flip', (e) => { index = e.data; majInterface(); });
    majInterface();
  }

  function aller(i) {
    index = Math.max(0, Math.min(total - 1, i));
    charger(index);
    livre.turnToPage(index);
    index = livre.getCurrentPageIndex();
    majInterface();
  }

  const suivant = () => livre.flipNext('bottom');
  const precedent = () => livre.flipPrev('bottom');

  function message(texte) {
    $('message').textContent = texte;
    $('message').hidden = false;
    clearTimeout(message.t);
    message.t = setTimeout(() => ($('message').hidden = true), 3500);
  }

  const fermer = () => { $('grille').hidden = $('loupe').hidden = true; };
  document.querySelectorAll('.fermer').forEach((b) => (b.onclick = fermer));

  $('btn-suiv').onclick = suivant;
  $('btn-prec').onclick = precedent;
  $('curseur').max = total;
  $('curseur').oninput = (e) => aller(e.target.value - 1);

  for (let i = 0; i < total; i++) {
    const b = document.createElement('button');
    b.className = 'text-center text-xs text-black/70';
    b.innerHTML = `<img src="miniatures/${num(i + 1)}.webp" loading="lazy" alt="" class="w-full aspect-square object-contain bg-white border border-black/10 mb-1">${i + 1}`;
    b.onclick = () => { fermer(); aller(i); };
    $('vignettes').appendChild(b);
  }
  $('btn-grille').onclick = () => { $('grille').hidden = false; };

  $('btn-zoom').onclick = () => {
    // Agrandit la page affichée (à gauche en double page)
    $('loupe-img').src = `pages/${num(index + 1)}.webp`;
    $('loupe-img').alt = `Page ${index + 1}`;
    $('loupe-img').classList.remove('zoome');
    $('loupe').hidden = false;
  };
  $('loupe-img').onclick = (e) => {
    const img = e.currentTarget, zone = $('loupe-zone'), r = img.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (img.classList.toggle('zoome')) {
      zone.scrollLeft = x * img.offsetWidth - zone.clientWidth / 2;
      zone.scrollTop = y * img.offsetHeight - zone.clientHeight / 2;
    }
  };
  // Sur grand écran, un double-clic agrandit la page visée
  $('cadre').ondblclick = (e) => {
    const img = e.target.closest('.page')?.querySelector('img');
    if (large && img) { index = Number(img.dataset.page); $('btn-zoom').click(); }
  };

  $('btn-partager').onclick = async () => {
    try {
      if (navigator.share) await navigator.share({ title: document.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); message('Lien copié'); }
    } catch (e) {
      if (e.name !== 'AbortError') message('Copiez le lien depuis la barre d’adresse.');
    }
  };

  $('btn-telecharger').onclick = async (e) => {
    if (location.protocol === 'file:') return;
    const lien = e.currentTarget;
    if (lien.dataset.ok) return;
    e.preventDefault();
    const r = await fetch(lien.href, { method: 'HEAD' }).catch(() => null);
    if (r && r.ok) { lien.dataset.ok = '1'; lien.click(); message('Téléchargement lancé (17 Mo)'); }
    else message('Le PDF n’est pas disponible pour le moment.');
  };

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return fermer();
    if (!$('grille').hidden || !$('loupe').hidden || e.target.id === 'curseur') return;
    if (e.key === 'ArrowRight') suivant();
    if (e.key === 'ArrowLeft') precedent();
  });

  let attente, taille = '';
  new ResizeObserver(() => {
    clearTimeout(attente);
    attente = setTimeout(() => {
      const t = `${$('scene').clientWidth}x${$('scene').clientHeight}`;
      if (t !== taille) { taille = t; construire(); }
    }, taille ? 200 : 0);
  }).observe($('scene'));

  lucide.createIcons();
})();
