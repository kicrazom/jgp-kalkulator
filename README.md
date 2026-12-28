# JGP Pulmonologia — kalkulator rozliczeniowy

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25725026.svg)](https://doi.org/10.5281/zenodo.25725026)

Prosty kalkulator ułatwiający rozliczanie hospitalizacji pacjentów pulmonologicznych zgodnie
z aktualnym zarządzeniem Prezesa NFZ (46/2026/DSOZ ze zmianami 74/2026/DSOZ i 102/2026/DSOZ).

Podajesz rozpoznania ICD-10, procedury ICD-9 i czas pobytu. Kalkulator pokazuje pasujące grupy JGP,
ich wartość, spełnione i brakujące warunki oraz możliwe doliczenia.

**Wersja online:** https://pneumolog.pl/jgp/

**Cytowanie:** Minarowski Ł., Maksymowicz-Jaroszuk J. JGP Pulmonologia — kalkulator rozliczeniowy, wersja 1.4 (2026).
https://doi.org/10.5281/zenodo.25725027

DOI wszystkich wersji (prowadzi do najnowszej): https://doi.org/10.5281/zenodo.25725026

- Działa w przeglądarce, także bez internetu: to jeden plik HTML.
- Niczego nie wysyła. Nie wpisuj danych pozwalających zidentyfikować pacjenta, nie są potrzebne.
- Pozwala też podejrzeć stawki z projektu zarządzenia z 16.12.2026, planowanego od 1.01.2027.

To narzędzie pomocnicze. O rozliczeniu rozstrzyga pełny tekst zarządzenia i grupowanie w systemie NFZ.

## Budowa i testy

```bash
python3 narzedzia/zbuduj.py      # składa dist/index_v<wersja>.html; tylko biblioteka standardowa
node --test testy/*.test.js      # testy silnika; Node 18 lub nowszy, bez instalowania pakietów
python3 narzedzia/porownaj_nfz.py ZAL_1A.xlsx ZAL_9.xlsx   # różnice względem plików NFZ; wymaga openpyxl
```

## Nowe zarządzenie NFZ

1. Pobierz załączniki z [Bazy Aktów Własnych](https://baw.nfz.gov.pl/) i uruchom `porownaj_nfz.py`.
   Grupa z kilkoma wierszami ma warianty z różnymi datami obowiązywania: sprawdź, który dotyczy dnia wypisu.
2. Popraw `dane/katalog.json` (także `wym`, jeśli zmienił się tekst warunku), wersję i datę w `meta`,
   `CITATION.cff` i `CHANGELOG.md`.
3. Po scaleniu zmian opublikuj wydanie `vX.Y`. GitHub Actions uruchomi testy i podmieni plik na stronie.

## Układ

| Ścieżka | Zawartość |
|---|---|
| `dane/katalog.json` | grupy, warunki, listy kodów, stawki; `meta` = wersja i data |
| `dane/slownik_icd.json` | pełne słowniki ICD-10 i ICD-9 PL, tylko do wyszukiwania |
| `src/js/10_slownik.js` | słowniki i stany prawne |
| `src/js/20_silnik.js` | ocena warunków i wycena; bez DOM i bez zmiennych globalnych |
| `src/js/30_stan.js` … `70_doliczenia.js` | ekran, po jednym pliku na obszar |
| `src/szablon.html`, `src/styl.css` | strona i wygląd |

Pliki JS są łączone w kolejności numerów w nazwach.

## Stawki w `pts`

`h` hospitalizacja, `hp` planowa, `ld` leczenie jednego dnia, `pd` pobyt dzienny ≤ 12 h,
`d0`/`d1`/`d2` pobyt 0, 1 i 2 dni, `days` dni w ryczałcie, `od` osobodzień ponad ryczałt.
`null` oznacza brak wartości w danych, nigdy zero.

## Autorzy

- dr n. med. Łukasz Minarowski, ORCID [0000-0002-2536-3508](https://orcid.org/0000-0002-2536-3508)
- dr n. zdr. Joanna Maksymowicz-Jaroszuk, ORCID [0009-0003-3801-6710](https://orcid.org/0009-0003-3801-6710)

Zakład Fizjopatologii Oddychania, Uniwersytet Medyczny w Białymstoku

## Licencja

Kod: [GNU AGPL 3.0 lub późniejsza](LICENSE) (AGPL-3.0-or-later). Możesz używać, kopiować i zmieniać kalkulator;
udostępniając innym zmienioną wersję, także przez sieć, udostępnij jej kod na tej samej licencji.

Licencja nie obejmuje:
- treści załączników do zarządzeń Prezesa NFZ w `dane/katalog.json` (materiały urzędowe),
- słowników w `dane/slownik_icd.json`: źródło HL7 Poland [pl-fhir-base](https://github.com/HL7-Poland/pl-fhir-base),
  klasyfikacja ICD-10 © WHO.
