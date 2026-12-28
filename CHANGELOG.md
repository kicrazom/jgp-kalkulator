# Zmiany

## 1.4.1 — 28.12.2026

Stawki i reguły bez zmian względem 1.4.

- Telefon: niższa belka u góry (110 px zamiast 285 px na ekranie 390 × 750), aktywny krok zawsze widoczny,
  szeroka tabela doliczeń przewija się w karcie.
- DOI w okienku „O programie”.

## 1.4 — 28.12.2026

Dane porównane z załącznikami zarządzenia 102/2026/DSOZ: 89 grup, 0 różnic.

### Wyniki, które różnią się od v1.31
- PZD03, PZD04, PZD04A: dodane stawki hospitalizacji planowej. Wcześniej pokazywana była wyższa stawka
  zwykłej hospitalizacji.
- PZD03: dodana stawka leczenia jednego dnia. PZD04 i PZD04A: dodane osobodni ponad ryczałt.
- 18 grup spoza sekcji D: właściwa stawka za pobyt 0 dni zamiast stawki za 1 dzień.
- D21 widoczna w zakresie „choroby płuc specjalistyczne”.
- S56, S60 i Z01 widoczne w chirurgii klatki piersiowej, a kolejne grupy w onkologii klinicznej.

### Dodane
- `narzedzia/porownaj_nfz.py`: porównanie danych z załącznikami zarządzenia NFZ.
- Testy przy każdej zmianie i wdrożenie na pneumolog.pl/jgp po publikacji wydania (GitHub Actions).

### Zmienione
- Licencja AGPL-3.0-or-later. Usunięta nieużywana brama z kodem dostępu.
- Repozytorium buduje wersję publiczną, tę samą, która jest na stronie.

## 1.31 — 25.12.2026

### Wyniki, które różnią się od v1.3
- Pobyt 0, 1 i 2 dni w trybie hospitalizacji i hospitalizacji planowej: stawka obniżona z zał. 1.
  v1.3 pokazywała pełną wartość grupy.
- Leczenie jednego dnia: grupa bez wyceny w tym trybie jest pomijana i wymieniona nad listą.
  v1.3 pokazywała pełną wartość hospitalizacji.
- Osobodni ponad ryczałt: tylko w trybie hospitalizacji, nie w planowej.

### Naprawione
- „Wyczyść” kasuje też wiek, czas pobytu i tryb. Wcześniej przechodziły na kolejnego pacjenta.
- Po odświeżeniu strony pola formularza zgadzają się z danymi do obliczeń.
- Podsumowanie dotyczy najlepszej grupy po ostatniej zmianie, chyba że wskazano inną przyciskiem.
- Przejście od razu do kroku 5 przelicza wynik.
- Wklejona lista kodów może być rozdzielona spacjami; kody spoza słownika są wymieniane.
- Karta grupy nie zamyka się po dodaniu kodu.

### Dodane
- ORCID współautorki.
- Kod podzielony na moduły, budowa jednym poleceniem, testy silnika.

### Ograniczenie
- Dla 18 grup spoza sekcji D brak w danych stawki za 0 dni. Kalkulator pokazuje stawkę
  za 1 dzień z zastrzeżeniem, że właściwa jest niższa.
