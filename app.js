(function () {
  const S = window.Spiel, $ = (id) => document.getElementById(id);
  let ich = null;        // { id, p, name }
  let stand = null;      // { v, s } vom Server
  let ruf = null, beschaeftigt = false, strom = null, offline = false, meldTimer;
  try { ich = JSON.parse(localStorage.getItem("tschausepp")); } catch {}

  // --- Verbindung zur Datenbank (Firebase REST + Server-Sent Events) ---
  function adresse(id) {
    const u = new URL(window.DB_URL);
    u.pathname = "/games/" + id + ".json";
    return u.href;
  }
  async function holen(id) {
    const r = await fetch(adresse(id), { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return entpacken(await r.json());
  }
  const entpacken = (d) => (d && d.s ? { v: d.v, s: JSON.parse(d.s) } : null);

  // Die Datenbankregeln nehmen nur Version + 1 an. Ein veralteter Zug wird also abgelehnt.
  async function schreiben(id, v, s) {
    const r = await fetch(adresse(id), { method: "PUT", body: JSON.stringify({ v, s: JSON.stringify(s) }) });
    if (r.ok) return true;
    if (r.status === 401 || r.status === 403) return false;
    throw new Error("HTTP " + r.status);
  }
  async function aendern(f) {
    if (beschaeftigt || !stand) return;
    beschaeftigt = true;
    try {
      const neu = f(stand.s);
      if (!neu) return;
      const v = stand.v + 1;
      if (await schreiben(ich.id, v, neu)) uebernehmen({ v, s: neu });
      else {
        uebernehmen(await holen(ich.id));
        melden("Der Spielstand war veraltet. Bitte nochmals versuchen.");
      }
    } catch {
      melden("Keine Verbindung. Bitte nochmals versuchen.");
      aktualisieren();
    } finally {
      beschaeftigt = false;
      zeichnen();
    }
  }
  function uebernehmen(d) {
    if (!d || (stand && d.v <= stand.v)) return;
    const vorher = stand;
    stand = d;
    if (!S.amZug(d.s, ich.p)) ruf = null;
    if (vorher && S.amZug(d.s, ich.p) && !S.amZug(vorher.s, ich.p) && navigator.vibrate) navigator.vibrate(120);
    zeichnen(vorher && vorher.s);
  }
  async function aktualisieren() {
    if (!ich) return;
    try { const d = await holen(ich.id); offline = false; uebernehmen(d); } catch { offline = true; }
    if (stand) zeichnen();
  }
  function verbinden() {
    if (strom) strom.close();
    strom = new EventSource(adresse(ich.id));
    strom.addEventListener("put", (e) => {
      offline = false;
      const m = JSON.parse(e.data);
      if (m.path === "/") uebernehmen(entpacken(m.data));
      if (stand) zeichnen();
    });
    strom.onerror = () => { offline = true; if (stand) zeichnen(); };
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !ich || !stand) return;
    aktualisieren(); verbinden(); wachBleiben();
  });
  setInterval(() => { if (stand && document.visibilityState === "visible") aktualisieren(); }, 20000);
  function wachBleiben() { if (navigator.wakeLock) navigator.wakeLock.request("screen").catch(() => {}); }

  // --- Start ---
  const zufall = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const link = (p) => location.href.split("#")[0] + "#" + ich.id + "." + (p + 1);
  function merken() { localStorage.setItem("tschausepp", JSON.stringify(ich)); }

  async function start() {
    if (!window.DB_URL) {
      $("start").hidden = false; $("startForm").hidden = true;
      $("startText").textContent = "Es fehlt noch die Datenbank-Adresse in der Datei config.js.";
      return;
    }
    const m = location.hash.match(/^#([0-9a-f]{32})\.([12])$/);
    if (m && !(ich && ich.id === m[1] && ich.p === m[2] - 1)) return startSeite(m[1], m[2] - 1);
    if (m) history.replaceState(null, "", location.pathname);
    if (ich) return losgehts();
    startSeite(null, 0);
  }
  function startSeite(id, p) {
    $("start").hidden = false;
    $("startText").textContent = id ? "Gib deinen Namen ein, dann geht es los." : "Du eröffnest das Spiel. Danach schickst du der anderen Person einen Link.";
    $("startKnopf").textContent = id ? "Mitspielen" : "Spiel eröffnen";
    $("startForm").onsubmit = async (e) => {
      e.preventDefault();
      const name = $("nameFeld").value.trim();
      if (!name) return;
      $("startKnopf").disabled = true;
      try {
        let ziel = id;
        if (!id) {
          ziel = zufall();
          if (!(await schreiben(ziel, 1, S.neuesSpiel(name)))) throw new Error("Regeln");
        } else {
          for (let i = 0; p === 1; i++) {
            const d = await holen(id);
            if (!d) { melden("Dieses Spiel gibt es nicht. Lass dir den Link nochmals schicken."); return; }
            const neu = S.beitreten(d.s, name);
            if (!neu || (await schreiben(id, d.v + 1, neu))) break;
            if (i > 3) throw new Error("Konflikt");
          }
        }
        ich = { id: ziel, p, name };
        merken();
        history.replaceState(null, "", location.pathname);
        await losgehts();
      } catch (f) {
        melden("Das hat nicht geklappt (" + f.message + "). Stimmen Internet, config.js und Datenbankregeln?");
      } finally { $("startKnopf").disabled = false; }
    };
  }
  async function losgehts() {
    $("start").hidden = true; $("tisch").hidden = false;
    $("status").textContent = "Verbinde …";
    verbinden(); wachBleiben();
    await aktualisieren();
    if (!stand) $("status").textContent = "Keine Verbindung. Neuer Versuch läuft …";
  }

  // --- Anzeige ---
  function melden(t) {
    $("meldung").textContent = t; $("meldung").hidden = false;
    clearTimeout(meldTimer); meldTimer = setTimeout(() => ($("meldung").hidden = true), 3500);
  }
  const FOLGE = "ERSL", WFOLGE = "6789BUOKA";
  const sortiert = (h) => [...h].sort((a, b) => FOLGE.indexOf(a[0]) - FOLGE.indexOf(b[0]) || WFOLGE.indexOf(a[1]) - WFOLGE.indexOf(b[1]));
  let neueKarten = [];

  function zeichnen(vorher) {
    if (!stand) return;
    const s = stand.s, p = ich.p, g = 1 - p, dran = S.amZug(s, p), hand = s.hands[p];
    if (vorher) neueKarten = vorher.round === s.round ? hand.filter((k) => !vorher.hands[p].includes(k)) : [];
    const wartet = s.names[1] === null, gName = s.names[g] || "Gegenüber";
    $("gegner").textContent = gName;
    $("gegnerZahl").textContent = s.hands[g].length === 1 ? "1 Karte" : s.hands[g].length + " Karten";
    $("stand").textContent = s.wins[p] + " : " + s.wins[g] + "  ☰";
    $("menueStand").textContent = `Gewonnene Runden: ${s.names[p]} ${s.wins[p]}, ${gName} ${s.wins[g]}`;
    $("gegnerKarten").innerHTML = window.rueckseite.repeat(s.hands[g].length);
    $("stapel").innerHTML = window.rueckseite;
    $("ablage").innerHTML = window.kartenBild(S.oben(s));
    $("wunsch").innerHTML = s.wish ? `<span>Gewünscht: ${window.symbol(s.wish)} ${S.FARBEN[s.wish]}</span>` : "";
    $("ereignis").textContent = offline ? "Keine Verbindung, neuer Versuch läuft …" : (s.event.p === p ? "Du: " : gName + ": ") + s.event.text;

    const st = $("status");
    st.classList.toggle("dran", dran);
    st.textContent = wartet ? "Warte auf Mitspieler/in" :
      s.winner === p ? "Du hast gewonnen!" : s.winner === g ? gName + " hat gewonnen" :
      !dran ? gName + " ist am Zug" :
      s.pending ? `Lege eine 7 oder zieh ${s.pending} Karten` : s.drawn ? "Lege eine Karte oder gib weiter" : "Du bist am Zug";

    const n = hand.length, sp = n <= 8 ? 4 : n <= 15 ? 5 : 6;
    $("hand").style.gridTemplateColumns = `repeat(${sp}, minmax(0, min(78px, 11dvh)))`;
    $("hand").innerHTML = sortiert(hand).map((k) =>
      `<button data-k="${k}" class="${dran && !S.passt(s, k) ? "nein" : ""} ${neueKarten.includes(k) ? "neu" : ""}">${window.kartenBild(k)}</button>`).join("");

    const a = $("aktion");
    a.disabled = beschaeftigt || !(dran || wartet || s.winner !== null);
    a.textContent = wartet ? "Einladen" : s.winner !== null ? "Neue Runde" : s.pending && dran ? `${s.pending} ziehen` : s.drawn && dran ? "Weitergeben" : "Karte ziehen";
    $("stapel").disabled = !dran || s.drawn || beschaeftigt;
    $("stapel").style.opacity = 1;
    document.querySelectorAll(".ruf").forEach((b) => { b.disabled = !dran; b.setAttribute("aria-pressed", ruf === b.dataset.ruf); });
  }

  // --- Bedienung ---
  async function teilen(p) {
    const url = link(p);
    const daten = { title: "Tschau Sepp", text: p === ich.p ? "Mein Zugang zu Tschau Sepp" : "Spiel mit mir Tschau Sepp:", url };
    try {
      if (navigator.share) await navigator.share(daten);
      else { await navigator.clipboard.writeText(url); melden("Link kopiert."); }
    } catch (e) { if (e.name !== "AbortError") prompt("Link kopieren:", url); }
  }
  $("hand").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || !stand || beschaeftigt) return;
    const s = stand.s, k = b.dataset.k;
    if (!S.amZug(s, ich.p)) return;
    if (!S.passt(s, k)) return melden(s.pending ? "Hier hilft nur eine 7." : "Diese Karte passt nicht.");
    const legen = (wunsch) => { const r = ruf; ruf = null; aendern((x) => S.legen(x, ich.p, k, r, wunsch)); };
    if (S.wert(k) !== "U" || (s.hands[ich.p].length === 1 && ruf === "sepp")) return legen();
    $("farben").innerHTML = Object.keys(S.FARBEN).map((f) => `<button data-f="${f}">${window.symbol(f)}${S.FARBEN[f]}</button>`).join("");
    $("farben").onclick = (ev) => { const f = ev.target.closest("button"); if (f) { $("farbwahl").close(); legen(f.dataset.f); } };
    $("farbwahl").showModal();
  };
  $("stapel").onclick = () => aendern((s) => S.ziehen(s, ich.p));
  $("aktion").onclick = () => {
    if (!stand) return;
    const s = stand.s;
    if (s.names[1] === null) return teilen(1);
    aendern((x) => (x.winner !== null ? S.nochmal(x) : x.drawn ? S.weiter(x, ich.p) : S.ziehen(x, ich.p)));
  };
  document.querySelectorAll(".ruf").forEach((b) => (b.onclick = () => {
    const noetig = b.dataset.ruf === "tschau" ? 2 : 1;
    if (stand.s.hands[ich.p].length !== noetig) return melden(b.dataset.ruf === "tschau" ? "Tschau sagst du vor der zweitletzten Karte." : "Sepp sagst du vor der letzten Karte.");
    ruf = ruf === b.dataset.ruf ? null : b.dataset.ruf;
    zeichnen();
  }));
  $("stand").onclick = () => $("menue").showModal();
  $("einladen").onclick = () => teilen(1 - ich.p);
  $("eigenerLink").onclick = () => teilen(ich.p);
  document.querySelectorAll("[data-zu]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  window.addEventListener("hashchange", () => { if (location.hash) location.reload(); });
  start();
})();
