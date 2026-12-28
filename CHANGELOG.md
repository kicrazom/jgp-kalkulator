# Zmiany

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
