"""Porównuje dane/katalog.json z załącznikami zarządzenia NFZ. Niczego nie zmienia.

Użycie: python3 narzedzia/porownaj_nfz.py ZAL_1A.xlsx ZAL_9.xlsx [--sumowanie ZAL_1C.xlsx] [--projekt]
    --projekt   porównuje dane z nakładką projektu (pole `projekt` w katalogu)

Wymaga openpyxl. Kod wyjścia: 0 = zgodne, 1 = są różnice, 2 = nie rozpoznano układu pliku.
Nie obejmuje: składni `wym` (tylko tekst warunku), uwag z zał. 1 i produktów odrębnych.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import openpyxl

KATALOG = Path(__file__).resolve().parent.parent / "dane" / "katalog.json"
# Kolumny liczone od 0; nagłówek jest sprawdzany, żeby przesunięcie nie dało złych stawek po cichu.
KOLUMNY = {
    "1a": {"h": (4, "hospitalizacja"), "hp": (5, "planowa"), "ld": (6, "jednego dnia"),
           "days": (7, "liczba dni"), "d0": (8, "dzień przyjęcia"), "d1": (9, "1-dniowej"),
           "d2": (10, "2-dniowej"), "od": (11, "osobodnia")},
    "1ae": {"h": (4, "hospitalizacja"), "hp": (5, "planowa"), "ld": (6, "jednego dnia"),
            "pd": (7, "hospitalizacja/"), "days": (8, "liczba dni"), "od": (9, "osobodnia")},
}
ZAKRESY = {"pluc": r"choroby płuc /", "plucSpec": r"choroby płuc specjal",
           "dzieciSpec": r"choroby płuc dla dzieci specjal",
           "chirKl": r"chirurgia klatki piersiowej/", "chirKlSpec": r"chirurgia klatki piersiowej specjal",
           "chirOnk": r"chirurgia onkologiczna /",
           "onkKl": r"onkologia kliniczna$", "onkKlSpec": r"onkologia kliniczna specjal"}


def tekst(wartosc: object) -> str:
    return "" if wartosc is None else re.sub(r"\s+", " ", str(wartosc)).strip()


def liczba(wartosc: object) -> float | int | None:
    try:
        wynik = float(tekst(wartosc).replace(",", "."))
    except ValueError:
        return None
    return int(wynik) if wynik.is_integer() else wynik


def arkusze(plik: Path) -> list[tuple[str, list[tuple]]]:
    skoroszyt = openpyxl.load_workbook(plik, read_only=True, data_only=True)
    return [(ws.title, list(ws.iter_rows(values_only=True))) for ws in skoroszyt]


def wczytaj_zal1(plik: Path) -> dict[str, list[dict]]:
    """Kod grupy -> lista wierszy; więcej niż jeden wiersz oznacza warianty z różnymi datami."""
    grupy: dict[str, list[dict]] = {}
    for tytul, wiersze in arkusze(plik):
        kat = tytul.split()[0]
        if kat not in KOLUMNY:
            continue
        nr = next((i for i, w in enumerate(wiersze) if any("Kod grupy" in tekst(c) for c in w)), None)
        if nr is None:
            raise ValueError(f"{tytul}: brak nagłówka „Kod grupy”")
        for pole, (kol, wzor) in KOLUMNY[kat].items():
            if wzor not in tekst(wiersze[nr][kol]).lower():
                raise ValueError(f"{tytul}, kolumna {kol} ({pole}): „{tekst(wiersze[nr][kol])[:60]}”")
        zakresy = {}
        for pole, wzor in ZAKRESY.items():
            zakresy[pole] = next((i for i, c in enumerate(wiersze[nr + 1]) if re.match(wzor, tekst(c))), None)
            if zakresy[pole] is None:
                raise ValueError(f"{tytul}: brak kolumny zakresu {pole}")
        for w in wiersze[nr + 3:]:
            if len(w) < 5 or not w[1] or not w[3]:
                continue
            pelny = tuple(w) + (None,) * (100 - len(w))
            grupy.setdefault(tekst(w[1]), []).append({
                "pts": {p: liczba(pelny[k]) for p, (k, _) in KOLUMNY[kat].items()},
                "zak": {p: liczba(pelny[k]) for p, k in zakresy.items()},
                "uwagi": tekst(next((c for c in reversed(w) if c), "")),
            })
    return grupy


def wczytaj_zal9(plik: Path) -> tuple[dict[str, str], dict[tuple[str, str], list[set[str]]]]:
    """(tekst warunku wg grupy, listy kodów wg (nazwa listy, '9'|'10')) — lista może mieć kilka bloków."""
    warunki: dict[str, str] = {}
    listy: dict[tuple[str, str], list[set[str]]] = {}
    for _, wiersze in arkusze(plik):
        grupa, blok = None, None
        for w in wiersze:
            if len(w) < 3 or not w[1] or not w[2]:
                continue
            nazwa, t = tekst(w[1]), tekst(w[2])
            if nazwa != grupa:
                grupa, blok = nazwa, None
                if t.startswith(nazwa):
                    continue  # wiersz tytułowy grupy
            if m := re.match(r"^ICD[ -]?(9|10) ?([a-z]?)$", t, re.I):
                blok = set()
                listy.setdefault((nazwa + m[2].lower(), m[1]), []).append(blok)
            elif t == "lub" or t.startswith("wymagane"):
                warunki[nazwa] = f"{warunki.get(nazwa, '')} {t}"
            elif blok is None:
                warunki[nazwa] = f"{warunki.get(nazwa, '')} {t}"
            elif kod := re.match(r"^([A-Z]?\d{2,3}(?:\.\d+)?)(?=\s|$)", t):
                blok.add(kod[1])
    return warunki, listy


def rozwiaz_liste(nazwa: str, icd: str, listy: dict) -> set[str] | None:
    """Kody z zał. 9 dla nazwy używanej w katalogu; None = pojedynczy kod wpisany wprost w warunku."""
    if " wariant " in nazwa:
        baza, numer = nazwa.split(" wariant ")
        return listy[(baza, icd)][int(numer) - 1]
    if (nazwa, icd) in listy:
        return listy[(nazwa, icd)][0]
    return None


def porownaj(katalog: dict, zal1: dict, zal9: tuple, projekt: bool) -> list[str]:
    warunki, listy = zal9
    zwarty = lambda s: re.sub(r"[\s;,.]", "", s or "")
    roznice = []
    for grupa in katalog["grupy"]:
        g = {**grupa, **(grupa.get("projekt") or {})} if projekt else grupa
        kod = g["k"]
        if kod not in zal1:
            roznice.append(f"{kod}: brak w zał. 1")
            continue
        for nr, wiersz in enumerate(zal1[kod], 1):
            gdzie = f"{kod} (wiersz {nr}: {wiersz['uwagi'][-90:]})" if len(zal1[kod]) > 1 else kod
            for dzial in ("pts", "zak"):
                for pole, nfz in wiersz[dzial].items():
                    if g[dzial].get(pole) != nfz:
                        roznice.append(f"{gdzie}: {dzial}.{pole} kalkulator {g[dzial].get(pole)}, NFZ {nfz}")
        if zwarty(g["war"]) != zwarty(warunki.get(kod)):
            roznice.append(f"{kod}: warunek\n    kalkulator: {tekst(g['war'])}\n    NFZ:        {tekst(warunki.get(kod))}")
        for klucz, kody in g["L"].items():
            nazwa, typ = klucz.split("|")
            icd = "9" if typ == "proc" else "10"
            if kody == [nazwa]:
                continue
            if " bez D3" in nazwa:   # D52A: rozpoznania, które nie wymagają współistniejącego z D3
                nfz = {k for k in listy[(nazwa.split()[0], icd)][0] if not k.startswith("J96")}
            else:
                nfz = rozwiaz_liste(nazwa, icd, listy)
            if nfz is None:
                roznice.append(f"{kod}: nie znaleziono listy {klucz}")
            elif nfz != set(kody):
                roznice.append(f"{kod}: lista {klucz}, tylko kalkulator {sorted(set(kody) - nfz)}, tylko NFZ {sorted(nfz - set(kody))}")
    znane = {g["k"] for g in katalog["grupy"]}
    for kod, wiersze in zal1.items():
        if kod not in znane and any(wiersze[0]["zak"][p] for p in ("pluc", "plucSpec", "dzieciSpec")):
            roznice.append(f"{kod}: grupa rozliczana w chorobach płuc, której nie ma w kalkulatorze")
    return roznice


def porownaj_sumowanie(katalog: dict, plik: Path) -> list[str]:
    nfz = {}
    for _, wiersze in arkusze(plik):
        for w in wiersze:
            for i, c in enumerate(w[:4]):
                if re.fullmatch(r"5\.53\.01\.\d{7}", tekst(c)):
                    nfz[tekst(c)] = liczba(w[i + 2])
    if not nfz:
        raise ValueError(f"{plik}: nie znaleziono kodów 5.53.01")
    return [f"{p['prod']} {p['n']}: kalkulator {p['pkt']}, NFZ {nfz.get(p['prod'], 'brak')}"
            for p in katalog["doSumowania"] if nfz.get(p["prod"]) != p["pkt"]]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("zal1a", type=Path)
    parser.add_argument("zal9", type=Path)
    parser.add_argument("--sumowanie", type=Path)
    parser.add_argument("--projekt", action="store_true")
    arg = parser.parse_args()
    katalog = json.loads(KATALOG.read_text(encoding="utf-8"))
    try:
        roznice = porownaj(katalog, wczytaj_zal1(arg.zal1a), wczytaj_zal9(arg.zal9), arg.projekt)
        if arg.sumowanie:
            roznice += porownaj_sumowanie(katalog, arg.sumowanie)
    except (ValueError, KeyError, IndexError) as blad:
        print(f"Nie rozpoznano układu pliku: {blad!r}", file=sys.stderr)
        return 2
    print("\n".join(roznice))
    print(f"Grup: {len(katalog['grupy'])}, różnic: {len(roznice)}")
    return 1 if roznice else 0


if __name__ == "__main__":
    sys.exit(main())
