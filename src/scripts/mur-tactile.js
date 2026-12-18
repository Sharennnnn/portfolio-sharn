// Sur téléphone, la bande d'affiches se fait glisser au doigt, dans les deux sens, avec de l'élan,
// et avance seule quand personne n'y touche. Tout passe par transform : mouvement au sous-pixel,
// sans repeindre la page. La piste contient deux fois la même série : le passage d'une moitié
// à l'autre ne se voit pas.

const DUREE_SERIE = 70000; // ms pour une série complète, comme l'ancienne animation CSS
const ATTENTE = 2000; // ms après le lâcher avant que l'avance automatique reprenne
const SEUIL = 6; // px de mouvement avant de décider qu'il s'agit d'un glisser
const FROTTEMENT = 0.95; // part de l'élan gardée toutes les 16 ms

// Ramène une position dans [0, moitie[ : la même affiche, dans la première série.
export const boucler = (x, moitie) => ((x % moitie) + moitie) % moitie;

export function lancerMurTactile(colonne, { arrete }) {
  const piste = colonne?.querySelector('.piste');
  if (!piste) return;
  const auto = matchMedia('(prefers-reduced-motion: no-preference)').matches;

  // Repartir de là où l'animation CSS en était : pas de saut quand le script prend la main.
  let x = new DOMMatrixReadOnly(getComputedStyle(piste).transform).m41 || 0;
  colonne.classList.add('tactile');
  let moitie = piste.scrollWidth / 2;
  new ResizeObserver(() => { moitie = piste.scrollWidth / 2; }).observe(piste);

  const poser = () => {
    if (moitie > 0) x = -boucler(-x, moitie);
    piste.style.transform = `translate3d(${x}px, 0, 0)`;
  };
  poser();

  let doigt = null; // { id, x0, y0, xPrec, tPrec, glisse }
  let elan = 0; // px par ms
  let reprise = 0;
  let annulerClic = false;

  colonne.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    doigt = { id: e.pointerId, x0: e.clientX, y0: e.clientY, xPrec: e.clientX, tPrec: e.timeStamp, glisse: false };
    elan = 0;
    reprise = Infinity;
  });

  colonne.addEventListener('pointermove', (e) => {
    if (!doigt || e.pointerId !== doigt.id) return;
    if (!doigt.glisse) {
      const dx = e.clientX - doigt.x0;
      if (Math.abs(dx) < SEUIL || Math.abs(dx) < Math.abs(e.clientY - doigt.y0)) return;
      doigt.glisse = true;
      colonne.setPointerCapture(e.pointerId);
    }
    const pas = e.clientX - doigt.xPrec;
    const dt = Math.max(e.timeStamp - doigt.tPrec, 1);
    elan = 0.8 * (pas / dt) + 0.2 * elan; // vitesse lissée du doigt
    doigt.xPrec = e.clientX;
    doigt.tPrec = e.timeStamp;
    x += pas;
    poser();
  });

  const lacher = (e) => {
    if (!doigt || e.pointerId !== doigt.id) return;
    // Un doigt immobile depuis plus de 80 ms ne lance pas la bande.
    if (!doigt.glisse || e.timeStamp - doigt.tPrec > 80) elan = 0;
    annulerClic = doigt.glisse;
    doigt = null;
    reprise = performance.now() + ATTENTE;
  };
  colonne.addEventListener('pointerup', lacher);
  colonne.addEventListener('pointercancel', lacher);

  // Un glisser qui se termine sur une affiche ne doit pas ouvrir son projet.
  colonne.addEventListener('click', (e) => {
    if (annulerClic) { e.preventDefault(); annulerClic = false; }
  }, true);

  // Charger toute la série dès la fin du chargement de la page : sinon, en glissant vite,
  // on voit les cases vides des affiches pas encore téléchargées.
  const prechargement = () => piste.querySelectorAll('img[loading="lazy"]').forEach((img) => {
    img.loading = 'eager';
    img.decode?.().catch(() => {});
  });
  if (document.readyState === 'complete') prechargement();
  else addEventListener('load', prechargement, { once: true });

  let avant = performance.now();
  const image = (t) => {
    const dt = Math.min(t - avant, 64);
    avant = t;
    if (!doigt?.glisse) {
      if (Math.abs(elan) > 0.01) {
        x += elan * dt;
        elan *= FROTTEMENT ** (dt / 16);
        poser();
      } else if (auto && t > reprise && !arrete() && moitie > 0) {
        x -= (dt * moitie) / DUREE_SERIE;
        poser();
      }
    }
    requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
}
