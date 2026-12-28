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
const ruby = (x, t) => "<ruby>" + x + "<rt>" + t + "</rt></ruby>";
const names = ["国語", "算数", "理科", "社会", "全教科"].map((x, i) =>
  ruby(x, subjects[i]),
);
const gradeText = (n) => n + ruby("年生", "ねんせい");
const icon = (i) => '<i class="subject s' + i + '"></i>';
const btn = (act, label, cls = "", disabled = false) =>
  '<button data-act="' +
  act +
  '" class="' +
  cls +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  label +
  "</button>";
const paths = {
  home: "M3 11L12 3L21 11V21H15V14H9V21H3Z",
  user: "M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21v-2Q4 14 12 14T20 19V21Z",
  settings:
    "M3 6H8M14 6H21M3 18H11M17 18H21M14 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0M17 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  book: "M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21",
  trophy:
    "M6 3H18V9C18 18 6 18 6 9ZM6 5H2Q2 11 7 11M18 5H22Q22 11 17 11M12 16V21M7 21H17",
  play: "M6 3L21 12L6 21Z",
  arrow: "M9 5L16 12L9 19",
};
const sym = (name) =>
  '<svg aria-hidden="true" class="sym" viewBox="0 0 24 24"><path d="' +
  paths[name] +
  '"/></svg>';
const coins = (xs, plus = false) =>
  '<div class="coins">' +
  xs
    .map(
      (n, i) =>
        '<span title="' +
        subjects[i] +
        '"><i aria-label="' +
        subjects[i] +
        '" class="coin c' +
        i +
        '">★</i>' +
        (plus ? "+" : "") +
        n +
        "</span>",
    )
    .join("") +
  "</div>";
function pop(html) {
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
}
const closeBtn = () => btn("close", "とじる");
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
            ? "ほかの タブで データが かわりました。よみなおしてね。"
            : "ほぞんに しっぱい。あきようりょうを みてね。",
        ),
      );
  });
}
function failure(e) {
  console.error(e);
  busy = true;
  pop(
    "<h2>ほぞんを かくにんできません</h2><p>" +
      esc(e.message) +
      "</p><p>ブラウザで ほぞんを ゆるすか、localhost から ひらいてね。</p>" +
      btn("reload", "よみなおす") +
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
  link.download = "ten-no-gakkou-" + label + "-" + Date.now() + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function home() {
  r = null;
  draw(
    '<div class="cover"></div><header>' +
      btn("players", sym("user") + esc(p.name) + " ⌄", "glass") +
      coins(p.coins) +
      btn("settings", sym("settings") + "せってい", "glass") +
      "</header>" +
      '<div class="landing"><div class="brand"><div class="stars">✧ ── ✦ ── ✧</div><h1>' +
      ruby("天", "てん") +
      "の" +
      ruby("学校", "がっこう") +
      "</h1><strong>まなびのクエスト</strong></div>" +
      '<section class="panel start"><h2>がくねん</h2><div class="grid grades">' +
      [1, 2, 3]
        .map((n) =>
          btn("grade:" + n, gradeText(n), n === p.grade ? "chosen" : ""),
        )
        .join("") +
      "</div>" +
      '<h2>きょうか</h2><div class="grid modes">' +
      range(5)
        .map((i) =>
          btn(
            "mode:" + i,
            (i === 4 ? "<b>✦</b>" : icon(i)) + names[i],
            (i === p.mode ? "chosen " : "") + "mode m" + i,
          ),
        )
        .join("") +
      "</div>" +
      btn(
        "start",
        sym("play") + "はじめる <small>" + p.sec + "びょう</small>",
        "primary launch",
      ) +
      "<nav>" +
      btn("history", sym("book") + "きろく・ふくしゅう") +
      btn("awards", sym("trophy") + "クリアゲッター") +
      '</nav></section><small id="offline"></small></div>',
    "home",
  );
  offline();
}
function players() {
  pop(
    "<h2>だれが あそぶ？</h2>" +
      state.players
        .map((x, i) =>
          btn("player:" + i, esc(x.name) + (x === p ? " ✓" : ""), "wide"),
        )
        .join("") +
      '<p><input id="name" placeholder="ニックネーム" maxlength="16"></p>' +
      btn("add", "あたらしく つくる") +
      btn("rename", "なまえを かえる") +
      closeBtn(),
  );
}
function settings() {
  pop(
    '<h2>せってい</h2><label>じかん（10〜600びょう）<input id="sec" type="number" min="10" max="600" value="' +
      p.sec +
      '"></label><label><input type="checkbox" id="sound" ' +
      (p.sound ? "checked" : "") +
      '>こうかおん</label><label>おんりょう<input id="volume" type="range" value="' +
      p.volume +
      '"></label>' +
      btn("apply", "ほぞん", "primary") +
      closeBtn() +
      "<hr><p>このブラウザに ほぞんずみ</p>" +
      "<fieldset><legend>「" +
      esc(p.name) +
      "」さん ひとりぶん</legend>" +
      btn("export-player", "ひとりぶんの バックアップ") +
      '<label>ひとりぶんを もどす<input id="import-player" type="file" accept=".json"></label>' +
      btn("undo-player", "このひとの もどす まえの データへ") +
      "</fieldset><fieldset><legend>ぜんいんぶん</legend>" +
      btn("export", "ぜんいんの バックアップ") +
      '<label>ぜんいんぶんを もどす<input id="import" type="file" accept=".json"></label>' +
      btn("undo", "ぜんいんの もどす まえの データへ") +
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
        (personal ? "ひとりぶん" : "ぜんいんぶん") +
          "の ファイルを えらんでね。" +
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
          if (!original || JSON.stringify(q) !== JSON.stringify(original))
            throw Error();
        }
      }
    }
    pending = x;
    const message = personal
      ? "<h2>ひとりぶんを もどす</h2><p>いまの「" +
        esc(p.name) +
        "」さんの データを<br>「" +
        esc(x.player.name) +
        "」さんの データに いれかえますか？</p><p>ほかの ひとの データは そのままです。</p>"
      : "<p>ぜんいんの データを いれかえますか？</p>";
    pop(
      message +
        closeBtn() +
        btn(
          "restore",
          personal ? "ひとりぶんを いれかえる" : "ぜんいんを いれかえる",
          "primary",
        ),
    );
  } catch {
    pop("この データは つかえません。" + closeBtn());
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
function unlock() {
  try {
    audio ??= new AudioContext();
    audio.resume();
  } catch {}
}
function beep(ok) {
  if (!audio || !p.sound) return;
  try {
    (ok ? [784, 1046] : [220, 160]).forEach((f, i) => {
      const osc = audio.createOscillator(),
        g = audio.createGain(),
        t = audio.currentTime + i * 0.12;
      osc.frequency.value = f;
      g.gain.setValueAtTime((0.2 * p.volume) / 100, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(g).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  } catch {}
}
async function start(from, review = false) {
  unlock();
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
        pop("もんだいが たりません。" + closeBtn());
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
  document.querySelector("#time").textContent = remaining
    ? Math.ceil(remaining / 1000) + "びょう"
    : "さいごの もんだい";
  if (!remaining && document.querySelector("#next"))
    document.querySelector("#next").textContent = "けっかを みる";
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
    return;
  }
  const source = queue.shift(),
    q = source?.q || nextQuestion(p, r);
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
  return esc(x).replace(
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
    esc(q.title) +
    '</small><h2 class="question">' +
    mathText(q.q) +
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
    btn("leave", sym("home") + "もどる", "glass") +
    "<strong>" +
    icon(q.s) +
    names[q.s] +
    " ・ " +
    r.rows.length +
    'もんめ</strong><b id="time" class="glass">' +
    (r.review ? "ふくしゅう" : "") +
    '</b></header><section class="panel quiz"><div>' +
    problem(q) +
    "</div><div>";
  if (x.paid)
    html +=
      '<div class="correct"><b>◯ せいかい！</b><span><i class="coin c' +
      q.s +
      '">★</i> +' +
      x.paid +
      "</span><h3>" +
      solution(q) +
      "</h3>" +
      esc(q.why) +
      '</div><button class="primary wide" data-act="next" id="next">' +
      (r.review && !queue.length ? "けっかを みる" : "つぎへ") +
      " ›</button>";
  else {
    html +=
      '<div class="message" role="status">' +
      (z ? "× " + esc(z.error || z.hint || "もういちど かんがえよう") : "") +
      "</div>";
    if (x.opts)
      html +=
        '<div class="choices">' +
        x.opts
          .map((v, i) =>
            btn(
              "pick:" + i,
              "<b>" + "１２３"[i] + "</b>" + esc(v),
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
            btn("key:" + k, k === "分の" ? ruby("分", "ぶん") + "の" : k),
          )
          .join("") +
        "</div>" +
        btn("send", "こたえる", "primary wide" + (z ? " shake" : ""), true) +
        "<small>F：ぶんの　M：と　Enter：こたえる</small>";
  }
  draw(html + "</div></section>", "play");
  tick();
  if (!q.opts && !x.paid) showFields();
}
function solution(q) {
  return q.ans
    .map((v, i) =>
      q.id === "余"
        ? esc(q.units[i]) + " " + mathText(v)
        : mathText(v) + " " + esc(q.units?.[i] || ""),
    )
    .join("　");
}
function showFields() {
  const q = r.rows.at(-1).q;
  document.querySelector("#fields").innerHTML = fields
    .map((v, i) =>
      btn(
        "field:" + i,
        mathText(v || "？") + " " + esc(q.units[i]),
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
      key(v);
    }
  } else if (/^[123]$/.test(k))
    document.querySelector('[data-act="pick:' + (+k - 1) + '"]')?.click();
};
function page(title, html, v) {
  draw(
    "<header>" +
      btn("home", sym("home") + "ホーム", "glass") +
      "<h2>" +
      title +
      '</h2></header><section class="panel list">' +
      html +
      "</section>",
    v,
  );
}
function label(l) {
  return (
    gradeText(l.grade) +
    " " +
    names[l.mode] +
    " " +
    (l.review ? "ふくしゅう" : l.sec + "びょう") +
    " " +
    (l.status === "done" ? "" : "（とちゅう）")
  );
}
function history() {
  page(
    "きろく・ふくしゅう",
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
      .join("") || "まだ きろくが ありません。",
    "history",
  );
}
function badge(i, j) {
  const { amount, item } = prize(i, j);
  return (
    axes[i] +
    " × " +
    marks[j] +
    "<br>４しゅるい × " +
    amount +
    "まい " +
    (item ? "＋ " + item : "")
  );
}
function awards() {
  page(
    "クリアゲッター",
    "<p>10もん れんぞくまで あと " +
      (10 - p.run) +
      " もん</p>" +
      axes
        .map(
          (name, i) =>
            "<details><summary>" +
            name +
            "　" +
            p.stats[i] +
            "</summary>" +
            marks
              .map(
                (n, j) =>
                  "<p>" +
                  (p.stats[i] >= n
                    ? "★ たっせい！"
                    : "あと " + (n - p.stats[i])) +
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
  const elapsed =
    Math.max(0, Math.floor(((r.end || r.last || r.start) - r.start) / 1000)) ||
    0;
  page(
    r.review ? "ふくしゅうの けっか" : "クエストの きろく",
    "<h3>" +
      label(r) +
      '</h3><div class="stats"><span>もんだい<b>' +
      r.rows.length +
      "</b></span><span>いっぱつせいかい<b>" +
      first +
      "</b></span><span>ときなおし<b>" +
      wrong +
      "</b></span></div>" +
      "<p>こたえた かいすう " +
      r.rows.reduce((n, x) => n + x.tries.length, 0) +
      " かい<br>まちがい・にゅうりょくミスの あった もんだい " +
      r.rows.filter((x) => x.tries.some((t) => !t.ok)).length +
      " もん<br>" +
      (r.review
        ? ""
        : "しゅつだい " + Math.min(elapsed, r.sec) + "びょう ・ ") +
      "ぜんたい " +
      elapsed +
      "びょう</p>" +
      btn(
        "review",
        "ふくしゅうする（" + wrong + "もん）",
        "primary wide",
        !wrong,
      ) +
      btn("replay", "もういちど プレイ", "wide") +
      "<h3>せいかいコイン</h3>" +
      coins(r.gain, true) +
      (r.badges.length
        ? "<h3>クリアゲッター</h3>" +
          coins(r.bonus, true) +
          r.badges
            .map((id) => "<p>★ " + badge(...id.split("-").map(Number)) + "</p>")
            .join("")
        : "") +
      "<h3>いまの コイン</h3>" +
      coins(p.coins) +
      "<h3>もんだいの おさらい</h3>" +
      r.rows
        .map(
          (x, j) =>
            "<details><summary>" +
            (x.paid ? (x.tries.length === 1 ? "○" : "△") : "みかんりょう") +
            " " +
            (j + 1) +
            "　" +
            esc(x.q.q) +
            "</summary>" +
            problem(x.q) +
            "<p>こたえ　" +
            solution(x.q) +
            "<br>" +
            esc(x.q.why) +
            "</p>" +
            x.tries
              .map(
                (t) =>
                  "<p>" +
                  (t.ok ? "○" : t.error ? "にゅうりょくミス" : "×") +
                  " " +
                  mathText(t.input.join("・")) +
                  "</p>",
              )
              .join("") +
            "</details>",
        )
        .join("") +
      btn("history", "きろくへ", "wide"),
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
      unlock();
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
        return pop("もどす まえの データは ありません。" + closeBtn());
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
        "<h3>ここで おわる？</h3><p>もらった コインは のこるよ。</p>" +
          btn("quit", "おわる") +
          btn("close", "つづける", "primary"),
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
  if (!b || b.disabled) return;
  const [a, k] = b.dataset.act.split(":");
  if (a === "reload") return location.reload();
  if (a === "export" || a === "export-player")
    return download(a === "export-player");
  if (busy) return;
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
    el.textContent = "✦ ローカルばん";
    return;
  }
  if (!navigator.serviceWorker) return;
  try {
    const reg = await navigator.serviceWorker.register("sw.js", {
      updateViaCache: "none",
    });
    await navigator.serviceWorker.ready;
    if (reg.active) el.textContent = "✦ オフラインで あそべます";
  } catch {
    el.textContent = "オフラインの じゅんびが できませんでした";
  }
}
init().catch(failure);
