/* ====================== STAN I NARZĘDZIA ====================== */

/** Dane jednego przypadku. „Wyczyść” przywraca je w całości, żeby nic nie przeszło na kolejnego pacjenta. */
const nowyPrzypadek = () => ({
  wiek: null, pobytDni: null, zgon: false, tryb: 'hosp',
  zasadnicze: '', wspolistniejace: [], procedury: [],
  wskazanaGrupa: null,   // wybór przyciskiem; null = kalkulator sam bierze pierwszą z listy
  doliczenia: new Set()
});

/** Pełny stan: ustawienia umowy (zostają po wyczyszczeniu) + przypadek. */
const stan = { krok: 0, cena: 1, zakres: 'pluc', prawo: 'obow', ...nowyPrzypadek() };

const KROKI = ['Pacjent i umowa', 'Rozpoznania', 'Procedury', 'Wynik', 'Doliczenia'];
const KROK_WYNIK = 3;
const KROK_DOLICZENIA = 4;
const PRODUKTY = [...KATALOG.doSumowania, ...KATALOG.odrebne];

const $ = (selektor) => document.querySelector(selektor);
const $$ = (selektor) => Array.from(document.querySelectorAll(selektor));

/** Usuwa polskie znaki — wyszukiwarka ma działać bez ogonków. */
const bezOgonkow = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/gi, 'l').toLowerCase();

const formatPkt = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 });
const formatPln = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPkt = (n) => formatPkt.format(n);
const fmtPln = (n) => formatPln.format(n);
const naPln = (pkt) => pkt * stan.cena;

const ENCJE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (znak) => ENCJE[znak]);

/** Dodaje kod do przypadku: zasadnicze jest jedno, pozostałe listy bez powtórzeń. */
function dodajKod(typ, kod) {
  if (typ === 'zas') { stan.zasadnicze = kod; return; }
  const lista = typ === 'proc' ? stan.procedury : stan.wspolistniejace;
  if (!lista.includes(kod)) lista.push(kod);
}

function usunKod(typ, kod) {
  if (typ === 'zas') stan.zasadnicze = '';
  else if (typ === 'proc') stan.procedury = stan.procedury.filter((k) => k !== kod);
  else stan.wspolistniejace = stan.wspolistniejace.filter((k) => k !== kod);
}

/* ---------- kroki kreatora ---------- */
function rysujKroki() {
  $('#steps').innerHTML = KROKI.map((nazwa, i) =>
    `<button class="step${i < stan.krok ? ' done' : ''}" aria-current="${i === stan.krok}" data-idz="${i}">
       <b>Krok ${i + 1}</b>${nazwa}</button>`).join('');
}

function idzDo(krok) {
  stan.krok = krok;
  $$('.panel').forEach((p) => p.classList.toggle('on', Number(p.dataset.krok) === krok));
  rysujKroki();
  // na telefonie kroki się przewijają: aktywny ma być widoczny
  const pasek = $('#steps'), aktywny = pasek.children[krok];
  pasek.scrollLeft = aktywny.offsetLeft - (pasek.clientWidth - aktywny.offsetWidth) / 2;
  if (krok === KROK_WYNIK) rysujWynik();
  if (krok === KROK_DOLICZENIA) { przeliczPrzypadek(); rysujDoliczenia(); }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.addEventListener('click', (e) => {
  const cel = e.target.closest('[data-idz]');
  if (cel) idzDo(Number(cel.dataset.idz));
});
