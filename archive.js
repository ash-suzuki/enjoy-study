let candidate;
function addonPanel(message = "") {
  const packs = p.addons || [];
  pop(
    '<h2>アドオン</h2><p role="status">' +
      jp(message) +
      "</p>" +
      packs
        .map(
          (pack, i) =>
            "<fieldset><legend>" +
            jp(addonLabel(pack.name_html)) +
            " v" +
            number(pack.revision) +
            "</legend>" +
            jp(
              !pack.assets.length
                ? "画像[がぞう]なし"
                : pack.disabled
                  ? "販売[はんばい] 停止中[ていしちゅう]"
                  : "販売中[はんばいちゅう]",
            ) +
            (pack.assets.length
              ? btn(
                  "switchPack:" + i,
                  jp(
                    pack.disabled
                      ? "販売[はんばい]を 再開[さいかい]"
                      : "販売[はんばい]を 停止[ていし]",
                  ),
                ) + btn("removePack:" + i, jp("画像[がぞう]を 削除[さくじょ]"))
              : "") +
            "</fieldset>",
        )
        .join("") +
      "<label>" +
      sym("upload") +
      jp("追加[ついか]・更新[こうしん]") +
      '<input type="file" id="packFile" accept=".json"></label><p><a href="addon-builder.html" target="_blank" rel="noopener">' +
      jp("アドオンを 作[つく]る") +
      "</a></p>" +
      closeBtn(),
  );
}
modal.addEventListener("change", async (e) => {
  const input = e.target;
  if (input.id !== "packFile" || !input.files.length || busy) return;
  busy = true;
  try {
    candidate = await loadAddon(input.files[0], p);
    if (modal.open && input.isConnected)
      pop(
        "<h2>" +
          jp(addonLabel(candidate.name_html)) +
          " v" +
          number(candidate.revision) +
          "</h2><p>" +
          number(candidate.items.filter((it) => !it.retired).length * 4) +
          jp("点[てん]を 取[と]り込[こ]みますか？") +
          "</p>" +
          btn("installPack", jp("取[と]り込[こ]む"), "primary") +
          closeBtn(),
      );
  } catch (err) {
    if (modal.open)
      addonPanel(
        "取[と]り込[こ]めません。設定[せってい]と 画像[がぞう]を 確認[かくにん]してね。",
      );
  } finally {
    busy = false;
  }
});
async function packAction(action, n) {
  if (action === "packList") return addonPanel();
  const addons = [...(p.addons || [])];
  if (action === "removePack")
    return pop(
      "<p>" +
        jp(
          "画像[がぞう]を 消[け]すと 服[ふく]は 初期[しょき]の 服[ふく]に 戻[もど]り、アイテムは 見[み]えなくなります。もう 一度[いちど] 取[と]り込[こ]むと 戻[もど]ります。",
        ) +
        "</p>" +
        btn("deletePack:" + n, sym("clear") + jp("画像[がぞう]を 消[け]す")) +
        closeBtn(),
    );
  if (action === "installPack") {
    if (!candidate) return;
    const slot = addons.findIndex((a) => a.addon_id === candidate.addon_id);
    addons[slot < 0 ? addons.length : slot] = candidate;
    candidate = null;
  } else {
    const pack = addons[n];
    if (action === "deletePack")
      addons[n] = { ...pack, disabled: true, assets: [] };
    else if (pack.assets.length)
      addons[n] = { ...pack, disabled: !pack.disabled };
  }
  const next = { ...p, addons };
  if (p.decor) {
    const all = catalog(next);
    next.decor = p.decor.map((f) => ({
      ...f,
      ...constrain(all.get(f.item), f.x, f.y),
    }));
  }
  validateInventory(next);
  await commitPlayer(next);
  addonPanel("保存[ほぞん]しました。");
}
function backupStamp(personal) {
  const id = "manabi-backup-" + (personal ? state.current : "all");
  try {
    return JSON.parse(localStorage.getItem(id));
  } catch {
    return null;
  }
}
function noteBackup(personal) {
  try {
    const time = Date.now();
    const record = (key, u) =>
      localStorage.setItem(
        "manabi-backup-" + key,
        JSON.stringify({ time, day: u.days.length }),
      );
    if (personal) record(state.current, p);
    else {
      record("all", p);
      state.players.forEach((u, i) => record(i, u));
    }
    document
      .querySelectorAll(".backupTime")
      .forEach(
        (span) =>
          (span.innerHTML = lastBackup(span.dataset.scope === "player")),
      );
  } catch {}
}
function lastBackup(personal) {
  const t = backupStamp(personal);
  return t
    ? jp("最終[さいしゅう] 作成[さくせい] ") +
        new Date(t.time).toLocaleString("ja-JP")
    : jp("まだ 作成[さくせい]していません。");
}
function archiveTools(personal) {
  return (
    '<small class="backupTime" data-scope="' +
    (personal ? "player" : "all") +
    '">' +
    lastBackup(personal) +
    "</small>" +
    btn(
      personal ? "archive-player" : "archive",
      jp("画像[がぞう] 付[つ]き ZIP"),
    )
  );
}
function remindBackup() {
  const due = p.days.length - (backupStamp(true)?.day || 0),
    key = "reminded-" + state.current + "-" + p.days.length;
  try {
    if (due >= 7 && due % 7 === 0 && !sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      pop(
        "<p>" +
          jp("記録[きろく]を 守[まも]るために バックアップを 作[つく]ろう。") +
          "</p>" +
          btn("settings", jp("設定[せってい]")) +
          closeBtn(),
      );
    }
  } catch {}
}
function saveFile(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
const zipLimit = 256 * MiB;
const usersOf = (data) =>
  data.scope === "player" ? [data.player] : data.players;
async function portableBackup(personal) {
  const data = structuredClone(personal ? playerBackup() : state);
  const before = await request(
    db
      .transaction("game")
      .objectStore("game")
      .get(personal ? playerUndoKey() : "undo"),
  );
  const files = Object.create(null);
  function addData(key, value) {
    for (const u of usersOf(value))
      for (const pack of u.addons || [])
        for (const asset of pack.assets) {
          files["assets/" + asset.sha256] = from64(asset.data);
          delete asset.data;
        }
    files[key] = fflate.strToU8(JSON.stringify(value));
  }
  addData("data.json", data);
  if (before) addData("restore-before.json", before);
  await addRoomImages(files);
  const manifest = {
    format_version: 1,
    app: "manabi-ai",
    app_version: 6,
    lesson_version: 1,
    created: new Date().toISOString(),
    previous: !!before,
    files: [],
  };
  let total = 0;
  for (const [path, bytes] of Object.entries(files)) {
    total += bytes.length;
    requireValid(total < zipLimit - MiB);
    manifest.files.push({
      path,
      bytes: bytes.length,
      sha256: await hashBytes(bytes),
    });
  }
  files["manifest.json"] = fflate.strToU8(JSON.stringify(manifest));
  const bytes = fflate.zipSync(files, { level: 0 });
  requireValid(bytes.length <= zipLimit);
  saveFile(
    new Blob([bytes], { type: "application/zip" }),
    "study-backup-" +
      (personal ? "player-" : "") +
      manifest.created.replace(/[-:]/g, "").replace("T", "-").slice(0, 15) +
      ".zip",
  );
  noteBackup(personal);
}
// Version 5 already included the retired beds, but had no separate rugs.
const v5StageFiles = stageFiles.filter(
  (path) => !/^assets\/room\/replace-rug(?:-[1-3])?\.webp$/.test(path),
);
// Version 4 had no wall clocks and its standard table was part of the room.
const v4StageFiles = v5StageFiles.filter(
  (path) =>
    !/^assets\/room\/(desk-default|wallclock-default|replace-wallclock(?:-[1-3])?)\.webp$/.test(
      path,
    ),
);
// Version 3 shipped before the new decorative and prize sprite groups.
const v3StageFiles = v4StageFiles.filter(
  (path) => !/^assets\/room\/(decor|prize)-/.test(path),
);
async function readArchive(file) {
  // Own exports use STORE. Reject compressed/duplicate entries before extraction.
  const paths = new Set();
  const files = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter(entry) {
      const name = entry.name;
      requireValid(
        entry.compression === 0 &&
          entry.size === entry.originalSize &&
          !paths.has(name) &&
          ([
            "manifest.json",
            "data.json",
            "restore-before.json",
            ...stageFiles,
            ...oldStageFiles,
          ].includes(name) ||
            /^assets\/[0-9a-f]{64}$/.test(name)),
      );
      paths.add(name);
      return true;
    },
  });
  const parse = (k) => JSON.parse(fflate.strFromU8(files[k]));
  const manifest = parse("manifest.json");
  const expected = new Map([
    [2, oldStageFiles],
    [3, v3StageFiles],
    [4, v4StageFiles],
    [5, v5StageFiles],
    [6, stageFiles],
  ]).get(manifest.app_version);
  requireValid(
    manifest.format_version === 1 &&
      manifest.app === "manabi-ai" &&
      expected &&
      manifest.lesson_version === 1 &&
      manifest.previous === !!files["restore-before.json"],
  );
  for (const name of paths)
    if (name.startsWith("assets/room/")) requireValid(expected.includes(name));
  paths.delete("manifest.json");
  for (const f of manifest.files) {
    const bytes = files[f.path];
    requireValid(
      paths.delete(f.path) &&
        bytes.length === f.bytes &&
        (await hashBytes(bytes)) === f.sha256,
    );
  }
  requireValid(
    paths.size === 0 &&
      expected.every(
        (path) => files[path] && imageFormat(files[path]) === "image/webp",
      ),
  );
  function restore(key) {
    const value = parse(key);
    for (const u of usersOf(value))
      for (const pack of u.addons || [])
        for (const asset of pack.assets) {
          requireValid(/^[a-f0-9]{64}$/.test(asset.sha256));
          asset.data = to64(files["assets/" + asset.sha256]);
        }
    return value;
  }
  return {
    data: restore("data.json"),
    previous: manifest.previous ? restore("restore-before.json") : null,
  };
}
async function inspectBackup(data) {
  for (const u of usersOf(data)) {
    const ids = new Set();
    for (const pack of u.addons || []) {
      checkPack(pack, true);
      requireValid(!ids.has(pack.addon_id));
      ids.add(pack.addon_id);
      await checkImages(pack);
    }
  }
}
async function readBackup(file, personal) {
  requireValid(file.size <= zipLimit);
  const { data, previous } =
    (await file.slice(0, 2).text()) === "PK"
      ? await readArchive(file)
      : { data: JSON.parse(await file.text()) };
  if (previous) {
    await inspectBackup(previous);
    requireValid(confirmImport(previous, personal, true));
  }
  await inspectBackup(data);
  return { data, previous };
}

async function storageInfo(protect = false) {
  const el = document.querySelector("#capacity");
  if (!el) return;
  try {
    if (protect) await navigator.storage.persist();
    const locked = await navigator.storage?.persisted?.();
    const usage = await navigator.storage?.estimate?.();
    el.innerHTML =
      jp(
        locked
          ? "保存[ほぞん]は 保護[ほご]されています。"
          : "ブラウザの 記録[きろく]は 消[き]えることが あります。",
      ) +
      (usage?.quota
        ? "<br>" +
          jp("使用量[しようりょう] ") +
          number(Math.ceil(usage.usage / MiB)) +
          " / " +
          number(Math.floor(usage.quota / MiB)) +
          " MiB"
        : "") +
      (usage?.usage > usage?.quota * 0.85
        ? "<br>" +
          jp(
            "空[あ]き 容量[ようりょう]が 少[すく]ないので、バックアップを 作[つく]ってね。",
          )
        : "");
    const btn = modal.querySelector("[data-act=persist]");
    if (locked && btn) btn.disabled = true;
  } catch {
    el.innerHTML = jp(
      "保護[ほご]の 状態[じょうたい]を 確認[かくにん]できません。",
    );
  }
}
// Income is stored with each session. Older exports may lack individual event IDs.
function validateLedger(u) {
  const balance = zeros(),
    badges = new Set(),
    events = new Set();
  for (const log of u.log) {
    const earned = zeros();
    for (const id of log.badges) {
      requireValid(!badges.has(id) && validBadge(id));
      badges.add(id);
      const [axis, j] = id.split("-").map(Number);
      requireValid(u.stats[axis] >= marksFor(axis)[j]);
      const { amount } = prize(axis, j);
      earned.forEach((n, k) => (earned[k] = n + amount));
    }
    requireValid(
      [log.bonus, log.gain].every(
        (xs) =>
          xs.length === 4 && xs.every((n) => Number.isSafeInteger(n) && n >= 0),
      ),
    );
    requireValid(log.bonus.every((n, i) => n === earned[i]));
    const income = zeros();
    for (const row of log.rows) {
      requireValid(Number.isSafeInteger(row.paid) && row.paid >= 0);
      income[row.q.s] += row.paid;
      for (const e of [row, ...row.tries]) {
        if (e.id === undefined) continue;
        requireValid(typeof e.id === "string" && !events.has(e.id));
        events.add(e.id);
      }
    }
    // Legacy imports without session IDs only have the session-level ledger.
    if (log.id) requireValid(log.gain.every((n, i) => n === income[i]));
    balance.forEach((n, i) => (balance[i] = n + log.bonus[i] + log.gain[i]));
  }
  requireValid(
    u.earned.length === badges.size &&
      new Set(u.earned).size === badges.size &&
      u.earned.every((id) => badges.has(id)),
  );
  for (const t of u.receipts || [])
    balance.forEach((n, i) => (balance[i] = n - t.pay[i]));
  requireValid(balance.every((n, i) => n === u.coins[i]));
}

async function addRoomImages(files) {
  if (location.protocol === "file:") return addLocalImages(files);
  for (const path of stageFiles) {
    const res = await fetch(path);
    requireValid(res.ok);
    files[path] = new Uint8Array(await res.arrayBuffer());
  }
}
async function addLocalImages(files) {
  if (!window.localRoomImages)
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "local-room.js";
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  for (const path of stageFiles)
    files[path] = from64(window.localRoomImages[path]);
}
async function checkRelease() {
  if (location.protocol === "file:") return location.reload();
  pop(jp("更新[こうしん]を 確認中[かくにんちゅう]…"));
  try {
    const read = async (path) => {
      const url = new URL(path, location.href);
      requireValid(url.href.startsWith(new URL(".", location.href).href));
      const res = await fetch(url, {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      requireValid(res.ok);
      return res;
    };
    const release = await (await read("release.json")).json();
    const files = Object.entries(release.sha256);
    for (const name of [
      "index.html",
      "questions.js",
      "engine.js",
      "app.js",
      "sw.js",
      ...stageFiles,
    ])
      requireValid(Object.hasOwn(release.sha256, name));
    for (let i = 0; i < files.length; i += 5) {
      await Promise.all(
        files.slice(i, i + 5).map(async ([name, hash]) => {
          const bytes = await (await read(name)).arrayBuffer();
          requireValid((await hashBytes(new Uint8Array(bytes))) === hash);
        }),
      );
    }
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
    pop(
      jp(
        "配信中[はいしんちゅう]の " +
          release.version +
          " 版[ばん]を 確認[かくにん]しました。",
      ) +
        btn("reload", jp("読[よ]み直[なお]す")) +
        closeBtn(),
    );
  } catch {
    pop(
      jp(
        "更新[こうしん]を 確認[かくにん]できませんでした。今[いま]のまま 遊[あそ]べます。",
      ) + closeBtn(),
    );
  }
}
