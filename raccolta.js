"use strict";

(() => {
  const configurazione = JSON.parse(document.querySelector("#dati-percorso").textContent);
  const schermata = document.querySelector("#schermata");
  const stileLettura = document.querySelector("#stile-lettura");
  const avviso = document.querySelector("#avviso-salvataggio");
  const prefisso = "storie-risposte:v1:";
  const memoria = new Map();
  const codiciValidi = /^[A-Z0-9]{1,24}$/;
  const percorso = configurazione.storie.flatMap((_, indice) => {
    const storia = indice + 1;
    const coppia = storia <= 5 ? ["O", "A"] : ["A", "O"];
    return [
      ...coppia.map(versione => ({storia, lettura: `${storia}${versione}`})),
      {storia},
    ];
  });
  const totaleDomande = Object.values(configurazione.letture).reduce((somma, domande) => somma + domande.length, 0);
  let attivo = null;
  let archivio;

  try {
    archivio = window.localStorage;
    archivio.setItem("storie-prova-archivio", "1");
    archivio.removeItem("storie-prova-archivio");
  } catch {
    avviso.hidden = false;
  }

  function crea(tag, testo) {
    const elemento = document.createElement(tag);
    if (testo !== undefined) elemento.textContent = testo;
    return elemento;
  }

  function daArchivio(codice) {
    try {
      const dato = JSON.parse(archivio?.getItem(prefisso + codice) ?? "null");
      if (dato?.codice === codice && Array.isArray(dato.passi) && dato.passi.length <= percorso.length) {
        return dato;
      }
    } catch {
      avviso.hidden = false;
    }
    return null;
  }

  function cerca(codice) {
    const dallaMemoria = memoria.get(codice);
    const dalBrowser = daArchivio(codice);
    if (!dallaMemoria || (dalBrowser && dalBrowser.passi.length >= dallaMemoria.passi.length)) {
      return dalBrowser;
    }
    return dallaMemoria;
  }

  function salva(sessione) {
    memoria.set(sessione.codice, sessione);
    try {
      archivio?.setItem(prefisso + sessione.codice, JSON.stringify(sessione));
    } catch {
      avviso.hidden = false;
    }
  }

  function tutteLeSessioni() {
    const codici = new Set(memoria.keys());
    try {
      for (let i = 0; i < (archivio?.length ?? 0); i++) {
        const chiave = archivio.key(i);
        if (chiave?.startsWith(prefisso)) codici.add(chiave.slice(prefisso.length));
      }
    } catch {
      avviso.hidden = false;
    }
    return [...codici].sort().map(cerca).filter(sessione => sessione?.passi.length);
  }

  function mostra(id, classe, stile = "") {
    const modello = document.getElementById(id);
    schermata.querySelector("audio")?.pause();
    document.body.className = classe;
    stileLettura.textContent = stile;
    schermata.replaceChildren(modello.content.cloneNode(true));
    const titolo = schermata.querySelector("h1");
    document.title = titolo.textContent;
    titolo.tabIndex = -1;
    titolo.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }

  function mostraMenu() {
    attivo = null;
    mostra("modello-inizio", "pagina-menu");
    const numero = tutteLeSessioni().length;
    schermata.querySelector("#conteggio-percorsi").textContent =
      numero === 1 ? "1 codice con risposte" : `${numero} codici con risposte`;
    schermata.querySelector('[data-scarica="tutte"]').disabled = numero === 0;
  }

  function mostraPasso(sessione) {
    const passo = percorso[sessione.passi.length];
    if (!passo) {
      mostraRisultato(sessione);
      return;
    }
    if (passo.lettura) {
      mostra(`lettura-${passo.lettura}`, "pagina-storia", configurazione.stili[passo.lettura.at(-1)]);
      schermata.querySelector('button[type="submit"]').hidden = false;
      return;
    }
    mostra("modello-gradimento", "pagina-menu pagina-gradimento");
    mostraGradimento(schermata.querySelector("#gradimento"), passo.storia);
  }

  function righeSessione(sessione) {
    return sessione.passi.flatMap((risposte, indice) => {
      const passo = percorso[indice];
      return risposte.map((selezione, i) => {
        const prova = passo.lettura ? configurazione.letture[passo.lettura][i] : null;
        return {
          codice: sessione.codice,
          ...passo,
          numero: i + 1,
          domanda: prova?.domanda ?? selezione.domanda,
          risposta: selezione.testo,
          valore: selezione.valore,
          tipo: prova ? "comprensione" : selezione.nome,
          giusta: prova ? selezione.valore === prova.corretta : null,
          corretta: prova?.risposte[Number(prova.corretta) - 1] ?? "",
          rimando: prova?.rimando,
          punto: prova?.punto,
        };
      });
    });
  }

  function mostraRisultato(sessione) {
    mostra("modello-fine", "pagina-menu");
    const verifiche = righeSessione(sessione).filter(riga => riga.tipo === "comprensione");
    const punteggio = verifiche.filter(riga => riga.giusta).length;
    schermata.querySelector("#punteggio-finale").textContent =
      `${punteggio} su ${totaleDomande} · Risposte giuste`;
    const elenco = schermata.querySelector("#dettaglio-risultato");

    for (const [indice, nome] of configurazione.storie.entries()) {
      const storia = indice + 1;
      const risposte = verifiche.filter(riga => riga.storia === storia);
      const gruppo = crea("details");
      gruppo.className = "risultato-storia";
      gruppo.append(crea("summary", `${storia}. ${nome} · ${risposte.filter(riga => riga.giusta).length} su ${risposte.length}`));
      const letture = [...new Set(risposte.map(riga => riga.lettura))];
      for (const lettura of letture) {
        gruppo.append(crea("h2", `Lettura ${lettura}`));
        const lista = crea("ol");
        for (const riga of risposte.filter(item => item.lettura === lettura)) {
          lista.append(mostraRisposta(riga));
        }
        gruppo.append(lista);
      }
      elenco.append(gruppo);
    }
    elenco.querySelector("details").open = true;
  }

  function mostraRisposta(riga) {
    const voce = crea("li");
    const esito = crea("strong", riga.giusta ? "Giusta" : "Da rivedere");
    esito.className = riga.giusta ? "esito-giusto" : "esito-da-rivedere";
    voce.append(crea("p", riga.domanda), esito, crea("p", `La tua risposta: ${riga.risposta}`));
    if (!riga.giusta) {
      const rimando = crea("p", riga.rimando + " ");
      const link = crea("a", `Rileggi la storia ${riga.storia}O`);
      link.href = `${riga.storia}O.html#${riga.punto}`;
      link.target = "_blank";
      link.rel = "noopener";
      rimando.append(link);
      voce.append(crea("p", `Risposta giusta: ${riga.corretta}`), rimando);
    }
    return voce;
  }

  function csv(sessioni) {
    const righe = [["codice_bambino", "storia", "lettura", "tipo", "numero_domanda", "domanda",
                   "risposta_data", "valore", "esito", "risposta_giusta"]];
    for (const sessione of sessioni) {
      for (const riga of righeSessione(sessione)) {
        const esito = riga.giusta === null ? "" : riga.giusta ? "giusta" : "sbagliata";
        righe.push([riga.codice, riga.storia, riga.lettura ?? "", riga.tipo, riga.numero, riga.domanda,
                    riga.risposta, riga.valore, esito, riga.corretta]);
      }
    }
    return "\uFEFF" + righe.map(riga => riga.map(cella =>
      `"${String(cella).replaceAll('"', '""')}"`).join(";")).join("\r\n") + "\r\n";
  }

  function scarica(sessioni, nome) {
    if (!sessioni.length) return;
    const url = URL.createObjectURL(new Blob([csv(sessioni)], {type: "text/csv;charset=utf-8"}));
    const link = crea("a");
    link.href = url;
    link.download = nome;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  schermata.addEventListener("submit", (evento) => {
    const form = evento.target;
    evento.preventDefault();
    if (!form.reportValidity()) return;

    if (form.id === "inizio-percorso") {
      const codice = form.elements.codice.value.trim().toUpperCase();
      if (!codiciValidi.test(codice)) return;
      attivo = cerca(codice) ?? {codice, passi: []};
      mostraPasso(attivo);
      return;
    }

    if (!attivo || !["domande", "gradimento"].includes(form.id)) return;
    const aggiornato = cerca(attivo.codice);
    if (aggiornato && aggiornato.passi.length > attivo.passi.length) {
      attivo = aggiornato;
      mostraPasso(attivo);
      return;
    }

    const gruppi = [...form.querySelectorAll("fieldset")];
    const risposte = gruppi.map(gruppo => {
      const scelta = gruppo.querySelector("input:checked");
      return {
        nome: scelta.name,
        domanda: gruppo.querySelector("legend").textContent.trim(),
        valore: scelta.value,
        testo: scelta.closest("label").lastElementChild.textContent.trim(),
      };
    });
    attivo = {...attivo, passi: [...attivo.passi, risposte]};
    salva(attivo);
    mostraPasso(attivo);
  });

  schermata.addEventListener("click", (evento) => {
    const pulsante = evento.target.closest("button");
    if (!pulsante) return;
    if (pulsante.hasAttribute("data-menu")) {
      mostraMenu();
    } else if (pulsante.dataset.scarica === "tutte") {
      scarica(tutteLeSessioni(), "risposte-storie.csv");
    } else if (pulsante.dataset.scarica === "bambino" && attivo) {
      scarica([attivo], `risposte-${attivo.codice}.csv`);
    }
  });

  mostraMenu();
})();
