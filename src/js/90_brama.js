/* ====================== BRAMA LICENCYJNA ======================
   Kod dostępu jest związany z numerem egzemplarza: weryfikujemy
   SHA-256 z ciągu "EGZEMPLARZ:KOD", więc kod z jednej kopii nie
   otworzy innej. W pliku nie ma kodu jawnym tekstem — tylko skrót.
   ============================================================== */
const EGZEMPLARZ = 'PUBLICZNY';
const SKROT_KODU = '';

/* Stałe SHA-256 wyliczane z pierwiastków liczb pierwszych — bez tablicy w kodzie. */
const SHA_K = [], SHA_H = [];
(function przygotujStale() {
  let liczba = 2, iK = 0, iH = 0;
  while (iK < 64) {
    let pierwsza = true;
    for (let d = 2; d * d <= liczba; d++) if (liczba % d === 0) { pierwsza = false; break; }
    if (pierwsza) {
      const c = Math.cbrt(liczba);
      SHA_K[iK++] = Math.floor((c - Math.floor(c)) * 2 ** 32) | 0;
      if (iH < 8) { const s = Math.sqrt(liczba); SHA_H[iH++] = Math.floor((s - Math.floor(s)) * 2 ** 32) | 0; }
    }
    liczba++;
  }
})();

/** Czysta implementacja SHA-256 — działa też tam, gdzie crypto.subtle jest niedostępne. */
function sha256Lokalnie(tekst) {
  const bajty = Array.from(new TextEncoder().encode(tekst));
  const dlugoscBitow = bajty.length * 8;
  bajty.push(0x80);
  while (bajty.length % 64 !== 56) bajty.push(0);
  for (let i = 7; i >= 0; i--) bajty.push((dlugoscBitow / 2 ** (8 * i)) & 0xff);

  const h = SHA_H.slice();
  const obrot = (x, n) => (x >>> n) | (x << (32 - n));

  for (let blok = 0; blok < bajty.length; blok += 64) {
    const w = new Array(64);
    for (let i = 0; i < 16; i++) {
      w[i] = (bajty[blok + 4 * i] << 24) | (bajty[blok + 4 * i + 1] << 16) |
             (bajty[blok + 4 * i + 2] << 8) | bajty[blok + 4 * i + 3];
    }
    for (let i = 16; i < 64; i++) {
      const s0 = obrot(w[i - 15], 7) ^ obrot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = obrot(w[i - 2], 17) ^ obrot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = obrot(e, 6) ^ obrot(e, 11) ^ obrot(e, 25);
      const wybor = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + wybor + SHA_K[i] + w[i]) | 0;
      const S0 = obrot(a, 2) ^ obrot(a, 13) ^ obrot(a, 22);
      const wiekszosc = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + wiekszosc) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

/** Normalizuje wpisany kod: same znaki alfanumeryczne, wielkie litery. */
const normalizujKod = (surowy) => surowy.toUpperCase().replace(/[^A-Z0-9]/g, '');

let probyKodu = 0;

function sprawdzKod() {
  const wpisany = normalizujKod($('#kod').value);
  const blad = $('#brama-blad');
  if (wpisany.length < 8) { blad.textContent = 'Kod jest za krótki.'; return; }

  if (sha256Lokalnie(EGZEMPLARZ + ':' + wpisany) === SKROT_KODU) {
    $('#brama').classList.add('otwarta');
    document.body.style.overflow = '';
    pokazNote(true);
    return;
  }

  probyKodu += 1;
  if (probyKodu >= 3) {
    $('#kod').disabled = true;
    $('#odblokuj').disabled = true;
    blad.innerHTML = 'Trzy błędne próby — egzemplarz zablokowany do ponownego otwarcia pliku.<br>' +
      'Po kod dostępu napisz na <a href="mailto:lukasz.minarowski@gmail.com">lukasz.minarowski@gmail.com</a>.';
  } else {
    blad.textContent = `Kod nie pasuje do egzemplarza ${EGZEMPLARZ}. Pozostałe próby: ${3 - probyKodu}.`;
  }
}
