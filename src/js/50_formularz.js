/* ====================== FORMULARZ (krok 1 i nagłówek) ====================== */

/** Liczba nieujemna albo null, gdy pole jest puste lub błędne. */
function liczbaLubNull(tekst) {
  const liczba = Number(tekst);
  return tekst === '' || !Number.isFinite(liczba) || liczba < 0 ? null : liczba;
}
/** Dni i lata liczymy w całości: 2,5 dnia to nadal pobyt 2-dniowy. */
const calkowitaLubNull = (tekst) => {
  const liczba = liczbaLubNull(tekst);
  return liczba === null ? null : Math.floor(liczba);
};

function pokazPodstawe() {
  $('#podstawa-naglowek').textContent = STANY[stan.prawo].opis;
  $('#baner-projektu').hidden = stan.prawo !== 'projekt';
}

/** Ustawia pola według stanu; przeglądarka potrafi odtworzyć stare wartości po odświeżeniu. */
function wypelnijFormularz() {
  $('#cena').value = stan.cena.toFixed(2);
  $('#zakres').value = stan.zakres;
  $('#prawo').value = stan.prawo;
  $('#wiek').value = stan.wiek ?? '';
  $('#dni').value = stan.pobytDni ?? '';
  $('#zgon').checked = stan.zgon;
  $$('input[name=tryb]').forEach((r) => { r.checked = r.value === stan.tryb; });
  pokazPodstawe();
}

$('#cena').addEventListener('input', (e) => {
  stan.cena = liczbaLubNull(e.target.value) ?? 0;
  if (stan.krok === KROK_WYNIK) rysujWynik();
  if (stan.krok === KROK_DOLICZENIA) rysujDoliczenia();
});
$('#wiek').addEventListener('input', (e) => { stan.wiek = calkowitaLubNull(e.target.value); });
$('#dni').addEventListener('input', (e) => { stan.pobytDni = calkowitaLubNull(e.target.value); });
$('#zgon').addEventListener('change', (e) => { stan.zgon = e.target.checked; });
$('#zakres').addEventListener('change', (e) => { stan.zakres = e.target.value; });
$('#prawo').addEventListener('change', (e) => { stan.prawo = e.target.value; pokazPodstawe(); });
$('#tryby').addEventListener('change', (e) => { stan.tryb = e.target.value; });

$('#motyw').addEventListener('click', () => {
  const { dataset } = document.documentElement;
  dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark';
});
$('#reset').addEventListener('click', () => {
  Object.assign(stan, nowyPrzypadek());
  rozwinietePropozycje.clear();
  przelaczoneKarty.clear();
  $$('#q-zas,#q-wsp,#q-proc').forEach((pole) => { pole.value = ''; });
  $$('.wyniki').forEach((w) => { w.innerHTML = ''; });
  $$('#i-zas,#i-wsp,#i-proc').forEach((i) => { i.textContent = ''; });
  wypelnijFormularz();
  odswiezChipy();
  idzDo(0);
});
