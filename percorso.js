"use strict";

const gradimento = document.querySelector("#gradimento");

if (gradimento) {
  const storia = Number(new URLSearchParams(location.search).get("storia"));

  if (Number.isInteger(storia) && storia >= 1 && storia <= 10) {
    mostraGradimento(gradimento, storia);
  } else {
    document.querySelector("#istruzioni-gradimento").textContent =
      "Torna al menu e leggi una storia per rispondere.";
  }
}

for (const modulo of document.querySelectorAll("form[data-prossimo]")) {
  const pulsante = modulo.querySelector('button[type="submit"]');
  pulsante.hidden = false;

  modulo.addEventListener("submit", (evento) => {
    evento.preventDefault();

    if (!modulo.reportValidity()) return;

    const risposte = Object.fromEntries(new FormData(modulo));
    try {
      sessionStorage.setItem(`storie:${modulo.dataset.scheda}`, JSON.stringify(risposte));
    } catch {
      // The reading flow also works when the browser blocks storage.
    }
    location.assign(modulo.dataset.prossimo);
  });
}

function mostraGradimento(modulo, storia) {
  const prima = storia <= 5 ? `${storia}O` : `${storia}A`;
  const seconda = storia <= 5 ? `${storia}A` : `${storia}O`;
  const prossima = storia + 1;
  modulo.dataset.scheda = `gradimento-${storia}`;
  modulo.dataset.prossimo =
    storia === 10 ? "fine.html" : `${prossima}${prossima <= 5 ? "O" : "A"}.html`;

  document.querySelector("#tappa-gradimento").textContent = `Storia ${storia} di 10`;
  const promemoria = document.querySelector("#letture-gradimento");
  const modelli = document.querySelector(`#promemoria-${storia}`);
  promemoria.replaceChildren(modelli.content.cloneNode(true));
  promemoria.hidden = false;

  const blocchi = document.querySelector("#scale-gradimento");
  blocchi.append(
    scala("piacere", "Quale storia ti è piaciuta di più?", [
      `Molto di più la prima (${prima})`,
      `Un po’ di più la prima (${prima})`,
      "Tutte e due allo stesso modo",
      `Un po’ di più la seconda (${seconda})`,
      `Molto di più la seconda (${seconda})`,
    ]),
    scala("chiarezza", "Quale storia era più facile da capire?", [
      `Molto più facile la prima (${prima})`,
      `Un po’ più facile la prima (${prima})`,
      "Tutte e due allo stesso modo",
      `Un po’ più facile la seconda (${seconda})`,
      `Molto più facile la seconda (${seconda})`,
    ]),
  );
  modulo.hidden = false;
}

function scala(nome, domanda, risposte) {
  const gruppo = document.createElement("fieldset");
  const titolo = document.createElement("legend");
  const opzioni = document.createElement("div");
  const facce = ["😄", "🙂", "😐", "🙂", "😄"];

  titolo.textContent = domanda;
  opzioni.className = "scala-faccine";
  for (const [indice, testo] of risposte.entries()) {
    const etichetta = document.createElement("label");
    const scelta = document.createElement("input");
    const faccia = document.createElement("span");
    const descrizione = document.createElement("span");

    scelta.type = "radio";
    scelta.name = nome;
    scelta.value = String(indice - 2);
    scelta.required = indice === 0;
    faccia.className = "faccina";
    faccia.setAttribute("aria-hidden", "true");
    faccia.textContent = facce[indice];
    descrizione.textContent = testo;

    etichetta.append(scelta, faccia, descrizione);
    opzioni.append(etichetta);
  }
  gruppo.append(titolo, opzioni);
  return gruppo;
}
