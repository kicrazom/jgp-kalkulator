/* ====================== NOTA AUTORSKA I START ====================== */

/** Nota autorska: przy starcie znika sama, wywołana z ⓘ czeka na zamknięcie. */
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

pokazNote(true);

wypelnijFormularz();
odswiezChipy();
idzDo(0);
