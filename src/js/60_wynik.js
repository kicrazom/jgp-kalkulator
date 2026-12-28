/* ====================== WYNIK (krok 4) ====================== */

const STATUSY = {
  ok: { ikona: '✓', opis: 'Warunki spełnione' },
  sprawdz: { ikona: '✓?', opis: 'Zgodne z listami — sprawdź tekst warunku' },
  warn: { ikona: '!', opis: 'Kody zgodne, czas pobytu wyklucza grupę' },
  part: { ikona: '○', opis: 'Warunki niepełne' },
  blok: { ikona: '✕', opis: 'Wykluczone wiekiem' }
};
const TRYB_OPIS = {
  hosp: 'hospitalizacja', planowa: 'hospitalizacja planowa',
  jedenDzien: 'leczenie jednego dnia', dzienny: 'pobyt dzienny ≤ 12 h'
};
const PROPOZYCJE_NA_START = 14;

const silnik = utworzSilnik(LISTA_OGOLNA);
const rozwinietePropozycje = new Set();   // klucz "GRUPA|nr pozycji" przetrwa przerysowanie
const przelaczoneKarty = new Map();       // kod grupy -> czy otwarta; decyzja użytkownika przetrwa przerysowanie
let wynik = { kandydaci: [], bezWyceny: [] };
let grupaRozliczeniowa = null;            // kod grupy, której dotyczą kafle i podsumowanie

/** Czy kwota jest należna: tylko komplet warunków albo zgodność do potwierdzenia. */
const spelnia = (k) => k.status === 'ok' || k.status === 'sprawdz';
const wybrany = () => wynik.kandydaci.find((k) => k.grupa.k === grupaRozliczeniowa) || null;
const sumaDoliczen = () => PRODUKTY.filter((p) => stan.doliczenia.has(p.prod))
  .reduce((suma, p) => suma + (Number(p.pkt) || 0), 0);

/** Punkty wybranej grupy z osobodniami, doliczeń i razem — jedno źródło dla kafli i podsumowania. */
function policzSumy() {
  const k = wybrany();
  const grupa = k ? k.punkty + (k.dodatek ? k.dodatek.punkty : 0) : 0;
  const doliczenia = sumaDoliczen();
  return { k, grupa, doliczenia, razem: grupa + doliczenia, nalezna: !k || spelnia(k) };
}

/** Kandydaci po filtrach z ekranu. */
function widoczniKandydaci() {
  const tylkoSpelnione = $('#f-tylko-ok').checked;
  const pokazWykluczone = $('#f-blok').checked;
  const wymagajZasadniczego = $('#f-zas').checked && stan.zasadnicze;
  const zasTrafione = (k) => k.wariant.pozycje.some((p) =>
    p.typ === 'zas' && !p.ogolna && (p.mam > 0 || p.przezNadrzedny.length));
  return wynik.kandydaci.filter((k) => {
    if (k.status === 'blok') return pokazWykluczone && !tylkoSpelnione;
    if (k.status === 'part') return !tylkoSpelnione && (!wymagajZasadniczego || zasTrafione(k));
    return true;
  });
}

/**
 * Liczy kandydatów i ustala grupę rozliczeniową: wskazaną przez użytkownika, jeśli jest
 * widoczna, a w pozostałych przypadkach pierwszą z listy (najlepszą po ostatniej zmianie).
 */
function przeliczPrzypadek() {
  wynik = silnik.ocenPrzypadek(STANY[stan.prawo].katalog, stan);
  const widoczni = widoczniKandydaci();
  const doRozliczenia = widoczni.find((k) => k.grupa.k === stan.wskazanaGrupa) || widoczni[0];
  grupaRozliczeniowa = doRozliczenia ? doRozliczenia.grupa.k : null;
  return widoczni;
}

function leadHtml() {
  const { kandydaci, bezWyceny } = wynik;
  const pominiete = bezWyceny.length
    ? ` Pominięto grupy bez wyceny w tym trybie: ${bezWyceny.map(esc).join(', ')}.` : '';
  if (!kandydaci.length) {
    return `Brak kandydatów — dodaj rozpoznanie zasadnicze albo procedurę w poprzednich krokach.${pominiete}`;
  }
  return `Przeszukano <strong>${KATALOG.grupy.length}</strong> grup zarządzenia. Pasuje <strong>${kandydaci.length}</strong>,
    w tym <strong>${kandydaci.filter(spelnia).length}</strong> ze spełnionymi warunkami. Tryb: ${TRYB_OPIS[stan.tryb]}.${pominiete}`;
}

function rysujWynik() {
  const widoczni = przeliczPrzypadek();
  $('#podsum-lead').innerHTML = leadHtml();
  $('#lista').innerHTML = widoczni.map(kartaGrupy).join('')
    || '<div class="pusto">Nic nie pasuje przy obecnych filtrach.</div>';
  rysujKafle('#kafle');
}

/* ---------- karta grupy ---------- */

/** Przyciski brakujących kodów; powyżej 14 ukryte, z filtrem i „pokaż wszystkie”. */
function propozycjeHtml(klucz, { typ, brakujace }) {
  const slownik = slownikTypu(typ);
  const rozwinieta = rozwinietePropozycje.has(klucz);
  const ile = brakujace.length;
  const przyciski = brakujace.map((kod, i) => {
    const nazwa = slownik[kod] || '';
    return `<button class="prop${i >= PROPOZYCJE_NA_START ? ' ukryta' : ''}" data-dodaj="${esc(kod)}" data-typ="${typ}"
              title="${esc(nazwa)}">${esc(kod)} <b>${esc(nazwa.slice(0, 46))}</b></button>`;
  }).join('');
  const sterowanie = ile > PROPOZYCJE_NA_START
    ? `<div class="prop-ster"><input type="search" class="prop-filtr" placeholder="Filtruj ${ile} kodów tej listy (kod lub nazwa)…">
         <button class="btn mini prop-wszystkie" data-klucz="${esc(klucz)}" data-ile="${ile}">${etykietaRozwijania(rozwinieta, ile)}</button></div>`
    : '';
  return `${sterowanie}<div class="propozycje${rozwinieta ? ' wszystkie' : ''}">${przyciski}</div>`;
}
const etykietaRozwijania = (rozwinieta, ile) => (rozwinieta ? 'zwiń listę' : `pokaż wszystkie ${ile}`);

function pozycjaHtml(p, klucz) {
  const nadrzedne = p.przezNadrzedny.map(([kod, n]) => `${esc(kod)} → ${esc(n)}`).join(', ');
  return `<li><span class="mark ${p.ok ? 'y' : 'n'}">${p.ok ? '✓' : '✗'}</span>
    <div class="wtresc"><div class="co">${esc(p.tekst)}</div>
      <div class="ile">wskazano ${p.mam} z wymaganych ${p.minimum}${p.trafione.length ? ` — ${p.trafione.map(esc).join(', ')}` : ''}</div>
      ${nadrzedne ? `<div class="ile" style="color:var(--serious)">na liście jest kod nadrzędny: ${nadrzedne} — nie zaliczono automatycznie</div>` : ''}
      ${!p.ok && p.brakujace.length ? propozycjeHtml(klucz, p) : ''}</div></li>`;
}

function naglowekKarty({ grupa: g, status, zastrzezenia, liczbaWariantow, punkty, opisStawki }) {
  const { ikona, opis } = STATUSY[status];
  const zabiegowa = /\*\s*$/.test(g.n) ? '<span title="grupa zabiegowa" style="color:var(--muted)"> ✱</span>' : '';
  const meta = [g.sec, `katalog ${g.cat}`, g.kto, liczbaWariantow > 1 && `${liczbaWariantow} warianty warunku`];
  return `<div class="ghead">
      <div class="gkod">${esc(g.k)}<small>${esc(g.prod || '')}</small></div>
      <div class="gnazwa">${esc(g.n)}${zabiegowa}
        <div class="meta">${meta.filter(Boolean).map(esc).join(' · ')}</div>
        <div style="margin-top:6px"><span class="badge ${status}">${ikona} ${opis}</span>
          ${zastrzezenia.map((z) => `<span class="badge warn" style="margin-left:5px">! ${esc(z)}</span>`).join('')}</div>
      </div>
      <div class="gwart"><b>${fmtPkt(punkty)} pkt</b><small>${fmtPln(naPln(punkty))} PLN</small>
        ${opisStawki ? `<small class="stawka">${esc(opisStawki)}</small>` : ''}</div>
    </div>`;
}

const dodatekHtml = ({ dni, stawka, punkty }) =>
  `<div class="ile" style="margin-top:10px">Pobyt ponad ryczałt grupy: ${dni} osobodni × ${fmtPkt(stawka)} pkt =
     <strong style="color:var(--ink)">${fmtPkt(punkty)} pkt</strong> (${fmtPln(naPln(punkty))} PLN)</div>`;

function kartaGrupy(k) {
  const g = k.grupa;
  const otwarta = (przelaczoneKarty.get(g.k) ?? g.k === grupaRozliczeniowa) ? ' open' : '';
  return `<article class="grupa ${k.status}${otwarta}" data-grupa="${esc(g.k)}">
    ${naglowekKarty(k)}
    <div class="gbody">
      <ul class="wym">${k.wariant.pozycje.map((p, i) => pozycjaHtml(p, `${g.k}|${i}`)).join('')}</ul>
      ${k.dodatek ? dodatekHtml(k.dodatek) : ''}
      <div class="warunek"><strong>Warunki rozliczenia — zał. 9 (tekst źródłowy)</strong>${esc(g.war || 'brak w załączniku')}</div>
      ${g.uw ? `<div class="warunek"><strong>Uwagi — zał. 1</strong>${esc(g.uw)}</div>` : ''}
      <div class="ile" style="margin-top:10px">Wymagania odczytane: ${esc(k.zrodloWymagan)}.
        ${g.pts.days ? `Grupa finansuje ${g.pts.days} dni pobytu.` : ''}</div>
      <div style="margin-top:12px"><button class="btn mini" data-wybierz="${esc(g.k)}">Ustaw jako grupę rozliczeniową</button></div>
    </div></article>`;
}

/* ---------- obsługa kart: jeden nasłuch na całą listę ---------- */

/** Filtr działa na wszystkich kodach listy, także ukrytych; pusty filtr przywraca widok. */
function filtrujPropozycje(pole) {
  const fraza = bezOgonkow(pole.value.trim());
  const lista = pole.closest('.prop-ster').nextElementSibling;
  lista.classList.toggle('filtr', fraza.length > 0);
  lista.querySelectorAll('.prop').forEach((b) => {
    const tekst = bezOgonkow(`${b.dataset.dodaj} ${b.title}`);
    b.classList.toggle('pasuje', fraza.length > 0 && tekst.includes(fraza));
  });
}

function przelaczPropozycje(przycisk) {
  const { klucz, ile } = przycisk.dataset;
  const rozwinieta = !rozwinietePropozycje.delete(klucz);
  if (rozwinieta) rozwinietePropozycje.add(klucz);
  przycisk.closest('.prop-ster').nextElementSibling.classList.toggle('wszystkie', rozwinieta);
  przycisk.textContent = etykietaRozwijania(rozwinieta, ile);
}

$('#lista').addEventListener('click', (e) => {
  const znajdz = (selektor) => e.target.closest(selektor);
  const propozycja = znajdz('[data-dodaj]'), rozwin = znajdz('.prop-wszystkie'), wybierz = znajdz('[data-wybierz]');
  if (propozycja) {
    dodajKod(propozycja.dataset.typ, propozycja.dataset.dodaj);
    odswiezChipy();
    rysujWynik();
  } else if (rozwin) {
    przelaczPropozycje(rozwin);
  } else if (wybierz) {
    stan.wskazanaGrupa = wybierz.dataset.wybierz;
    rysujWynik();
  } else if (znajdz('.ghead')) {
    const karta = znajdz('.grupa');
    przelaczoneKarty.set(karta.dataset.grupa, karta.classList.toggle('open'));
  }
});
$('#lista').addEventListener('input', (e) => {
  if (e.target.matches('.prop-filtr')) filtrujPropozycje(e.target);
});
$$('#f-tylko-ok,#f-zas,#f-blok').forEach((filtr) => filtr.addEventListener('change', rysujWynik));

/* ---------- kafle z kwotami ---------- */
const kafelHtml = ({ etykieta, wartosc, opis, klasa = '', styl = '' }) =>
  `<div class="kafel ${klasa}"><div class="lab">${etykieta}</div>
     <div class="val"${styl ? ` style="${styl}"` : ''}>${wartosc}</div><div class="sub">${opis}</div></div>`;

function rysujKafle(selektor) {
  const { k, grupa, doliczenia, razem, nalezna } = policzSumy();
  const opisPunktow = k && k.dodatek ? `w tym ${fmtPkt(k.dodatek.punkty)} pkt osobodni`
    : esc((k && k.opisStawki) || TRYB_OPIS[stan.tryb]);
  $(selektor).innerHTML = [
    { etykieta: 'Grupa rozliczeniowa', wartosc: k ? esc(k.grupa.k) : '—', styl: 'font-size:26px',
      opis: k ? esc(k.grupa.n.slice(0, 42)) : 'brak kandydata' },
    { etykieta: 'Punkty grupy', wartosc: fmtPkt(grupa), opis: opisPunktow },
    { etykieta: 'Doliczenia', wartosc: fmtPkt(doliczenia), opis: `${stan.doliczenia.size} pozycji z zał. 2 i 3` },
    { etykieta: nalezna ? 'Razem' : 'Razem — warunki niespełnione', wartosc: fmtPln(naPln(razem)), klasa: 'hero',
      opis: `${fmtPkt(razem)} pkt × ${fmtPln(stan.cena)} PLN/pkt` }
  ].map(kafelHtml).join('');
}
