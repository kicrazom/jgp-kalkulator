# JGP Pulmonologia — kalkulator rozliczeniowy

Kreator w pięciu krokach: pacjent i umowa, rozpoznania ICD-10, procedury ICD-9, pasujące grupy JGP
z weryfikacją warunków zał. 9, doliczenia z zał. 2 i 3. Wynikiem budowy jest jeden plik HTML,
który działa offline, niczego nie zapisuje i nie łączy się z siecią.

Narzędzie pomocnicze. Rozstrzyga pełny tekst warunku z zał. 9 i grupowanie w systemie NFZ.

## Budowa i testy

```bash
python3 narzedzia/zbuduj.py      # składa dist/index_v<wersja>.html; tylko biblioteka standardowa
node --test testy/*.test.js      # testy silnika; Node 18 lub nowszy, bez instalowania pakietów
```

## Układ

| Ścieżka | Zawartość |
|---|---|
| `dane/katalog.json` | grupy, warunki, listy kodów, stawki; `meta` = wersja i data |
| `dane/slownik_icd.json` | pełne słowniki ICD-10 i ICD-9 PL, tylko do wyszukiwania |
| `src/js/10_slownik.js` | słowniki i stany prawne |
| `src/js/20_silnik.js` | ocena warunków i wycena; bez DOM i bez zmiennych globalnych |
| `src/js/30_stan.js` … `70_doliczenia.js` | ekran, po jednym pliku na obszar |
| `src/js/90_brama.js` | kod dostępu egzemplarzy imiennych; w wersji autorskiej nieaktywny |
| `src/szablon.html`, `src/styl.css` | strona i wygląd |

Pliki JS są łączone w kolejności numerów w nazwach.

## Stawki w `pts`

`h` hospitalizacja, `hp` planowa, `ld` leczenie jednego dnia, `pd` pobyt dzienny ≤ 12 h,
`d0`/`d1`/`d2` pobyt 0, 1 i 2 dni, `days` dni w ryczałcie, `od` osobodzień ponad ryczałt.
`null` oznacza brak wartości w danych, nigdy zero.

## Autorzy

- dr n. med. Łukasz Minarowski, ORCID [0000-0002-2536-3508](https://orcid.org/0000-0002-2536-3508)
- Joanna Maksymowicz-Jaroszuk, ORCID [0009-0003-3801-6710](https://orcid.org/0009-0003-3801-6710)

Zakład Fizjopatologii Oddychania, Uniwersytet Medyczny w Białymstoku

## Licencja

Wszelkie prawa zastrzeżone; korzystanie za zgodą autorów. Licencja publiczna nie została jeszcze wybrana.
