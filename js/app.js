import * as pdfjs from "../vendor/pdfjs/pdf.min.js";

const base = new URL("../vendor/pdfjs/", import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.js";

const cfg = window.LISEUSE;
const $ = (id) => document.getElementById(id);
const CLE = "liseuse:" + cfg.fichier;

let pdf, livre, pages = [], courante = 0, ratio = 1.414, taille = "", renduId = 0;

lucide.createIcons();
document.title = cfg.titre;
$("titre").textContent = cfg.titre;

/* ---------- Chargement ---------- */
async function demarrer() {
  try {
    const tache = pdfjs.getDocument({
      url: cfg.fichier,
      cMapUrl: base + "cmaps/",
      cMapPacked: true,
      standardFontDataUrl: base + "standard_fonts/",
    });
    tache.onProgress = ({ loaded, total }) => {
      if (total) $("progression").textContent = `Ouverture du livre… ${Math.min(100, Math.round(loaded / total * 100))} %`;
    };
    pdf = await tache.promise;
    const vue = (await pdf.getPage(1)).getViewport({ scale: 1 });
    ratio = vue.height / vue.width;

    courante = Math.min(Math.max(lire(), 0), pdf.numPages - 1);
    $("total").textContent = pdf.numPages;
    $("curseur").max = pdf.numPages;
    $("sousTitre").textContent = `${pdf.numPages} page${pdf.numPages > 1 ? "s" : ""}`;
    $("telecharger").href = cfg.fichier;
    $("telecharger").download = cfg.nomTelechargement;
    $("telecharger").classList.remove("hidden");
    $("commandes").classList.remove("invisible");
    $("chargement").classList.add("hidden");
    construire();
    new ResizeObserver(attendre(construire, 200)).observe($("scene"));
  } catch (e) {
    console.error(e);
    $("chargement").classList.add("hidden");
    $("sousTitre").textContent = "Erreur";
    $("messageErreur").textContent = e?.name === "MissingPDFException"
      ? `Le fichier « ${cfg.fichier} » est introuvable. Placez votre PDF à cet endroit.`
      : "Vérifiez votre connexion et le fichier PDF, puis réessayez.";
    $("erreur").classList.replace("hidden", "flex");
  }
}

/* ---------- Le livre ---------- */
function construire() {
  const L = $("scene").clientWidth - 24;
  const H = $("scene").clientHeight - 24;
  if (L <= 0 || H <= 0) return;

  // Deux pages côte à côte sur grand écran, une seule sur téléphone
  const double = L > 700 && L > H;
  let w = Math.min(double ? L / 2 : L, H / ratio);
  w = Math.floor(w);
  const h = Math.floor(w * ratio);
  const nouvelle = `${w}x${h}x${double}`;
  if (nouvelle === taille) return;
  taille = nouvelle;

  livre?.destroy();
  $("livre").innerHTML = "";
  const hote = document.createElement("div");
  hote.style.width = (double ? w * 2 : w) + "px";
  hote.style.height = h + "px";
  $("livre").appendChild(hote);

  pages = Array.from({ length: pdf.numPages }, () => {
    const el = document.createElement("div");
    el.className = "page";
    el.innerHTML = '<div class="feuille"></div>';
    return el;
  });

  livre = new St.PageFlip(hote, {
    width: w, height: h, size: "fixed",
    usePortrait: !double, showCover: double,
    startPage: courante,
    flippingTime: matchMedia("(prefers-reduced-motion: reduce)").matches ? 200 : 700,
    maxShadowOpacity: 0.4,
    useMouseEvents: false, // le glissement est géré plus bas, quelle que soit sa vitesse
  });
  livre.loadFromHTML(pages);
  livre.on("flip", (e) => afficher(e.data));
  afficher(courante);
}

function afficher(n) {
  courante = n;
  const id = ++renduId;
  // Sur grand écran, la couverture seule est recentrée
  const hote = $("livre").firstChild;
  hote.style.transform = livre.getOrientation() === "landscape" && n === 0 ? "translateX(-25%)" : "";
  $("numero").textContent = n + 1;
  $("curseur").value = n + 1;
  $("precedent").disabled = n <= 0;
  const dernierVisible = livre.getOrientation() === "landscape" && n > 0 ? n + 1 : n;
  $("suivant").disabled = dernierVisible >= pdf.numPages - 1;
  try { localStorage.setItem(CLE, n); } catch {}

  const visibles = [n];
  if (livre.getOrientation() === "landscape" && n > 0 && n + 1 < pages.length) visibles.push(n + 1);

  // On ne dessine que les pages proches : économise la mémoire du téléphone
  pages.forEach((el, i) => {
    if (Math.abs(i - n) > 3 && el.dataset.etat === "ok") {
      el.firstChild.replaceChildren();
      delete el.dataset.etat;
    }
  });

  Promise.all(visibles.map((i) => dessiner(pages[i], i))).then(() => {
    if (id !== renduId) return;
    setTimeout(async () => {
      for (let i = Math.max(0, n - 3); i <= Math.min(pages.length - 1, n + 3); i++) {
        if (id !== renduId) return;
        if (!visibles.includes(i)) await dessiner(pages[i], i);
      }
    }, 0);
  });
}

async function rendre(numero, largeur, canvas) {
  const page = await pdf.getPage(numero);
  const vue = page.getViewport({ scale: 1 });
  const v = page.getViewport({ scale: largeur / vue.width });
  canvas.width = Math.floor(v.width);
  canvas.height = Math.floor(v.height);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport: v }).promise;
}

async function dessiner(el, i) {
  if (el.dataset.etat) return;
  el.dataset.etat = "encours";
  try {
    const canvas = document.createElement("canvas");
    const largeur = livre.getSettings().width * Math.min(devicePixelRatio || 1, 2);
    await rendre(i + 1, largeur, canvas);
    el.firstChild.replaceChildren(canvas);
    el.dataset.etat = "ok";
  } catch (e) {
    console.error(e);
    delete el.dataset.etat;
  }
}

/* ---------- Commandes ---------- */
const suivant = () => livre?.flipNext("bottom");
const precedent = () => livre?.flipPrev("bottom");
$("suivant").onclick = suivant;
$("precedent").onclick = precedent;
$("reessayer").onclick = () => location.reload();

$("curseur").oninput = (e) => { $("numero").textContent = e.target.value; };
$("curseur").onchange = (e) => {
  livre.turnToPage(e.target.value - 1);
  afficher(livre.getCurrentPageIndex());
};

// Glissement au doigt ou à la souris
let depart = null;
$("livre").addEventListener("pointerdown", (e) => {
  depart = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
  if (depart) $("livre").setPointerCapture(e.pointerId);
});
$("livre").addEventListener("pointercancel", () => { depart = null; });
$("livre").addEventListener("pointerup", (e) => {
  if (!depart) return;
  const dx = e.clientX - depart.x, dy = e.clientY - depart.y;
  depart = null;
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
  if (dx < 0) suivant(); else precedent();
});

addEventListener("keydown", (e) => {
  if (e.key === "Escape") return fermerZoom();
  if (!$("zoom").classList.contains("hidden") || e.target.id === "curseur") return;
  if (e.key === "ArrowRight") suivant();
  if (e.key === "ArrowLeft") precedent();
});

$("partager").onclick = async () => {
  try {
    if (navigator.share) await navigator.share({ title: cfg.titre, url: location.href });
    else { await navigator.clipboard.writeText(location.href); annoncer("Lien copié"); }
  } catch (e) {
    if (e.name !== "AbortError") annoncer("Partage impossible ici");
  }
};

/* ---------- Zoom ---------- */
let niveau = 2, demande = 0;

async function dessinerZoom() {
  const id = ++demande;
  const css = ($("zoomZone").clientWidth - 24) * niveau;
  const tmp = document.createElement("canvas");
  await rendre(courante + 1, Math.min(css * Math.min(devicePixelRatio || 1, 2), 2400), tmp);
  if (id !== demande) return;
  const c = $("zoomCanvas");
  c.width = tmp.width; c.height = tmp.height;
  c.getContext("2d").drawImage(tmp, 0, 0);
  c.style.width = css + "px";
  $("zoomNiveau").textContent = `Page ${courante + 1} · ${niveau * 100} %`;
  $("zoomMoins").disabled = niveau <= 1;
  $("zoomPlus").disabled = niveau >= 4;
}
function fermerZoom() { $("zoom").classList.replace("flex", "hidden"); }

$("zoomer").onclick = () => {
  niveau = 2;
  $("zoomCanvas").width = 0;
  $("zoom").classList.replace("hidden", "flex");
  dessinerZoom();
};
$("zoomFermer").onclick = fermerZoom;
$("zoomPlus").onclick = () => { niveau = Math.min(4, niveau + 0.5); dessinerZoom(); };
$("zoomMoins").onclick = () => { niveau = Math.max(1, niveau - 0.5); dessinerZoom(); };

/* ---------- Outils ---------- */
function lire() { try { return Number(localStorage.getItem(CLE)) || 0; } catch { return 0; } }
function attendre(fn, ms) { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; }
function annoncer(texte) {
  $("info").textContent = texte;
  $("info").classList.remove("hidden");
  setTimeout(() => $("info").classList.add("hidden"), 2000);
}

demarrer();
