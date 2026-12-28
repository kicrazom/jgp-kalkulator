"""Składa kalkulator JGP Pulmonologia w jeden plik HTML działający offline.

Wejście:  src/szablon.html, src/styl.css, src/js/*.js, dane/*.json
Wyjście:  dist/index_v<wersja>.html (albo ścieżka podana w --wynik)

Użycie:   python3 narzedzia/zbuduj.py [--wynik PLIK]
    --wynik PLIK   zapisuje wynik pod wskazaną ścieżką; istniejący plik zostanie nadpisany.

Skrypt używa tylko biblioteki standardowej, nie łączy się z siecią i nie zmienia źródeł.
Wersja i data pochodzą z jednego miejsca: pola `meta` w dane/katalog.json.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import logging
import re
import sys
from datetime import date
from pathlib import Path
from typing import Any

LOG = logging.getLogger("zbuduj")
KATALOG_PROJEKTU = Path(__file__).resolve().parent.parent
ZNACZNIK = re.compile(r"\{\{([A-Z]+)\}\}")


def wczytaj_json(sciezka: Path) -> dict[str, Any]:
    """Czyta plik JSON w UTF-8."""
    return json.loads(sciezka.read_text(encoding="utf-8"))


def stala_js(nazwa: str, dane: dict[str, Any]) -> str:
    """Zapisuje dane jako stałą JS.

    Sekwencja `</` jest maskowana, bo inaczej tekst z danych mógłby zamknąć znacznik <script>.
    """
    tresc = json.dumps(dane, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f"const {nazwa} = {tresc};"


def zloz_kod(zrodla: Path, katalog: dict[str, Any], slownik: dict[str, Any]) -> str:
    """Łączy dane i moduły JS; kolejność wyznacza numer na początku nazwy pliku."""
    moduly = [plik.read_text(encoding="utf-8").strip() for plik in sorted(zrodla.glob("*.js"))]
    return "\n\n".join([
        "'use strict';", stala_js("KATALOG", katalog), stala_js("SLOWNIK_UZUP", slownik), *moduly,
    ])


def wypelnij_szablon(szablon: str, wartosci: dict[str, str]) -> str:
    """Podstawia znaczniki {{NAZWA}}; nieznany lub nieużyty znacznik przerywa budowę."""
    uzyte = set(ZNACZNIK.findall(szablon))
    if uzyte != set(wartosci):
        raise ValueError(f"Znaczniki szablonu i wartości różnią się: {uzyte ^ set(wartosci)}")
    # Jedno przejście: treść wstawionych danych nie jest ponownie przeszukiwana.
    return ZNACZNIK.sub(lambda trafienie: wartosci[trafienie[1]], szablon)


def zbuduj(projekt: Path) -> tuple[str, str]:
    """Zwraca (wersja, gotowy HTML)."""
    katalog = wczytaj_json(projekt / "dane" / "katalog.json")
    slownik = wczytaj_json(projekt / "dane" / "slownik_icd.json")
    zrodla = projekt / "src"
    wersja = katalog["meta"]["wersja"]
    html = wypelnij_szablon((zrodla / "szablon.html").read_text(encoding="utf-8"), {
        "WERSJA": wersja,
        "DATA": date.fromisoformat(katalog["meta"]["data"]).strftime("%d.%m.%Y"),
        "STYL": (zrodla / "styl.css").read_text(encoding="utf-8").strip(),
        "KOD": zloz_kod(zrodla / "js", katalog, slownik),
    })
    return wersja, html


def main() -> int:
    """Uruchamia budowę; zwraca kod wyjścia procesu."""
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description="Buduje jednoplikowy kalkulator JGP.")
    parser.add_argument("--wynik", type=Path, help="ścieżka pliku wynikowego")
    argumenty = parser.parse_args()
    try:
        wersja, html = zbuduj(KATALOG_PROJEKTU)
        wynik = argumenty.wynik or KATALOG_PROJEKTU / "dist" / f"index_v{wersja}.html"
        wynik.parent.mkdir(parents=True, exist_ok=True)
        wynik.write_text(html, encoding="utf-8", newline="\n")
    except (OSError, ValueError, KeyError) as blad:
        LOG.error("Budowa przerwana: %s", blad)
        return 1
    LOG.info("Zapisano %s (%d B, sha256 %s)", wynik, wynik.stat().st_size,
             hashlib.sha256(wynik.read_bytes()).hexdigest())
    return 0


if __name__ == "__main__":
    sys.exit(main())
