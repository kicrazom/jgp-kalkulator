/* ====================== NOTA AUTORSKA I START ====================== */

/** Nota autorska: po odblokowaniu znika sama, wywołana z ⓘ czeka na zamknięcie. */
function pokazNote(samoznikajaca) {
  const nota = $('#nota');
  nota.classList.remove('zanika');
  nota.classList.add('on');
  if (!samoznikajaca) return;
  setTimeout(() => nota.classList.add('zanika'), 3200);
  setTimeout(() => { nota.classList.remove('on', 'zanika'); }, 4300);
}

$('#o-programie').addEventListener('click', () => pokazNote(false));
$('#zamknij-note').addEventListener('click', () => $('#nota').classList.remove('on', 'zanika'));

/* Brama występuje tylko w egzemplarzu offline. W wariancie serwerowym dostępu
   pilnuje serwer (logowanie / sieć uczelniana), więc ekranu kodu tam nie ma. */
if ($('#brama')) {
  $('#odblokuj').addEventListener('click', sprawdzKod);
  $('#kod').addEventListener('keydown', (e) => { if (e.key === 'Enter') sprawdzKod(); });
  $('#kod').addEventListener('input', (e) => {
    const czysty = normalizujKod(e.target.value).slice(0, 16);
    e.target.value = (czysty.match(/.{1,4}/g) || []).join('-');
  });
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('#kod').focus(), 120);
} else {
  pokazNote(true);
}

wypelnijFormularz();
odswiezChipy();
idzDo(0);
