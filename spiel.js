// Spielregeln, ohne Oberfläche. Eine Karte ist z.B. "R7": Farbe + Wert.
(function (root) {
  const FARBEN = { E: "Eicheln", R: "Rosen", S: "Schellen", L: "Schilten" };
  const WERTE = { 6: "6", 7: "7", 8: "8", 9: "9", B: "Banner", U: "Under", O: "Ober", K: "König", A: "Ass" };
  const REGELN = {
    handkarten: 7,
    strafe: 2,                      // Karten bei vergessenem Tschau / Sepp
    nochmals: ["8", "B", "A"],      // zu zweit ist Aussetzen (8) = nochmals legen
    startNicht: ["7", "8", "B", "U", "A"],
  };
  const farbe = (k) => k[0], wert = (k) => k[1];
  const name = (k) => FARBEN[farbe(k)] + " " + WERTE[wert(k)];
  const oben = (s) => s.pile[s.pile.length - 1];

  function mischen(a) {
    const r = new Uint32Array(1);
    for (let i = a.length - 1; i > 0; i--) {
      crypto.getRandomValues(r);
      const j = r[0] % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function neueRunde(alt, start) {
    const deck = [];
    for (const f in FARBEN) for (const w in WERTE) deck.push(f + w);
    mischen(deck);
    const hands = [deck.splice(0, REGELN.handkarten), deck.splice(0, REGELN.handkarten)];
    const i = deck.findIndex((k) => !REGELN.startNicht.includes(wert(k)));
    const pile = deck.splice(i, 1);
    return {
      names: alt.names, wins: alt.wins, round: (alt.round || 0) + 1,
      hands, deck, pile, turn: start, wish: null, pending: 0, drawn: false, winner: null,
      event: { p: start, text: "beginnt" },
    };
  }
  const neuesSpiel = (n) => neueRunde({ names: [n, null], wins: [0, 0] }, 0);

  function passt(s, k) {
    if (s.pending) return wert(k) === "7";
    if (wert(k) === "U") return true;
    if (s.wish) return farbe(k) === s.wish;
    return farbe(k) === farbe(oben(s)) || wert(k) === wert(oben(s));
  }

  function nimm(s, p, n) {
    let m = 0;
    for (; m < n; m++) {
      if (!s.deck.length) s.deck = mischen(s.pile.splice(0, s.pile.length - 1));
      if (!s.deck.length) break;
      s.hands[p].push(s.deck.pop());
    }
    return m;
  }
  const karten = (n) => n + (n === 1 ? " Karte" : " Karten");
  const amZug = (s, p) => s.winner === null && s.turn === p && s.names[1] !== null;

  // Jeder Zug liefert einen neuen Zustand oder null, wenn er nicht erlaubt ist.
  const zug = (f) => (alt, p, ...rest) => {
    if (!amZug(alt, p)) return null;
    const s = JSON.parse(JSON.stringify(alt));
    return f(s, p, ...rest) === false ? null : s;
  };

  const legen = zug((s, p, k, ruf, wunsch) => {
    const hand = s.hands[p], i = hand.indexOf(k);
    if (i < 0 || !passt(s, k)) return false;
    const gewinnt = hand.length === 1 && ruf === "sepp";
    if (wert(k) === "U" && !gewinnt && !FARBEN[wunsch]) return false;
    hand.splice(i, 1);
    s.pile.push(k);
    s.wish = null;
    s.drawn = false;
    let text = "legt " + name(k);
    if (gewinnt) {
      s.winner = p;
      s.wins[p]++;
      s.pending = 0;
      s.event = { p, text: "Sepp! Gewonnen mit " + name(k) };
      return;
    }
    if (wert(k) === "U") { s.wish = wunsch; text += " und wünscht " + FARBEN[wunsch]; }
    if (wert(k) === "7") s.pending += 2;
    if (hand.length === 1 && ruf === "tschau") text += " – Tschau!";
    else if (hand.length < 2) {
      const wort = hand.length ? "Tschau" : "Sepp";
      text += " – " + wort + " vergessen, " + karten(nimm(s, p, REGELN.strafe)) + " Strafe";
    }
    if (!REGELN.nochmals.includes(wert(k))) s.turn = 1 - p;
    else text += " und legt nochmals";
    s.event = { p, text };
  });

  const ziehen = zug((s, p) => {
    if (s.pending) {
      s.event = { p, text: "zieht " + karten(nimm(s, p, s.pending)) };
      s.pending = 0;
      s.turn = 1 - p;
      return;
    }
    if (s.drawn) return false;
    s.event = { p, text: "zieht " + karten(nimm(s, p, 1)) };
    s.drawn = true;
  });

  const weiter = zug((s, p) => {
    if (!s.drawn) return false;
    s.drawn = false;
    s.turn = 1 - p;
    s.event = { p, text: "kann nicht legen" };
  });

  // Verlierer beginnt die nächste Runde.
  const nochmal = (s) => (s.winner === null ? null : neueRunde(s, 1 - s.winner));
  const beitreten = (s, n) => (s.names[1] === n ? null : { ...s, names: [s.names[0], n] });

  const api = { FARBEN, WERTE, REGELN, farbe, wert, name, oben, passt, amZug, neuesSpiel, legen, ziehen, weiter, nochmal, beitreten };
  if (typeof module !== "undefined") module.exports = api;
  else root.Spiel = api;
})(this);
