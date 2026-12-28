/* ====================== DOLICZENIA I PODSUMOWANIE (krok 5) ====================== */

function wierszProduktu(p, zakresy = null) {
  const zaznaczony = stan.doliczenia.has(p.prod) ? 'checked' : '';
  return `<tr><td><label class="chk"><input type="checkbox" data-prod="${esc(p.prod)}" ${zaznaczony}>
      <span>${esc(p.n)}<br><small style="color:var(--muted);font-family:ui-monospace,Menlo,monospace">${esc(p.prod)}</small></span></label></td>
    ${zakresy === null ? '' : `<td style="font-size:12px;color:var(--ink-2)">${zakresy}</td>`}
    <td class="num">${fmtPkt(p.pkt)}</td><td class="num">${fmtPln(naPln(p.pkt))}</td></tr>`;
}

const zakresyProduktu = (p) =>
  [p.pluc && 'choroby płuc', p.plucSpec && 'specjalist.', p.dzieciSpec && 'dzieci spec.'].filter(Boolean).join(', ') || '—';

function rysujDoliczenia() {
  $('#t-sum').innerHTML = KATALOG.doSumowania.filter((p) => p.pluc).map((p) => wierszProduktu(p)).join('');
  $('#t-odr').innerHTML = KATALOG.odrebne.map((p) => wierszProduktu(p, zakresyProduktu(p))).join('');
  odswiezPodsumowanie();
}

function odswiezPodsumowanie() {
  rysujKafle('#kafle2');
  $('#pods').textContent = tekstPodsumowania();
}

$$('#t-sum,#t-odr').forEach((tabela) => tabela.addEventListener('change', (e) => {
  const { prod } = e.target.dataset;
  if (e.target.checked) stan.doliczenia.add(prod); else stan.doliczenia.delete(prod);
  odswiezPodsumowanie();
}));

/* ---------- tekst do skopiowania ---------- */
const kodyZNazwami = (kody, slownik) =>
  kody.map((kod) => `${kod} ${slownik[kod] || ''}`.trim()).join('; ') || '—';

const liniePrzypadku = () => [
  'ROZLICZENIE JGP — PULMONOLOGIA',
  `Podstawa: ${STANY[stan.prawo].opis} (kalkulator v${KATALOG.meta.wersja})`,
  '',
  `Zakres umowy: ${$('#zakres').selectedOptions[0].text}`,
  `Tryb: ${TRYB_OPIS[stan.tryb]}   Wiek: ${stan.wiek ?? '—'} lat   Pobyt: ${stan.pobytDni ?? '—'} dni${stan.zgon ? ' (zgon, tryb wypisu 9)' : ''}`,
  `Cena punktu: ${fmtPln(stan.cena)} PLN`,
  '',
  `Rozpoznanie zasadnicze: ${kodyZNazwami(stan.zasadnicze ? [stan.zasadnicze] : [], SLOWNIK.icd10)}`,
  `Współistniejące: ${kodyZNazwami(stan.wspolistniejace, SLOWNIK.icd10)}`,
  `Procedury: ${kodyZNazwami(stan.procedury, SLOWNIK.icd9)}`
];

function linieGrupy(k) {
  if (!k) return ['', '--- GRUPA ---', 'brak wskazanej grupy'];
  const zastrzezenia = k.zastrzezenia.length ? ` (${k.zastrzezenia.join('; ')})` : '';
  const linie = [
    '', '--- GRUPA ---',
    `${k.grupa.k} — ${k.grupa.n}   [${k.grupa.prod}]`,
    `Status warunków: ${STATUSY[k.status].opis}${zastrzezenia}`,
    ...k.wariant.pozycje.map((p) => `  ${p.ok ? '[x]' : '[ ]'} ${p.tekst} — wskazano ${p.mam}/${p.minimum}`),
    `Wartość grupy: ${fmtPkt(k.punkty)} pkt${k.opisStawki ? ` (${k.opisStawki})` : ''}`
  ];
  if (k.dodatek) {
    linie.push(`Osobodni ponad ryczałt: ${k.dodatek.dni} × ${fmtPkt(k.dodatek.stawka)} = ${fmtPkt(k.dodatek.punkty)} pkt`);
  }
  return linie;
}

function linieDoliczen() {
  const wybrane = PRODUKTY.filter((p) => stan.doliczenia.has(p.prod));
  if (!wybrane.length) return [];
  return ['', '--- DOLICZENIA ---', ...wybrane.map((p) => `  ${p.prod}  ${p.n} — ${fmtPkt(p.pkt)} pkt`)];
}

function tekstPodsumowania() {
  const { k, razem, nalezna } = policzSumy();
  const etykieta = nalezna ? 'RAZEM' : 'WARUNKI GRUPY NIESPEŁNIONE — kwota tylko orientacyjna';
  return [
    ...liniePrzypadku(), ...linieGrupy(k), ...linieDoliczen(),
    '', `${etykieta}: ${fmtPkt(razem)} pkt = ${fmtPln(naPln(razem))} PLN`,
    '', 'Rozstrzyga pełny tekst warunku rozliczenia z zał. 9 oraz grupowanie w systemie NFZ.'
  ].join('\n');
}

$('#kopiuj').addEventListener('click', async () => {
  const przycisk = $('#kopiuj');
  try {
    await navigator.clipboard.writeText($('#pods').textContent);
    przycisk.textContent = 'Skopiowano ✓';
  } catch (blad) {   // brak dostępu do schowka, np. strona po http
    przycisk.textContent = 'Zaznacz i skopiuj ręcznie';
  }
  setTimeout(() => { przycisk.textContent = 'Kopiuj podsumowanie'; }, 2200);
});
$('#drukuj').addEventListener('click', () => window.print());
