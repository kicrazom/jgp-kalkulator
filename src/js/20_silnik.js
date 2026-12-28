/* ====================== SILNIK ======================
 * Czysta logika: warunki z zał. 9 + dane pacjenta -> ocenione grupy JGP.
 * Plik nie dotyka DOM, nie czyta zmiennych globalnych i nie zmienia katalogu,
 * dlatego testy uruchamiają go w Node bez przeglądarki.
 */
function utworzSilnik(listaOgolna) {
  const ETYKIETA_TYPU = {
    proc: 'procedura ICD-9',
    zas: 'rozpoznanie zasadnicze ICD-10',
    wsp: 'rozpoznanie współistniejące ICD-10'
  };
  const ZRODLO_STRUKTURA = 'zał. 9 (struktura)';
  const ZRODLO_HEURYSTYKA = 'heurystyka z list zał. 9';

  /* ---------- odczyt warunków z danych i z wolnego tekstu ---------- */

  /** Zbiera progi {op, val} pasujące do wzorca, np. "wiek > 17 r.ż.". */
  const czytajProgi = (tekst, wzorzec) =>
    Array.from((tekst || '').matchAll(wzorzec), ([, op, val]) => ({ op, val: Number(val) }));

  /** Zamienia pary ["<", 2] z danych na {op, val}. */
  const naProgi = (pary) => (pary || []).map(([op, val]) => ({ op, val }));

  function elementZDanych({ n, t, l, ge }) {
    const ogolna = l.includes('LO');
    const nazwa = ogolna ? 'dowolny kod z Listy Ogólnej' : l.join(' lub ');
    return {
      tekst: `${ge ? '≥' : ''}${n}×${nazwa} (${ETYKIETA_TYPU[t]})`,
      minimum: n, coNajmniej: Boolean(ge), listy: l, typ: t, ogolna
    };
  }

  /** Wymagania z pola `wym` — warunki przepisane z zał. 9 wariant po wariancie. */
  const wymaganiaZDanych = (grupa) => ({
    zrodlo: ZRODLO_STRUKTURA,
    warianty: grupa.wym.map((w) => ({
      wiek: naProgi(w.wiek), pobyt: naProgi(w.pobyt), klin: w.klin || '',
      elementy: w.el.map(elementZDanych)
    }))
  });

  const LICZEBNIKI = {
    'jednej': 1, 'jedną': 1, 'jednym': 1, 'dwóch': 2, 'dwie': 2, 'dwoma': 2,
    'trzech': 3, 'trzy': 3, 'czterech': 4, 'cztery': 4, 'pięciu': 5, 'sześciu': 6
  };
  const RE_KROTNOSC = new RegExp(`(?:co najmniej\\s+)?(\\d+|${Object.keys(LICZEBNIKI).join('|')})`
    + '\\s+procedur\\w*\\s+z\\s+listy\\s+(?:procedur\\s+|dodatkowej\\s+)?([A-Za-z0-9]+)', 'gi');

  /**
   * Odczytuje z tekstu warunku, ile procedur wymaga dana lista. Wynik tylko PODNOSI
   * próg, więc błąd odczytu daje wynik ostrożniejszy, nigdy zawyżony.
   */
  function krotnosciZTekstu(tekst) {
    const wynik = {};
    for (const [, ile, lista] of (tekst || '').matchAll(RE_KROTNOSC)) {
      const liczba = Number(ile) || LICZEBNIKI[ile.toLowerCase()] || 1;
      wynik[lista] = Math.max(wynik[lista] || 1, liczba);
    }
    return wynik;
  }

  /** Grupy bez pola `wym`: po ≥1 pozycji z każdej listy, z krotnością z tekstu warunku. */
  function wymaganiaZastepcze(grupa) {
    const krotnosci = krotnosciZTekstu(grupa.war);
    const elementy = Object.keys(grupa.L || {}).map((klucz) => {
      const [lista, typ] = klucz.split('|');
      const minimum = typ === 'proc' ? (krotnosci[lista] || 1) : 1;
      return { tekst: `≥${minimum}×${lista} (${ETYKIETA_TYPU[typ]})`,
        minimum, coNajmniej: true, listy: [lista], typ };
    });
    const wariant = {
      elementy, klin: '',
      wiek: czytajProgi(grupa.war, /wiek\s*([<>])\s*(\d+)\s*r/gi),
      pobyt: czytajProgi(grupa.war, /czas\s+pobytu\s*([<>])\s*(\d+)\s*dni/gi)
    };
    return { zrodlo: ZRODLO_HEURYSTYKA, warianty: elementy.length ? [wariant] : [] };
  }

  /* ---------- pamięć podręczna: warunki i zbiory kodów są stałe dla grupy ---------- */

  const pamiecWymagan = new WeakMap();
  const pamiecZbiorow = new WeakMap();

  function zPamieci(pamiec, klucz, oblicz) {
    if (!pamiec.has(klucz)) pamiec.set(klucz, oblicz());
    return pamiec.get(klucz);
  }

  const wymaganiaGrupy = (grupa) => zPamieci(pamiecWymagan, grupa,
    () => (grupa.wym ? wymaganiaZDanych(grupa) : wymaganiaZastepcze(grupa)));

  /** Zbiór kodów dopuszczonych przez element (suma wskazanych list grupy). */
  const dozwoloneKody = (grupa, element) => zPamieci(pamiecZbiorow, element, () =>
    new Set(element.listy.flatMap((lista) =>
      (lista === 'LO' ? [...listaOgolna] : grupa.L[`${lista}|${element.typ}`] || []))));

  /* ---------- ocena warunków ---------- */

  /** Kody nadrzędne: ICD-10 "C39.8" -> ["C39"]; ICD-9 "88.381" -> ["88.38", "88.3"]. */
  function kodyNadrzedne(kod, typ) {
    if (typ !== 'proc') return kod.includes('.') ? [kod.split('.')[0]] : [];
    const wynik = [];
    for (let biezacy = kod; /\.\d{2,}$/.test(biezacy);) {
      biezacy = biezacy.slice(0, -1);
      wynik.push(biezacy);
    }
    return wynik;
  }

  /** Kody pacjenta danego typu; rozpoznanie zasadnicze nie liczy się drugi raz jako współistniejące. */
  function kodyPacjenta(dane, typ) {
    if (typ === 'proc') return dane.procedury;
    if (typ === 'wsp') return dane.wspolistniejace.filter((kod) => kod !== dane.zasadnicze);
    return dane.zasadnicze ? [dane.zasadnicze] : [];
  }

  /** Kody, których NADRZĘDNY jest na liście (C39.8 wobec C39): raport, bez zaliczenia. */
  const trafieniaPrzezNadrzedny = (kody, dozwolone, typ) => kody
    .filter((kod) => !dozwolone.has(kod))
    .map((kod) => [kod, kodyNadrzedne(kod, typ).find((n) => dozwolone.has(n))])
    .filter(([, nadrzedny]) => nadrzedny);

  /** Sprawdza pojedynczy element wymagania wobec danych pacjenta. */
  function ocenElement(grupa, element, dane) {
    const { typ, ogolna, minimum } = element;
    const dozwolone = dozwoloneKody(grupa, element);
    const kody = kodyPacjenta(dane, typ);
    const trafione = kody.filter((kod) => dozwolone.has(kod));
    const doPominiecia = new Set(typ === 'wsp' ? [...trafione, dane.zasadnicze] : trafione);
    return {
      ...element,
      ok: trafione.length >= minimum,
      mam: trafione.length,
      trafione,
      // Lista Ogólna ma 2750 kodów — nie podpowiadamy ich przyciskami.
      brakujace: ogolna ? [] : [...dozwolone].filter((kod) => !doPominiecia.has(kod)),
      przezNadrzedny: ogolna ? [] : trafieniaPrzezNadrzedny(kody, dozwolone, typ),
      rozmiarListy: dozwolone.size
    };
  }

  /** true / false, a null gdy nie ma progu albo nie podano wartości. */
  function progiSpelnione(progi, wartosc) {
    if (!progi.length || wartosc === null || wartosc === undefined || wartosc === '') return null;
    return progi.every(({ op, val }) => (op === '>' ? wartosc > val : wartosc < val));
  }

  /** Ocenia jeden wariant warunku: kody, wiek i czas pobytu. */
  function ocenWariant(grupa, wariant, dane) {
    const pozycje = wariant.elementy.map((e) => ocenElement(grupa, e, dane));
    const zgonZwalnia = Boolean(grupa.zgon && dane.zgon);
    return {
      ...wariant,
      pozycje,
      spelniony: pozycje.length > 0 && pozycje.every((p) => p.ok),
      trafien: pozycje.reduce((suma, p) => suma + Math.min(p.mam, p.minimum), 0),
      brakow: pozycje.filter((p) => !p.ok).length,
      wiekOk: progiSpelnione(wariant.wiek, dane.wiek),
      pobytOk: zgonZwalnia ? true : progiSpelnione(wariant.pobyt, dane.pobytDni)
    };
  }

  /** Najlepszy wariant: wiek, komplet kodów, czas pobytu, brak kryterium klinicznego, braki. */
  const porownajWarianty = (a, b) =>
    ((a.wiekOk === false) - (b.wiekOk === false)) || (b.spelniony - a.spelniony)
    || ((a.pobytOk === false) - (b.pobytOk === false)) || (Boolean(a.klin) - Boolean(b.klin))
    || (a.brakow - b.brakow) || (b.trafien - a.trafien);

  const opisProgu = (progi, jednostka) => `${progi.map((o) => `${o.op} ${o.val}`).join(' i ')} ${jednostka}`;

  /** Status i zastrzeżenia wariantu. Brak danych nigdy nie daje statusu „ok”. */
  function ustalStatus(wariant, heurystyka, zlyWiek) {
    const zastrzezenia = [];
    let status = 'part';
    if (wariant.spelniony) status = heurystyka ? 'sprawdz' : 'ok';
    const obniz = (na, powod) => { zastrzezenia.push(powod); if (wariant.spelniony) status = na; };
    const progWieku = opisProgu(wariant.wiek, 'r.ż.');
    const progPobytu = opisProgu(wariant.pobyt, 'dni');

    if (wariant.klin) obniz('sprawdz', `potwierdź: ${wariant.klin}`);
    if (wariant.wiek.length && wariant.wiekOk === null) obniz('sprawdz', `podaj wiek — warunek ${progWieku}`);
    if (wariant.pobyt.length && wariant.pobytOk === null) obniz('sprawdz', `podaj czas pobytu — warunek ${progPobytu}`);
    if (wariant.pobytOk === false) obniz('warn', `czas pobytu poza warunkiem grupy (${progPobytu})`);
    if (wariant.wiekOk === false || zlyWiek) {
      status = 'blok';
      zastrzezenia.push('wiek pacjenta poza zakresem grupy');
    }
    if (wariant.pozycje.some((p) => p.przezNadrzedny.length)) {
      zastrzezenia.push('kod podrzędny wobec pozycji listy — nie zaliczono, sprawdź w zał. 9');
    }
    return { status, zastrzezenia };
  }

  /** Czy grupa jest przeznaczona dla innej populacji (dorośli / dzieci). */
  const zlaPopulacja = (grupa, wiek) =>
    wiek !== null && grupa.kto === (wiek < 18 ? 'dorośli' : 'dzieci');

  /** Trafienie rozpoznania zasadniczego waży najwięcej, dalej odsetek spełnionych pozycji. */
  function policzTrafnosc({ pozycje }) {
    const zasTrafione = pozycje.some((p) => p.typ === 'zas' && !p.ogolna && p.mam > 0);
    return (zasTrafione ? 2 : 0) + pozycje.filter((p) => p.ok).length / pozycje.length;
  }

  /** Ocenia grupę wobec danych pacjenta; null, gdy grupa nie dotyczy przypadku. */
  function ocenGrupe(grupa, dane) {
    const { zrodlo, warianty } = wymaganiaGrupy(grupa);
    const oceny = warianty.map((w) => ocenWariant(grupa, w, dane));
    // Trafienie wyłącznie w Listę Ogólną nic nie mówi o grupie, więc go nie liczymy.
    const trafia = (p) => !p.ogolna && (p.mam > 0 || p.przezNadrzedny.length > 0);
    if (!oceny.some((w) => w.pozycje.some(trafia))) return null;

    const [wariant] = oceny.sort(porownajWarianty);
    const heurystyka = zrodlo === ZRODLO_HEURYSTYKA;
    return {
      grupa,
      ...ustalStatus(wariant, heurystyka, zlaPopulacja(grupa, dane.wiek)),
      wariant,
      warianty: oceny,
      trafnosc: policzTrafnosc(wariant),
      liczbaWariantow: oceny.length,
      zrodloWymagan: zrodlo,
      heurystyka
    };
  }

  /* ---------- wycena ---------- */

  /** Stawka podstawowa trybu; null = zał. 1 nie wycenia grupy w tym trybie. */
  function stawkaTrybu({ h, hp, ld, pd }, tryb) {
    const stawki = { hosp: h, planowa: hp ?? h, jedenDzien: ld, dzienny: pd };
    return stawki[tryb] ?? null;
  }

  /**
   * Wycena grupy z zał. 1. Dla hospitalizacji (także planowej) trwającej 0, 1 albo 2 dni
   * katalog podaje osobne stawki (d0, d1, d2); puste pole oznacza brak obniżki.
   */
  function wycenGrupe(grupa, { tryb, pobytDni }) {
    const { pts } = grupa;
    const punkty = stawkaTrybu(pts, tryb);
    if (punkty === null) return null;
    const maKrotkie = (tryb === 'hosp' || tryb === 'planowa') && (pts.d1 ?? null) !== null;
    if (!maKrotkie || pobytDni > 2) return { punkty, opisStawki: '' };
    if (pobytDni === null) return { punkty, opisStawki: 'stawka za pobyt ≥ 3 dni — podaj czas pobytu' };
    if (pobytDni === 0 && (pts.d0 ?? null) === null) {
      return { punkty: pts.d1, opisStawki: 'stawka za 1 dzień — za 0 dni jest niższa, sprawdź w zał. 1' };
    }
    return { punkty: pts[`d${pobytDni}`], opisStawki: `stawka za pobyt ${pobytDni}-dniowy` };
  }

  /** Dopłata za osobodni ponad ryczałt — tylko w trybie pełnej hospitalizacji. */
  function osobodniPonadRyczalt({ pts: { days, od } }, { tryb, pobytDni }) {
    if (tryb !== 'hosp' || !days || !od || !pobytDni || pobytDni <= days) return null;
    const dni = pobytDni - days;
    return { dni, stawka: od, punkty: dni * od };
  }

  /* ---------- wybór kandydatów ---------- */

  /** Zakres umowy -> [kolumna zał. 1, wartości oznaczające dostępność]; 1 dorośli, 2 dzieci, 3 obie. */
  const ZAKRESY = {
    pluc: ['pluc', [1, 3]], plucDzieci: ['pluc', [2, 3]],
    plucSpec: ['plucSpec', [1]], plucDzieciSpec: ['dzieciSpec', [1]],
    chirKl: ['chirKl', [1, 3]], chirKlSpec: ['chirKlSpec', [1]], onkKl: ['onkKl', [1]]
  };

  function wZakresie(grupa, zakres) {
    if (!(zakres in ZAKRESY)) return true;   // „wszystkie”
    const [kolumna, dozwolone] = ZAKRESY[zakres];
    return dozwolone.includes(grupa.zak[kolumna]);
  }

  const RANGA = { ok: 0, sprawdz: 1, warn: 2, part: 3, blok: 4 };

  /** Status, potem wartość; wśród niepełnych najpierw trafność, potem wartość. */
  function porownajKandydatow(a, b) {
    const poStatusie = RANGA[a.status] - RANGA[b.status];
    const poTrafnosci = a.status === 'part' ? b.trafnosc - a.trafnosc : 0;
    return poStatusie || poTrafnosci || (b.punkty - a.punkty);
  }

  /** Główna funkcja: posortowani kandydaci i kody grup bez wyceny w wybranym trybie. */
  function ocenPrzypadek(katalog, dane) {
    const kandydaci = [];
    const bezWyceny = [];
    katalog.grupy.filter((g) => wZakresie(g, dane.zakres)).forEach((grupa) => {
      const ocena = ocenGrupe(grupa, dane);
      if (!ocena) return;
      const wycena = wycenGrupe(grupa, dane);
      if (wycena) kandydaci.push({ ...ocena, ...wycena, dodatek: osobodniPonadRyczalt(grupa, dane) });
      else bezWyceny.push(grupa.k);
    });
    return { kandydaci: kandydaci.sort(porownajKandydatow), bezWyceny };
  }

  return { ocenPrzypadek };
}
