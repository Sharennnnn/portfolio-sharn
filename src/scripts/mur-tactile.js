// Sur téléphone, la bande d'affiches devient un défilement natif : le doigt la fait glisser
// dans les deux sens, et un pas automatique la fait avancer quand personne n'y touche.
// La piste contient deux fois la même série : passer d'une moitié à l'autre ne se voit pas.

const DUREE_SERIE = 70000; // ms pour une série complète, comme l'ancienne animation CSS
const ATTENTE = 2000; // ms sans toucher avant que le défilement automatique reprenne

// Ramène une position dans [0, moitie[ : la même affiche, dans la première série.
export const boucler = (x, moitie) => ((x % moitie) + moitie) % moitie;

export function lancerMurTactile(colonne, { arrete }) {
  const piste = colonne?.querySelector('.piste');
  if (!piste) return;
  colonne.classList.add('tactile');
  const auto = matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const moitie = () => piste.scrollWidth / 2;

  let reprise = 0;
  let ecrit = 0;
  let reste = 0;
  let avant = performance.now();

  // Aux deux bouts, on saute d'une série : à 0 on ne pourrait plus glisser vers la gauche.
  const recaler = () => {
    const m = moitie();
    if (m <= 0) return;
    if (colonne.scrollLeft <= 0 || colonne.scrollLeft >= m) {
      ecrit = performance.now();
      colonne.scrollLeft = boucler(colonne.scrollLeft, m) || m;
    }
  };

  const pause = () => { reprise = performance.now() + ATTENTE; };
  colonne.addEventListener('touchstart', () => { reprise = Infinity; }, { passive: true });
  colonne.addEventListener('touchend', pause, { passive: true });
  colonne.addEventListener('touchcancel', pause, { passive: true });
  colonne.addEventListener('scroll', () => {
    // Un défilement qui ne vient pas de nous (élan du doigt) repousse la reprise.
    if (performance.now() - ecrit > 50 && reprise !== Infinity) pause();
    recaler();
  }, { passive: true });

  const pas = (t) => {
    const dt = Math.min(t - avant, 100);
    avant = t;
    if (auto && t > reprise && !arrete()) {
      reste += (dt * moitie()) / DUREE_SERIE;
      const px = Math.floor(reste);
      if (px > 0) {
        reste -= px;
        ecrit = t;
        colonne.scrollLeft += px;
      }
    }
    requestAnimationFrame(pas);
  };

  colonne.scrollLeft = 1;
  requestAnimationFrame(pas);
}
