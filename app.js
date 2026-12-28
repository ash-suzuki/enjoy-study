const uid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
const app = document.querySelector("#app"),
  modal = document.querySelector("#modal");
let db,
  state,
  p,
  r,
  index,
  view,
  fields,
  active,
  busy = false,
  audio,
  deadline,
  remaining,
  queue = [];
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const gradeText = (n) => number(n) + jp("年生[ねんせい]");
const icon = (i) => '<i class="subject s' + i + '"></i>';
const btn = (act, label, cls = "", disabled = false) =>
  '<button data-act="' +
  act +
  '" class="' +
  cls +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  buttonIcon(act) +
  label +
  "</button>";
const paths = {
  home: "M3 11L12 3L21 11V21H15V14H9V21H3Z",
  user: "M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21v-2Q4 14 12 14T20 19V21Z",
  settings:
    "M3 6H8M14 6H21M3 18H11M17 18H21M14 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0M17 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  book: "M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21",
  add: "M12 4V20M4 12H20",
  edit: "M4 16L16 4Q18 2 20 4T20 8L8 20L3 21ZM14 6L18 10",
  close: "M5 5L19 19M5 19L19 5",
  check: "M3 12L9 18L21 5",
  download: "M12 3V15M7 10L12 15L17 10M3 16V21H21V16",
  upload: "M12 15V3M7 8L12 3L17 8M3 16V21H21V16",
  undo: "M9 4L3 10L9 16M3 10H14Q21 10 21 16V19",
  replay: "M4 4V10H10M4 10A8.5 8.5 0 1 1 5 17",
  erase: "M2 12L9 4H22V20H9ZM12 9L18 15M12 15L18 9",
  clear: "M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17",
  quit: "M4 4H20V20H4Z",
  play: "M6 3L21 12L6 21Z",
  arrow: "M9 5L16 12L9 19",
};
const sym = (name) =>
  '<svg aria-hidden="true" class="sym" viewBox="0 0 24 24"><path d="' +
  paths[name] +
  '"/></svg>';
const actionIcons = {
  players: "user",
  player: "user",
  add: "add",
  rename: "edit",
  close: "close",
  resume: "play",
  settings: "settings",
  apply: "check",
  export: "download",
  "export-player": "download",
  restore: "upload",
  undo: "undo",
  "undo-player": "undo",
  reload: "replay",
  home: "home",
  leave: "home",
  quit: "quit",
  start: "play",
  send: "check",
  field: "edit",
  review: "book",
  replay: "replay",
  history: "book",
  "key:けす": "erase",
  "key:クリア": "clear",
};
function buttonIcon(act) {
  const name = actionIcons[act] ?? actionIcons[act.split(":")[0]];
  return name ? sym(name) : "";
}
const logo =
  '<img class="getter" src="assets/clear-getter.webp" width="1086" height="362" alt="クリアゲッター">';
const number = (n) =>
  '<b class="value' +
  (String(n).length > 5 ? " long" : "") +
  '">' +
  esc(n) +
  "</b>";
const coin = (i) =>
  '<i role="img" aria-label="' +
  subjects[i] +
  '" class="coin c' +
  i +
  '">★</i>';
const coins = (xs, earned = false) =>
  '<div class="coins' +
  (earned ? " earned" : "") +
  '">' +
  xs
    .map(
      (n, i) =>
        '<span title="' +
        subjects[i] +
        '">' +
        coin(i) +
        number((earned ? "+" : "") + n) +
        "</span>",
    )
    .join("") +
  "</div>";
function pop(html) {
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
}
const closeBtn = () => btn("close", jp("閉[と]じる"));
function draw(html, v) {
  view = v;
  app.className = v;
  app.innerHTML = html;
  window.scrollTo(0, 0);
}
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function init() {
  const req = indexedDB.open("hoshisaki-v1", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("game");
  db = await request(req);
  state = (await request(
    db.transaction("game").objectStore("game").get("main"),
  )) || { version: 1, rev: 0, current: 0, players: [profile("ひかり")] };
  p = state.players[state.current];
  for (const player of state.players)
    if (player.log[0]?.status === "playing") player.log[0].status = "quit";
  await save();
  home();
}
const playerUndoKey = () => ["undo-player", state.current];
const playerBackup = () => ({ version: 1, scope: "player", player: p });

function save(nextState = state, restoreScope) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("game", "readwrite"),
      store = tx.objectStore("game"),
      get = store.get("main");
    let stale = false;
    get.onsuccess = () => {
      if ((get.result?.rev || 0) !== state.rev) {
        stale = true;
        tx.abort();
        return;
      }
      if (restoreScope === "player") {
        store.put(playerBackup(), playerUndoKey());
      } else if (restoreScope === "all") {
        store.put(state, "undo");
        // A full restore can reassign player slots. Discard their old undo records.
        store.delete(
          IDBKeyRange.bound(["undo-player", 0], ["undo-player", Infinity]),
        );
      }
      store.put({ ...nextState, rev: state.rev + 1 }, "main");
    };
    tx.oncomplete = () => {
      nextState.rev = state.rev + 1;
      state = nextState;
      p = state.players[state.current];
      resolve();
    };
    tx.onabort = () =>
      reject(
        Error(
          stale
            ? "他[ほか]の タブで データが 変[か]わりました。読[よ]み直[なお]してね。"
            : "保存[ほぞん]に 失敗[しっぱい]。空[あ]き容量[ようりょう]を 見[み]てね。",
        ),
      );
  });
}
function failure(e) {
  console.error(e);
  busy = true;
  pop(
    "<h2>" +
      jp("保存[ほぞん]を 確認[かくにん]できません") +
      "</h2><p>" +
      jp(e.message) +
      "</p><p>" +
      jp(
        "ブラウザで 保存[ほぞん]を 許可[きょか]するか、localhost から 開[ひら]いてね。",
      ) +
      "</p>" +
      btn("reload", jp("読[よ]み直[なお]す")) +
      (state ? btn("export", "バックアップ") : ""),
  );
}
function download(personal = false) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(personal ? playerBackup() : state)], {
      type: "application/json",
    }),
  );
  const label = personal
    ? "player-" + p.name.replace(/[^\p{L}\p{N}_-]/gu, "_")
    : "all";
  link.download = "manabi-ai-" + label + "-" + Date.now() + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function home() {
  r = null;
  draw(
    '<div class="cover"></div><header>' +
      btn("players", '<span class="name">' + esc(p.name) + "</span>", "glass") +
      coins(p.coins) +
      btn("settings", jp("設定[せってい]"), "glass") +
      "</header>" +
      '<div class="landing"><h1 class="brand">' +
      '<img src="assets/manabi-ai.webp" width="1120" height="407" alt="まなびAI"></h1>' +
      '<section class="panel start"><h2>' +
      jp("学年[がくねん]") +
      '</h2><div class="grid grades">' +
      [1, 2, 3]
        .map((n) =>
          btn("grade:" + n, gradeText(n), n === p.grade ? "chosen" : ""),
        )
        .join("") +
      "</div>" +
      "<h2>" +
      jp("教科[きょうか]") +
      '</h2><div class="grid modes">' +
      [4, 0, 1, 2, 3]
        .map((i) =>
          btn(
            "mode:" + i,
            (i === 4
              ? '<span class="all-icons">' +
                range(4).map(icon).join("") +
                "</span>"
              : icon(i)) + subjectText(i),
            (i === p.mode ? "chosen " : "") + "mode m" + i,
          ),
        )
        .join("") +
      "</div>" +
      btn(
        "start",
        jp("始[はじ]める") +
          " <small>" +
          number(p.sec) +
          jp("秒[びょう]") +
          "</small>",
        "primary launch",
      ) +
      "<nav>" +
      btn("history", jp("記録[きろく]・復習[ふくしゅう]")) +
      btn("awards", logo) +
      '</nav></section><small id="offline"></small></div>',
    "home",
  );
  offline();
}
function players() {
  pop(
    "<h2>" +
      jp("誰[だれ]が 遊[あそ]ぶ？") +
      "</h2>" +
      state.players
        .map((x, i) =>
          btn("player:" + i, esc(x.name) + (x === p ? " ✓" : ""), "wide"),
        )
        .join("") +
      '<p><input id="name" placeholder="ニックネーム" maxlength="16"></p>' +
      btn("add", jp("新[あたら]しく 作[つく]る")) +
      btn("rename", jp("名前[なまえ]を 変[か]える")) +
      closeBtn(),
  );
}
function settings() {
  pop(
    "<h2>" +
      jp("設定[せってい]") +
      "</h2><label>" +
      jp("時間[じかん]（10〜600秒[びょう]）") +
      '<input id="sec" type="number" min="10" max="600" value="' +
      p.sec +
      '"></label><label><input type="checkbox" id="sound" ' +
      (p.sound ? "checked" : "") +
      ">" +
      jp("効果音[こうかおん]") +
      "</label><label>" +
      jp("音量[おんりょう]") +
      '<input id="volume" type="range" value="' +
      p.volume +
      '"></label>' +
      btn("apply", jp("保存[ほぞん]"), "primary") +
      closeBtn() +
      "<hr><p>" +
      jp("このブラウザに 保存済[ほぞんず]み") +
      "</p>" +
      "<fieldset><legend>「" +
      esc(p.name) +
      "」さん " +
      jp("一人[ひとり]分[ぶん]") +
      "</legend>" +
      btn("export-player", jp("一人[ひとり]分[ぶん]の バックアップ")) +
      "<label>" +
      sym("upload") +
      jp("一人[ひとり]分[ぶん]を 復元[ふくげん]する") +
      '<input id="import-player" type="file" accept=".json"></label>' +
      btn(
        "undo-player",
        jp("この人[ひと]の 復元[ふくげん]を 取[と]り消[け]す"),
      ) +
      "</fieldset><fieldset><legend>" +
      jp("全員[ぜんいん]分[ぶん]") +
      "</legend>" +
      btn("export", jp("全員[ぜんいん]の バックアップ")) +
      "<label>" +
      sym("upload") +
      jp("全員[ぜんいん]分[ぶん]を 復元[ふくげん]する") +
      '<input id="import" type="file" accept=".json"></label>' +
      btn("undo", jp("全員[ぜんいん]の 復元[ふくげん]を 取[と]り消[け]す")) +
      "</fieldset>" +
      '<p><a href="assets/OFL.txt" target="_blank">Klee One / OFL</a></p>',
  );
}
let pending;
function confirmImport(x, personal = false) {
  pending = null;
  // Only text is inserted into the DOM. Reject unknown diagram data before rendering.
  try {
    if (x.version !== 1) throw Error();
    if (
      personal
        ? x.scope !== "player" || x.players !== undefined
        : x.scope !== undefined || x.player !== undefined
    ) {
      pop(
        jp(personal ? "一人[ひとり]分[ぶん]" : "全員[ぜんいん]分[ぶん]") +
          jp("の ファイルを 選[えら]んでね。") +
          closeBtn(),
      );
      return;
    }
    if (
      !personal &&
      (!Array.isArray(x.players) ||
        !Number.isInteger(x.current) ||
        !x.players[x.current])
    )
      throw Error();
    for (const u of personal ? [x.player] : x.players) {
      if (
        typeof u.name !== "string" ||
        !u.name.trim() ||
        typeof u.sound !== "boolean" ||
        !Array.isArray(u.coins) ||
        !Array.isArray(u.stats) ||
        ![1, 2, 3].includes(u.grade) ||
        !range(5).includes(u.mode) ||
        !(Number.isInteger(u.sec) && u.sec >= 10 && u.sec <= 600) ||
        !Array.isArray(u.log) ||
        !Array.isArray(u.owned) ||
        !Array.isArray(u.days) ||
        !Array.isArray(u.earned) ||
        u.stats.length !== 13 ||
        u.coins.length !== 4 ||
        ![...u.stats, ...u.coins, u.run, u.volume].every(
          (n) => Number.isSafeInteger(n) && n >= 0,
        )
      )
        throw Error();
      if (!u.orders || typeof u.orders !== "object" || Array.isArray(u.orders))
        throw Error();
      for (const [key, d] of Object.entries(u.orders)) {
        if (
          !/^[123]-[01234]$/.test(key) ||
          !Array.isArray(d.last) ||
          !Array.isArray(d.queue) ||
          d.queue.some(
            (pair) =>
              !Array.isArray(pair) ||
              pair.length !== 2 ||
              pair.some((n) => !range(4).includes(n)),
          )
        )
          throw Error();
        for (const b of Object.values(d.bags))
          if (!Array.isArray(b.ids) || b.ids.some((v) => typeof v !== "string"))
            throw Error();
      }
      for (const l of u.log) {
        if (
          !Array.isArray(l.rows) ||
          !Array.isArray(l.bonus) ||
          !Array.isArray(l.gain) ||
          !Array.isArray(l.badges) ||
          !Number.isInteger(l.sec) ||
          !range(5).includes(l.mode) ||
          ![1, 2, 3].includes(l.grade) ||
          ![...l.bonus, ...l.gain].every(Number.isSafeInteger) ||
          !l.badges.every((id) => /^(?:[0-9]|1[012])-[0-6]$/.test(id))
        )
          throw Error();
        for (const t of l.rows) {
          const q = t.q;
          if (
            !Array.isArray(t.tries) ||
            !Number.isSafeInteger(t.paid) ||
            !range(4).includes(q.s) ||
            !range(4).includes(q.g)
          )
            throw Error();
          if (
            t.tries.some(
              (v) =>
                !Array.isArray(v.input) ||
                v.input.some((w) => typeof w !== "string"),
            )
          )
            throw Error();
          if (
            q.s === 1 &&
            (![1, 2, 3].includes(q.grade) ||
              !templates[q.g][q.grade - 1].includes(q.id) ||
              !Number.isInteger(q.seed))
          )
            throw Error();
          const original =
            q.s === 1
              ? generate(q.grade, q.g, q.id, q.seed)
              : bank.find((v) => v.id === q.id);
          const saved = JSON.stringify(q);
          if (original && saved === JSON.stringify(original)) continue;
          // The fourth option was appended. Earlier backups stored only the first three.
          if (
            original?.opts &&
            q.opts?.length === 3 &&
            saved ===
              JSON.stringify({ ...original, opts: original.opts.slice(0, 3) })
          )
            continue;
          // Accept only an exact match to a previously shipped question.
          const legacy =
            Object.hasOwn(legacyReadings, q.id) && legacyReadings[q.id];
          if (!legacy || saved !== JSON.stringify({ ...original, ...legacy }))
            throw Error();
        }
      }
    }
    pending = x;
    const message = personal
      ? "<h2>" +
        jp("一人[ひとり]分[ぶん]を 復元[ふくげん]する") +
        "</h2><p>" +
        jp("今[いま]の") +
        "「" +
        esc(p.name) +
        "」さんの データを<br>「" +
        esc(x.player.name) +
        "」さんの データに " +
        jp("入[い]れ替[か]えますか？") +
        "</p><p>" +
        jp("他[ほか]の 人[ひと]の データは そのままです。") +
        "</p>"
      : "<p>" +
        jp("全員[ぜんいん]の データを 入[い]れ替[か]えますか？") +
        "</p>";
    pop(
      message +
        closeBtn() +
        btn(
          "restore",
          personal
            ? jp("一人[ひとり]分[ぶん]を 入[い]れ替[か]える")
            : jp("全員[ぜんいん]を 入[い]れ替[か]える"),
          "primary",
        ),
    );
  } catch {
    pop(jp("この データは 使[つか]えません。") + closeBtn());
  }
}
document.onchange = async ({ target }) => {
  if (!["import", "import-player"].includes(target.id) || !target.files.length)
    return;
  const file = target.files[0];
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    data = null;
  }
  if (modal.open && target.isConnected && target.files[0] === file)
    confirmImport(data, target.id === "import-player");
};
// One local Web Audio context. A new operation can interrupt the result fanfare.
const ringing = new Set();
function stopTones() {
  for (const osc of ringing) osc.stop();
  ringing.clear();
}
function tones(notes, beat = 0.075) {
  if (!p?.sound || !p.volume) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    let t = audio.currentTime;
    for (const [hz, beats = 1] of notes) {
      const osc = audio.createOscillator(),
        g = audio.createGain();
      const end = t + beat * beats;
      osc.type = "sine";
      osc.frequency.value = hz;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(
        (0.16 * Math.min(100, p.volume)) / 100,
        t + 0.008,
      );
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.055);
      osc.connect(g).connect(audio.destination);
      ringing.add(osc);
      osc.onended = () => ringing.delete(osc);
      osc.start(t);
      osc.stop(end + 0.06);
      t = end;
    }
  } catch {} // Audio is optional on devices without Web Audio.
}
function pressSound(a) {
  if (["send", "pick", "apply"].includes(a)) return;
  if (["close", "quit", "home", "leave", "undo", "undo-player"].includes(a))
    tones([[523], [392]]);
  else if (["start", "review", "replay", "resume"].includes(a))
    tones([[523], [784]]);
  else if (["mode", "grade", "player"].includes(a)) tones([[659], [880]]);
  else tones([[a === "key" ? 660 : 784]]);
}
function beep(ok) {
  tones(ok ? [[784], [1046, 2]] : [[220], [160, 2]], 0.12);
}
function fanfare() {
  stopTones();
  tones(
    [
      [523, 2],
      [587],
      [659],
      [698],
      [784],
      [880],
      [988],
      [1046, 2],
      [784, 2],
      [1046, 4],
    ],
    0.097,
  );
}
async function start(from, review = false) {
  const { grade, mode, sec } = from;
  queue = review ? reviewList(from) : [];
  if (review && !queue.length) return;
  r = {
    grade,
    mode,
    sec,
    review,
    status: "playing",
    id: uid(),
    gain: zeros(),
    bonus: zeros(),
    badges: [],
    rows: [],
    created: Date.now(),
  };
  if (!review)
    for (const s of mode === 4 ? [0, 2, 3] : [mode])
      if (
        s !== 1 &&
        range(4).some(
          (g) => !bank.some((q) => q.s === s && q.g === g && q.grade <= grade),
        )
      ) {
        r = null;
        pop(jp("問題[もんだい]が 足[た]りません。") + closeBtn());
        return;
      }
  p.log.unshift(r);
  deadline = null;
  remaining = sec * 1000;
  await next();
}
function tick() {
  if (view !== "play" || !deadline || !r) return;
  remaining = Math.max(0, Math.min(remaining, deadline - Date.now()));
  const time = document.querySelector("#time");
  const seconds = String(Math.ceil(remaining / 1000));
  if (time.dataset.seconds !== seconds) {
    time.dataset.seconds = seconds;
    time.innerHTML = remaining
      ? number(seconds) + jp("秒[びょう]")
      : jp("最後[さいご]の 問題[もんだい]");
    if (!remaining && document.querySelector("#next"))
      document.querySelector("#next").innerHTML =
        jp("結果[けっか]を 見[み]る") + sym("arrow");
  }
}
setInterval(tick, 150);
document.addEventListener("visibilitychange", tick);
async function next() {
  tick();
  if (r.rows.length && r.status !== "playing") return;
  if (r.rows.length && (r.review ? !queue.length : !remaining)) {
    r.status = "done";
    r.end = Date.now();
    if (!r.review) count(p, r, 4);
    await save();
    result(0);
    fanfare();
    return;
  }
  const source = queue.shift();
  let q = source?.q || nextQuestion(p, r);
  // Keep old attempts intact in history. Reviews use the updated choices.
  if (source && q.opts) {
    const id = q.id === "read-大きい" ? "read-大きな" : q.id;
    q =
      q.s === 1
        ? generate(q.grade, q.g, id, q.seed)
        : (bank.find((item) => item.id === id) ?? q);
  }
  const x = {
    id: uid(),
    source: source?.id,
    q,
    opts: q.opts ? shuffle(q.opts) : null,
    paid: 0,
    tries: [],
  };
  r.rows.push(x);
  await save();
  if (
    r.rows.length > 1 &&
    !r.review &&
    (!remaining || Date.now() >= deadline)
  ) {
    // Don't consume an unseen question when storage was slow.
    r.rows.pop();
    p.orders = beforeOrder;
    remaining = 0;
    return next();
  }
  fields = q.ans.map(() => "");
  active = 0;
  play();
  if (!r.start) {
    r.start = Date.now();
    if (!r.review) deadline = r.endAt = r.start + r.sec * 1000;
    tick();
    await save();
  }
}
let beforeOrder;
function mathText(x) {
  return fractionMarkup(esc(x)).replaceAll("分の", jp("分[ぶん]の"));
}
function fractionMarkup(x) {
  return x.replace(
    /(?:(\d+)[と ])?(\d+)(分の|\/)(\d+)/g,
    (_, w, a, op, b) =>
      (w || "") +
      '<span class="frac"><span>' +
      (op === "/" ? a : b) +
      "</span><span>" +
      (op === "/" ? b : a) +
      "</span></span>",
  );
}
function problem(q) {
  return (
    "<small>" +
    lesson(q, "title") +
    '</small><h2 class="question">' +
    lesson(q, "q", true) +
    "</h2>" +
    diagram(q.fig)
  );
}
function play() {
  const x = r.rows.at(-1),
    q = x.q,
    z = x.tries.at(-1);

  let html =
    "<header>" +
    btn("leave", jp("戻[もど]る"), "glass") +
    coins(p.coins) +
    '<b id="time" class="glass">' +
    (r.review ? jp("復習[ふくしゅう]") : "") +
    '</b></header><section class="panel quiz"><div><div class="progress">' +
    icon(q.s) +
    subjectText(q.s) +
    " ・ " +
    number(r.rows.length) +
    jp("問[もん]目[め]") +
    "</div>" +
    problem(q) +
    "</div><div>";
  if (x.paid)
    html +=
      '<div class="correct"><b>' +
      jp("◯ 正解[せいかい]！") +
      '</b><span><i class="coin c' +
      q.s +
      '">★</i>' +
      number("+" + x.paid) +
      "</span><h3>" +
      solution(q) +
      "</h3>" +
      lesson(q, "why") +
      '</div><button class="primary wide" data-act="next" id="next">' +
      jp(
        (r.review ? !queue.length : !remaining)
          ? "結果[けっか]を 見[み]る"
          : "次[つぎ]へ",
      ) +
      sym("arrow") +
      "</button>";
  else {
    html +=
      '<div class="message" role="status">' +
      (z
        ? "× " + jp(mathReading(z.error || z.hint || "もういちど かんがえよう"))
        : "") +
      "</div>";
    if (x.opts)
      html +=
        '<div class="choices">' +
        x.opts
          .map((v, i) =>
            btn(
              "pick:" + i,
              "<b>" + "１２３４"[i] + "</b>" + choice(q, v),
              "",
              x.tries.some((t) => t.key === v),
            ),
          )
          .join("") +
        "</div>";
    else
      html +=
        '<div id="fields"></div><div class="pad">' +
        [
          "1",
          "2",
          "3",
          "けす",
          "4",
          "5",
          "6",
          "クリア",
          "7",
          "8",
          "9",
          ".",
          "と",
          "0",
          "分の",
          "/",
        ]
          .map((k) =>
            btn(
              "key:" + k,
              k === "分の"
                ? jp("分[ぶん]の")
                : k === "けす"
                  ? jp("消[け]す")
                  : k,
            ),
          )
          .join("") +
        "</div>" +
        btn(
          "send",
          jp("答[こた]える"),
          "primary wide" + (z ? " shake" : ""),
          true,
        ) +
        "<small>" +
        jp("F：分[ぶん]の　M：と　Enter：答[こた]える") +
        "</small>";
  }
  draw(html + "</div></section>", "play");
  tick();
  if (!q.opts && !x.paid) showFields();
}
function solution(q) {
  if (q.opts) return choice(q, q.ans[0]);
  return q.ans
    .map((v, i) =>
      q.id === "余"
        ? jp(mathReading(q.units[i], v)) + " " + mathText(v)
        : mathText(v) + " " + jp(mathReading(q.units?.[i] || "", v)),
    )
    .join("　");
}
function showFields() {
  const q = r.rows.at(-1).q;
  document.querySelector("#fields").innerHTML = fields
    .map((v, i) =>
      btn(
        "field:" + i,
        mathText(v || "？") + " " + jp(mathReading(q.units[i], v)),
        i === active ? "chosen" : "",
      ),
    )
    .join("");
  document.querySelector("[data-act=send]").disabled = fields.some((v) => !v);
}
function key(k) {
  const v = fields[active];
  if (k === "けす") fields[active] = v.slice(0, v.endsWith("分の") ? -2 : -1);
  else if (k === "クリア") fields[active] = "";
  else if (v.length + k.length <= 24) fields[active] += k;
  showFields();
}
async function submit(values) {
  r.last = Date.now();
  const z = answer(p, r, values);
  if (!z) return;
  beep(z.ok);
  if (!z.ok) {
    fields = fields.map(() => "");
    active = 0;
  }
  await save();
  play();
}
document.onpaste = (e) => {
  if (
    !busy &&
    view === "play" &&
    document.querySelector("#fields") &&
    !modal.open
  ) {
    const s = e.clipboardData.getData("text").normalize("NFKC").trim();
    if (/^[0-9. /分のと]{1,24}$/.test(s)) {
      fields[active] = s;
      showFields();
    }
  }
};
document.onkeydown = (e) => {
  if (view !== "play" || modal.open || e.ctrlKey || e.metaKey || e.altKey)
    return;
  if (e.key === "Enter" && e.repeat) {
    e.preventDefault();
    return;
  }
  if (busy) return;
  const k = e.key.normalize("NFKC");
  if (
    k === "Enter" &&
    e.target.tagName !== "BUTTON" &&
    document.querySelector("#next")
  ) {
    e.preventDefault();
    document.querySelector("#next").click();
    return;
  }
  if (document.querySelector("#fields")) {
    if (k === "Enter" && e.target.tagName !== "BUTTON") {
      document.querySelector("[data-act=send]").click();
      return;
    }
    const v =
      { f: "分の", m: "と", backspace: "けす" }[k.toLowerCase()] ||
      (k === "Backspace" ? "けす" : k);
    if (/^(?:[0-9./]|分の|と|けす)$/.test(v)) {
      e.preventDefault();
      if (e.target.tagName === "BUTTON") e.target.blur();
      pressSound("key");
      key(v);
    }
  } else if (/^[1234]$/.test(k))
    document.querySelector('[data-act="pick:' + (+k - 1) + '"]')?.click();
};
function page(title, html, v) {
  draw(
    "<header>" +
      btn("home", "ホーム", "glass") +
      coins(p.coins) +
      '</header><section class="panel list"><h2>' +
      title +
      "</h2>" +
      html +
      "</section>",
    v,
  );
}
function label(l) {
  return (
    gradeText(l.grade) +
    " " +
    subjectText(l.mode) +
    " " +
    (l.review ? jp("復習[ふくしゅう]") : number(l.sec) + jp("秒[びょう]")) +
    " " +
    (l.status === "done" ? "" : jp("（途中[とちゅう]）"))
  );
}
function history() {
  r = null;
  page(
    jp("記録[きろく]・復習[ふくしゅう]"),
    p.log
      .map((l, i) =>
        btn(
          "result:" + i,
          "<small>" +
            new Date(l.created).toLocaleString("ja-JP") +
            "</small><br>" +
            label(l) +
            sym("arrow"),
          "wide",
        ),
      )
      .join("") || jp("まだ 記録[きろく]が ありません。"),
    "history",
  );
}
// Award names are also stored as inventory keys. Translate only for display.
function awardText(name) {
  const words = {
    こくご: "国語[こくご]",
    さんすう: "算数[さんすう]",
    りか: "理科[りか]",
    しゃかい: "社会[しゃかい]",
    いっぱつ: "一[いっ]発[ぱつ]",
    せいかい: "正解[せいかい]",
    べんきょう: "勉[べん]強[きょう]",
    "した ひ": "した 日[ひ]",
    もん: "問[もん]",
    さいご: "最後[さいご]",
    うわぎ: "上[うわ]着[ぎ]",
    きねん: "記念[きねん]",
    ほんだな: "本棚[ほんだな]",
    へや: "部屋[へや]",
    れんぞく: "連続[れんぞく]",
    かみかざり: "髪[かみ]飾[かざ]り",
    まほう: "魔法[まほう]",
    つえ: "杖[つえ]",
    かざり: "飾[かざ]り",
    かぐ: "家[か]具[ぐ]",
  };
  for (const [kana, marked] of Object.entries(words))
    name = name.replace(kana, marked);
  return jp(name).replace(/\d+/g, number);
}
function badge(i, j) {
  const { amount, item } = prize(i, j);
  return (
    awardText(axes[i]) +
    " × " +
    number(marks[j]) +
    '<br><span class="prize">' +
    range(4).map(coin).join("") +
    " × " +
    number(amount) +
    jp("枚[まい]") +
    "</span> " +
    (item ? "＋ " + awardText(item) : "")
  );
}
function awards() {
  page(
    logo,
    "<p>" +
      number(10) +
      jp("問[もん] 連続[れんぞく]まで あと ") +
      number(10 - p.run) +
      jp(" 問[もん]") +
      "</p>" +
      axes
        .map(
          (name, i) =>
            "<details><summary>" +
            awardText(name) +
            "　" +
            number(p.stats[i]) +
            "</summary>" +
            marks
              .map(
                (n, j) =>
                  "<p>" +
                  (p.stats[i] >= n
                    ? jp("★ 達成[たっせい]！")
                    : "あと " + number(n - p.stats[i])) +
                  "　" +
                  badge(i, j) +
                  "</p>",
              )
              .join("") +
            "</details>",
        )
        .join(""),
    "awards",
  );
}
function result(i) {
  index = i;
  r = p.log[i];
  const first = r.rows.filter((x) => x.paid && x.tries.length === 1).length,
    wrong = reviewList(r).length;
  const correct = r.rows.filter((x) => x.paid).length;
  const earned = r.gain.map((n, j) => n + r.bonus[j]);
  page(
    label(r),
    '<div class="rewards"><div class="get">Get!!</div>' +
      coins(earned, true) +
      '</div><div class="stats">' +
      "<span>" +
      jp("正解[せいかい]") +
      number(correct) +
      "</span>" +
      "<span>" +
      jp("一[いっ]発[ぱつ]正解[せいかい]") +
      number(first) +
      "</span></div>" +
      '<div class="actions">' +
      btn("review", jp("復習[ふくしゅう]する"), "primary", !wrong) +
      btn("replay", jp("もう一[いち]度[ど]プレイ"), "primary again") +
      "</div>" +
      (r.badges.length
        ? '<details class="bonus"><summary>' +
          logo +
          "</summary>" +
          jp("獲得[かくとく]コインに 含[ふく]まれる ボーナス") +
          r.badges
            .map((id) => "<p>★ " + badge(...id.split("-").map(Number)) + "</p>")
            .join("") +
          "</details>"
        : "") +
      "<h3>" +
      jp("問題[もんだい]の おさらい") +
      "</h3>" +
      r.rows
        .map(
          (x, j) =>
            "<details><summary>" +
            (x.paid
              ? x.tries.length === 1
                ? "○"
                : "△"
              : jp("未完了[みかんりょう]")) +
            " " +
            number(j + 1) +
            "　" +
            lesson(x.q, "q") +
            "</summary>" +
            problem(x.q) +
            '<p class="answer">' +
            jp("答[こた]え　") +
            solution(x.q) +
            '</p><p class="why">' +
            lesson(x.q, "why") +
            "</p>" +
            x.tries
              .map(
                (t) =>
                  "<p>" +
                  (t.ok ? "○" : t.error ? jp("入力[にゅうりょく]ミス") : "×") +
                  " " +
                  (x.q.opts
                    ? choice(x.q, t.input[0])
                    : mathText(t.input.join("・"))) +
                  "</p>",
              )
              .join("") +
            "</details>",
        )
        .join("") +
      btn("history", jp("記録[きろく]へ"), "wide"),
    "result",
  );
}
async function action(a, k) {
  const n = Number(k),
    val = (id) => document.getElementById(id).value;
  switch (a) {
    case "grade":
      p.grade = n;
      break;
    case "mode":
      p.mode = n;
      break;
    case "players":
      return players();
    case "player":
      state.current = n;
      p = state.players[n];
      break;
    case "add":
    case "rename": {
      const name = val("name").trim();
      if (!name) return;
      if (a === "add") {
        state.current = state.players.length;
        p = profile(name);
        state.players.push(p);
      } else p.name = name;
      break;
    }
    case "settings":
      return settings();
    case "apply":
      if (
        !Number.isInteger(+val("sec")) ||
        +val("sec") < 10 ||
        +val("sec") > 600
      ) {
        document.querySelector("#sec").reportValidity();
        return;
      }
      p.sec = +val("sec");
      p.volume = +val("volume");
      p.sound = document.querySelector("#sound").checked;
      stopTones();
      beep(true);
      break;
    case "undo-player":
    case "undo": {
      const personal = a === "undo-player";
      const key = personal ? playerUndoKey() : "undo";
      const saved = await request(
        db.transaction("game").objectStore("game").get(key),
      );
      if (!saved)
        return pop(
          jp("復元[ふくげん]する 前[まえ]の データは ありません。") +
            closeBtn(),
        );
      return confirmImport(saved, personal);
    }
    case "restore": {
      if (!pending) return;
      if (pending.scope === "player") {
        const players = state.players.slice();
        players[state.current] = pending.player;
        await save({ ...state, players }, "player");
      } else {
        await save(pending, "all");
      }
      pending = null;
      modal.close();
      home();
      return;
    }
    case "resume":
    case "close":
      return modal.close();
    case "home":
      return home();
    case "history":
      return history();
    case "awards":
      return awards();
    case "result":
      return result(n);
    case "start":
      return start(p);
    case "review":
    case "replay":
      return start(p.log[index], a === "review");
    case "leave":
      return pop(
        "<h3>" +
          jp("ここで 終[お]わる？") +
          "</h3><p>" +
          jp("もらった コインは 残[のこ]るよ。") +
          "</p>" +
          btn("quit", jp("終[お]わる")) +
          btn("resume", jp("続[つづ]ける"), "primary"),
      );
    case "quit":
      r.status = "quit";
      r.end = Date.now();
      break;
    case "next":
      if (!r.rows.at(-1).paid) return;
      beforeOrder = structuredClone(p.orders);
      return next();
    case "pick":
      return submit([r.rows.at(-1).opts[n]]);
    case "key":
      return key(k);
    case "field":
      active = n;
      showFields();
      document.querySelector('[data-act="field:' + n + '"]').focus();
      return;
    case "send":
      return submit(fields.slice());
  }
  await save();
  modal.close();
  home();
}
document.onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b) {
    if (e.target.closest("summary, input[type=file]")) pressSound("select");
    return;
  }
  if (b.disabled) return;
  const [a, k] = b.dataset.act.split(":");
  if (busy && !["reload", "export"].includes(a)) return;
  if (view === "result") stopTones();
  pressSound(a);
  if (a === "reload") return location.reload();
  if (a === "export" || a === "export-player")
    return download(a === "export-player");
  busy = true;
  try {
    await action(a, k);
    busy = false;
  } catch (err) {
    failure(err);
  }
};
async function offline() {
  const el = document.querySelector("#offline");
  if (location.protocol === "file:") {
    el.innerHTML = jp("✦ ローカル版[ばん]");
    return;
  }
  if (!navigator.serviceWorker) return;
  try {
    const reg = await navigator.serviceWorker.register("sw.js", {
      updateViaCache: "none",
    });
    await navigator.serviceWorker.ready;
    if (reg.active) el.innerHTML = jp("✦ オフラインで 遊[あそ]べます");
  } catch {
    el.innerHTML = jp("オフラインの 準備[じゅんび]が できませんでした");
  }
}
init().catch(failure);
