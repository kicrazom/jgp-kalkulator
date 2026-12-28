/* ====================== WYSZUKIWARKA KODÓW ====================== */

const MAKS_TRAFIEN = 60;
const indeksy = {};

/** Indeks [kod, nazwa, tekst do szukania]; powstaje przy pierwszym użyciu, nie przy starcie strony. */
function indeks(ktory) {
  indeksy[ktory] ??= Object.entries(SLOWNIK[ktory])
    .map(([kod, nazwa]) => [kod, nazwa, bezOgonkow(`${kod} ${nazwa}`)]);
  return indeksy[ktory];
}

/** Rdzeń słowa pod fleksję: „niewydolnosc” trafia też „niewydolnością” (heurystyka). */
const rdzen = (slowo) => (slowo.length <= 5 ? slowo : slowo.slice(0, Math.max(5, slowo.length - 3)));

/** Ranking: kod = fraza, kod zaczyna się od frazy, trafienie w nazwie; kody z list JGP wyżej. */
function szukaj(fraza, ktory) {
  const q = bezOgonkow(fraza.trim());
  if (q.length < 2) return [];
  const slowa = q.split(/\s+/).map(rdzen);
  const ranga = (kod) => {
    const k = kod.toLowerCase();
    if (k === q) return 0;
    return k.startsWith(q) ? 1 : 2;
  };
  return indeks(ktory)
    .filter(([, , tekst]) => slowa.every((s) => tekst.includes(s)))
    .map((wpis) => ({ wpis, trafnosc: ranga(wpis[0]), pozaLista: naListachJgp(wpis[0], ktory) ? 0 : 1 }))
    .sort((a, b) => (a.trafnosc - b.trafnosc) || (a.pozaLista - b.pozaLista))
    .slice(0, MAKS_TRAFIEN)
    .map(({ wpis }) => wpis);
}

const WYGLADA_NA_KOD = /^[A-Z]?\d{2,3}(\.\d+)?$/;

/**
 * Dzieli wklejony tekst na kody znane i nieznane. Spacja rozdziela kody tylko wtedy, gdy
 * co najmniej dwa człony wyglądają na kody — inaczej to zwykła fraza, np. „rak płuca”.
 */
function rozpoznajKody(tekst, ktory) {
  const czlony = tekst.toUpperCase().split(/[,;\s]+/).filter(Boolean);
  const toListaKodow = czlony.filter((c) => WYGLADA_NA_KOD.test(c)).length >= 2;
  const tokeny = toListaKodow ? czlony : tekst.toUpperCase().split(/[,;\n\t]+|\s{2,}/).map((s) => s.trim()).filter(Boolean);
  const jestKodem = (t) => Object.hasOwn(SLOWNIK[ktory], t);
  return { znane: tokeny.filter(jestKodem), nieznane: tokeny.filter((t) => !jestKodem(t)) };
}

const ZNACZNIK_SPOZA_LIST = '<em class="poza" title="Kod nie występuje na żadnej liście grup JGP'
  + ' — nie wpływa na grupowanie">poza listami JGP</em>';

function trafieniaHtml(fraza, ktory) {
  if (!fraza.trim()) return '';
  const trafienia = szukaj(fraza, ktory);
  if (!trafienia.length) return '<div class="pusto">Brak trafień. Spróbuj samego kodu (np. J44) albo krótszego słowa.</div>';
  return trafienia.map(([kod, nazwa]) =>
    `<div class="poz" tabindex="0" data-kod="${esc(kod)}"><code>${esc(kod)}</code><span>${esc(nazwa)}</span>${
      naListachJgp(kod, ktory) ? '' : ZNACZNIK_SPOZA_LIST}</div>`).join('');
}

/** Podpina pole wyszukiwania jednego typu kodów: zas, wsp albo proc. */
function podepnijSzukajke(typ) {
  const ktory = typ === 'proc' ? 'icd9' : 'icd10';
  const pole = $(`#q-${typ}`), wyniki = $(`#w-${typ}`), komunikat = $(`#i-${typ}`);

  const zatwierdz = (kody, nieznane = []) => {
    // Rozpoznanie zasadnicze jest jedno: z wklejonej listy bierzemy pierwszy kod.
    (typ === 'zas' ? kody.slice(0, 1) : kody).forEach((kod) => dodajKod(typ, kod));
    const pominiete = typ === 'zas' ? kody.slice(1) : [];
    komunikat.textContent = [
      nieznane.length ? `Nie dodano, brak w słowniku: ${nieznane.join(', ')}.` : '',
      pominiete.length ? `Rozpoznanie zasadnicze jest jedno — pominięto: ${pominiete.join(', ')}.` : ''
    ].join(' ').trim();
    pole.value = '';
    wyniki.innerHTML = '';
    odswiezChipy();
  };

  pole.addEventListener('input', () => {
    komunikat.textContent = '';
    wyniki.innerHTML = trafieniaHtml(pole.value, ktory);
  });
  pole.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const { znane, nieznane } = rozpoznajKody(pole.value, ktory);
    if (znane.length) { zatwierdz(znane, nieznane); return; }
    const pierwsze = wyniki.querySelector('.poz');
    if (pierwsze) zatwierdz([pierwsze.dataset.kod]);
    else if (nieznane.length) komunikat.textContent = `Nie dodano, brak w słowniku: ${nieznane.join(', ')}.`;
  });
  const wybierz = (e) => {
    const pozycja = e.target.closest('.poz');
    if (!pozycja) return;
    zatwierdz([pozycja.dataset.kod]);
    pole.focus();
  };
  wyniki.addEventListener('click', wybierz);
  wyniki.addEventListener('keydown', (e) => { if (e.key === 'Enter') wybierz(e); });
}

/* ---------- chipy wybranych kodów ---------- */
function rysujChipy(typ, kody) {
  const slownik = slownikTypu(typ);
  $(`#c-${typ}`).innerHTML = kody.map((kod) =>
    `<span class="chip ${typ === 'zas' ? 'zas' : ''}"><code>${esc(kod)}</code><b>${esc(slownik[kod] || '')}</b>
       <button data-usun="${esc(kod)}" title="Usuń" aria-label="Usuń ${esc(kod)}">×</button></span>`).join('');
}

function odswiezChipy() {
  rysujChipy('zas', stan.zasadnicze ? [stan.zasadnicze] : []);
  rysujChipy('wsp', stan.wspolistniejace);
  rysujChipy('proc', stan.procedury);
}

['zas', 'wsp', 'proc'].forEach((typ) => {
  podepnijSzukajke(typ);
  $(`#c-${typ}`).addEventListener('click', (e) => {
    const przycisk = e.target.closest('[data-usun]');
    if (przycisk) { usunKod(typ, przycisk.dataset.usun); odswiezChipy(); }
  });
});
