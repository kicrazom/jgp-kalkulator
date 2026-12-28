/* Testy silnika bez przeglądarki. Uruchomienie: node --test testy/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const projekt = path.join(__dirname, '..');
const katalog = JSON.parse(fs.readFileSync(path.join(projekt, 'dane/katalog.json'), 'utf8'));
const zrodlo = fs.readFileSync(path.join(projekt, 'src/js/20_silnik.js'), 'utf8');
const silnik = new Function(`${zrodlo}; return utworzSilnik;`)()(new Set(katalog.listaOgolna));

const PRZYPADEK = { zakres: 'pluc', tryb: 'hosp', wiek: 60, pobytDni: 5, zgon: false,
  zasadnicze: '', wspolistniejace: [], procedury: [] };
const grupa = (kod) => katalog.grupy.find((g) => g.k === kod);
const znajdz = (kod, dane) => silnik.ocenPrzypadek(katalog, { ...PRZYPADEK, ...dane })
  .kandydaci.find((k) => k.grupa.k === kod);

/** Najmniejszy zestaw kodów spełniający pierwszy wariant grupy. */
function zestawDla(kod) {
  const dane = { zasadnicze: '', wspolistniejace: [], procedury: [] };
  grupa(kod).wym[0].el.forEach(({ n, t, l }) => {
    const kody = l.flatMap((lista) => grupa(kod).L[`${lista}|${t}`]);
    if (t === 'zas') [dane.zasadnicze] = kody;
    else {
      const cel = t === 'proc' ? dane.procedury : dane.wspolistniejace;
      cel.push(...kody.filter((k) => !cel.includes(k) && k !== dane.zasadnicze).slice(0, n));
    }
  });
  return dane;
}

test('D46: komplet kodów daje status ok, brak procedury — niepełny', () => {
  const dane = zestawDla('D46');
  assert.equal(znajdz('D46', dane).status, 'ok');
  assert.equal(znajdz('D46', { ...dane, procedury: dane.procedury.slice(1) }).status, 'part');
});

test('stawka zależy od długości pobytu 0, 1, 2 i ≥ 3 dni', () => {
  const punkty = [0, 1, 2, 3].map((pobytDni) => znajdz('D46', { ...zestawDla('D46'), pobytDni }).punkty);
  assert.deepEqual(punkty, [2136, 2848, 3559, 4271]);
});

test('brak czasu pobytu: pełna stawka z wyraźnym zastrzeżeniem', () => {
  const k = znajdz('D46', { ...zestawDla('D46'), pobytDni: null });
  assert.equal(k.punkty, 4271);
  assert.match(k.opisStawki, /podaj czas pobytu/);
});

test('grupa bez obniżonych stawek zachowuje wartość przy krótkim pobycie', () => {
  assert.equal(znajdz('D36', { ...zestawDla('D36'), pobytDni: 1 }).punkty, 1386);
});

test('grupa spoza sekcji D ma własną stawkę za 0 dni', () => {
  const k = znajdz('S57', { zasadnicze: grupa('S57').L[Object.keys(grupa('S57').L).find((l) => l.endsWith('|zas'))][0], pobytDni: 0 });
  assert.equal(k.punkty, 2053);
});

test('każda grupa ze stawką za 1 dzień ma też stawki za 0 i 2 dni', () => {
  const niepelne = katalog.grupy.filter(({ pts }) => pts.d1 != null && (pts.d0 == null || pts.d2 == null));
  assert.deepEqual(niepelne.map((g) => g.k), []);
});

test('zabiegi u dzieci: stawka planowa, jednodniowa i osobodni', () => {
  const dziecko = { zakres: 'plucDzieci', wiek: 10 };
  const pzd03 = { ...dziecko, procedury: ['33.22'] };
  assert.equal(znajdz('PZD03', { ...pzd03, tryb: 'planowa' }).punkty, 2841);
  assert.equal(znajdz('PZD03', { ...pzd03, tryb: 'jedenDzien', pobytDni: 0 }).punkty, 2625);
  assert.deepEqual(znajdz('PZD04', { ...dziecko, procedury: ['33.26'], pobytDni: 6 }).dodatek,
    { dni: 2, stawka: 906, punkty: 1812 });
});

test('D21 jest dostępna w chorobach płuc specjalistycznych', () => {
  assert.equal(znajdz('D21', { ...zestawDla('D21'), zakres: 'plucSpec' }).status, 'ok');
});

test('tryb bez wyceny w zał. 1 nie dostaje stawki hospitalizacji', () => {
  const wynik = silnik.ocenPrzypadek(katalog, { ...PRZYPADEK, ...zestawDla('D46'), tryb: 'jedenDzien' });
  assert.ok(!wynik.kandydaci.some((k) => k.grupa.k === 'D46'));
  assert.ok(wynik.bezWyceny.includes('D46'));
});

test('osobodni ponad ryczałt tylko w trybie hospitalizacji', () => {
  const dane = { ...zestawDla('D10EF'), pobytDni: 40 };
  assert.deepEqual(znajdz('D10EF', dane).dodatek, { dni: 25, stawka: 441, punkty: 11025 });
  assert.equal(znajdz('D10EF', { ...dane, tryb: 'planowa' }).dodatek, null);
});

test('DU05III wymaga kodu znieczulenia', () => {
  const dane = zestawDla('DU05III');
  assert.equal(znajdz('DU05III', dane).status, 'ok');
  assert.equal(znajdz('DU05III', { ...dane, procedury: dane.procedury.slice(0, 2) }).status, 'part');
});

test('wiek poza zakresem wyklucza grupę, brak wieku nie daje statusu ok', () => {
  const dane = zestawDla('D10EF');
  assert.equal(znajdz('D10EF', { ...dane, wiek: 7 }).status, 'blok');
  assert.equal(znajdz('D10EF', { ...dane, wiek: null }).status, 'sprawdz');
});

test('silnik nie zmienia katalogu', () => {
  const przed = JSON.stringify(katalog);
  const zListami = (g) => g.wym && g.wym[0].el.every((e) => !e.l.includes('LO'));
  katalog.grupy.filter(zListami).forEach((g) => znajdz(g.k, zestawDla(g.k)));
  assert.equal(JSON.stringify(katalog), przed);
});
