/* ====================== SŁOWNIK ICD-10 / ICD-9 PL ======================
 * SLOWNIK_UZUP (HL7 Poland pl-fhir-base + podpodział WHO E10–E14) służy WYŁĄCZNIE
 * do wyszukiwania i opisu kodów. Grupy JGP liczą się tylko z list KATALOG.
 */

/** Łączy nazwy z katalogu NFZ ze słownikiem pełnym; nazwa z katalogu ma pierwszeństwo. */
const polaczSlowniki = (katalog, uzupelnienie) => ({ ...Object.fromEntries(uzupelnienie), ...katalog });

const SLOWNIK = {
  icd10: polaczSlowniki(KATALOG.icd10, SLOWNIK_UZUP.icd10),
  icd9: polaczSlowniki(KATALOG.icd9, SLOWNIK_UZUP.icd9)
};
const LISTA_OGOLNA = new Set(KATALOG.listaOgolna);

/** Czy kod jest na jakiejkolwiek liście grup JGP (tylko wtedy może wpłynąć na grupę). */
const naListachJgp = (kod, ktory) =>
  kod in KATALOG[ktory] || (ktory === 'icd10' && LISTA_OGOLNA.has(kod));

/** Słownik właściwy dla typu pozycji warunku: proc -> ICD-9, zas/wsp -> ICD-10. */
const slownikTypu = (typ) => (typ === 'proc' ? SLOWNIK.icd9 : SLOWNIK.icd10);

/** Stany prawne: projekt nadpisuje tylko grupy, które NFZ oznaczył jako zmienione. */
const STANY = {
  obow: {
    opis: 'stan obowiązujący: zarządzenie 46/2026/DSOZ ze zm. 74/2026 i 102/2026',
    katalog: KATALOG
  },
  projekt: {
    opis: 'PROJEKT zarządzenia NFZ z 16.12.2026 — nie obowiązuje, planowany od 1.01.2027',
    katalog: { ...KATALOG, grupy: KATALOG.grupy.map((g) => (g.projekt ? { ...g, ...g.projekt } : g)) }
  }
};
