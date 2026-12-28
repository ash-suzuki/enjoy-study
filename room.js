Object.assign(paths, {
  wardrobe: "M8 3Q12 10 16 3L22 7L19 12L17 11V21H7V11L5 12L2 7Z",
  seat: "M5 12V6Q5 3 9 3H15Q19 3 19 6V12M3 18V12Q5 9 7 12V14H17V12Q19 9 21 12V18ZM6 18V21M18 18V21",
  bag: "M4 8H20L21 21H3ZM8 10V6A4 4 0 0 1 16 6V10",
  spark: "M11 3L14 10L21 13L14 16L11 23L8 16L1 13L8 10ZM19 1V7M16 4H22",
  up: "M5 15L12 8L19 15",
  down: "M5 9L12 16L19 9",
  left: "M15 5L8 12L15 19",
  right: paths.arrow,
  stack: "M2 8L12 2L22 8L12 14ZM2 13L12 19L22 13M2 17L12 23L22 17",
});
Object.assign(actionIcons, {
  room: "seat",
  "rt:dress": "wardrobe",
  "rt:furnish": "seat",
  "rt:shop": "bag",
  wear: "check",
  resetDress: "undo",
  removePart: "close",
  checkout: "bag",
  buy: "check",
  autoPay: "spark",
  put: "add",
  store: "download",
  forward: "stack",
  backward: "stack",
  depth: "stack",
  ledger: "book",
  packList: "add",
  switchPack: "settings",
  removePack: "clear",
  installPack: "check",
  starter: "spark",
  clearFilters: "undo",
  archive: "download",
  "archive-player": "download",
  reloadData: "replay",
});
Object.assign(paths, {
  lock: "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 15V17",
  zoomIn: "M16 16L22 22M10 6V14M6 10H14M18 10A8 8 0 1 1 2 10A8 8 0 0 1 18 10",
  grid: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  wand: "M12 2L15 8L22 9L17 14L18 21L12 17L6 21L7 14L2 9L9 8Z",
});
Object.assign(actionIcons, {
  closet: "grid",
  mount: "add",
  unmount: "undo",
  quickShop: "bag",
  useItem: "check",
  zoom: "zoomIn",
});
let studio, order, drag;
function enterRoom() {
  studio = {
    all: catalog(p),
    tab: "dress",
    kind: "all",
    theme: -1,
    chosen: null,
    draft: { ...(p.dress || initialDress()) },
    zoom: false,
    collection: false,
  };
  roomView();
}
function selectedFurniture() {
  return (p.decor || []).find((f) => f.id === studio.selected && !f.stored);
}
function previewSlot(it) {
  if (onTable(it)) return tableSlots.find((s) => !p.display?.[s]) || "center";
  return fixedSlots.includes(it.surface) ? it.surface : null;
}
function stageHTML() {
  const { all, draft, tab, chosen, selected, zoom } = studio;
  const trial = tab === "shop" ? all.get(chosen) : null;
  const placed = (front) =>
    (p.decor || [])
      .map((f) => {
        const it = all.get(f.item);
        if (f.front !== front || f.stored || !it?.src) return "";
        const tag = tab === "furnish" ? "button" : "div";
        return (
          "<" +
          tag +
          ' data-act="object:' +
          f.id +
          '" class="placed ' +
          (selected === f.id ? "focused" : "") +
          '" style="' +
          roomPos(it, f) +
          '">' +
          itemArt(it) +
          '<span class="sr">' +
          labelOf(it) +
          "</span></" +
          tag +
          ">"
        );
      })
      .join("");
  const shown = { ...p.display };
  let extra = "";
  if (trial?.width) {
    const key = previewSlot(trial);
    if (key) shown[key] = trial.id;
    else
      extra =
        '<div class="placed preview" style="' +
        roomPos(trial, freePosition(trial, 0)) +
        '">' +
        itemArt(trial) +
        "</div>";
  }
  const outfit =
    trial && !trial.width ? { ...draft, [trial.kind]: trial.id } : draft;
  const big = tab !== "furnish" && zoom && !trial?.width;
  return (
    '<div class="stage ' +
    (big ? "zoomed" : "") +
    '">' +
    displayHTML(all, shown, tab === "furnish", studio.focus) +
    placed(false) +
    '<div class="hero">' +
    avatar(all, outfit) +
    "</div>" +
    placed(true) +
    extra +
    '<span class="nameplate">' +
    esc(p.name) +
    "</span></div>"
  );
}
function roomSelect(id, values, current, title) {
  return (
    '<select id="' +
    id +
    '" aria-label="' +
    title +
    '">' +
    values
      .map(
        ([v, name]) =>
          '<option value="' +
          v +
          '" ' +
          (String(v) === String(current) ? "selected" : "") +
          ">" +
          esc(name) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
const optionText = (text) => text.replace(/\[.*?\]/g, "");
const tile = (it) => '<span class="tile">' + itemArt(it, true) + "</span>";
const priceLabel = (it) =>
  '<span class="price">' +
  jewel(it.i) +
  number(prices[it.kind] / 2) +
  "</span>";
const shortName = (it) =>
  optionText(
    themeName(it.i) +
      " " +
      (it.source === "addon" ? addonLabel(it.name) : it.name),
  );
function wardrobeGrid() {
  const { all, draft } = studio;
  let cells = '<span class="grid-corner">' + jp("一式[いっしき]") + "</span>";
  const columns = [-1, 0, 1, 2, 3];
  for (const i of columns) {
    const active = slots.every((slot) => draft[slot] === starterId(slot, i));
    cells +=
      '<button data-act="starter:' +
      i +
      '" class="set-name series' +
      i +
      '" aria-pressed="' +
      active +
      '" aria-label="' +
      optionText(themeName(i)) +
      'の一式を試着">' +
      (i < 0 ? sym("wand") : jewel(i)) +
      jp(themeName(i)) +
      "</button>";
  }
  slots.forEach((slot, j) => {
    cells += '<span class="row-name">' + jp(partLabels[j]) + "</span>";
    for (const i of columns) {
      const it = all.get(starterId(slot, i)),
        active = draft[slot] === it.id,
        owned = owns(p, it);
      const state = owned ? (active ? "選択中" : "所持") : "試着";
      cells +=
        '<button data-act="selectItem:' +
        it.id +
        '" class="swatch series' +
        i +
        (active ? " active" : "") +
        '" aria-label="' +
        esc(shortName(it) + " " + state) +
        '" aria-pressed="' +
        active +
        '">' +
        tile(it) +
        (owned ? "" : '<span class="lock">' + sym("lock") + "</span>") +
        (active ? '<span class="tick">' + sym("check") + "</span>" : "") +
        "</button>";
    }
  });
  return '<div class="matrix">' + cells + "</div>";
}
function cardsFor(tab, kind, theme) {
  return [...studio.all.values()]
    .filter((it) => {
      if (it.alias || (theme >= 0 && it.i !== theme)) return false;
      if (tab === "shop") {
        if (it.disabled || !["shop", "addon"].includes(it.source)) return false;
      } else if (!owns(p, it) || (tab === "dress" ? it.width : !it.width))
        return false;
      switch (kind) {
        case "all":
          return true;
        case "wearables":
          return slots.includes(it.kind);
        case "items":
          return !!it.width;
        case "table":
          return onTable(it);
        case "fixed":
          return !!roomPatches[it.surface];
        case "free":
          return movable(it);
        case "addon":
          return it.source === "addon";
        default:
          return it.kind === kind;
      }
    })
    .sort((a, b) => {
      const rank = (it) =>
        it.source === "award"
          ? -2
          : it.source === "addon"
            ? -1
            : it.variant
              ? 30
              : it.shape
                ? 6 + Object.keys(furniture).indexOf(it.shape)
                : kinds.indexOf(it.kind);
      return rank(a) - rank(b);
    });
}
function panels() {
  const { draft, kind, theme, tab, chosen, collection } = studio;
  const shop = tab === "shop",
    dress = tab === "dress";
  const needed = slots.filter(
    (s) => draft[s] && !owns(p, studio.all.get(draft[s])),
  ).length;
  const switcher = dress
    ? btn(
        "closet",
        jp(collection ? "基本[きほん]の 5組[くみ]" : "持[も]ち物[もの]"),
        "collection-btn",
      )
    : "";
  if (dress && !collection) {
    return (
      '<div class="rack-intro"><span>' +
      (needed
        ? jp("試着中[しちゃくちゅう]　未購入[みこうにゅう] ") +
          number(needed) +
          jp(" 点[てん]")
        : jp("一式[いっしき]や 部位[ぶい]を 選[えら]んで 試着[しちゃく]")) +
      "</span>" +
      switcher +
      '</div><div class="goods basics">' +
      wardrobeGrid() +
      "</div>"
    );
  }
  const choices = [["all", "すべて"]];
  if (shop)
    choices.push(["wearables", "着替え（きがえ）"], ["items", "アイテム"]);
  if (shop || dress)
    choices.push(...slots.map((k, i) => [k, optionText(partLabels[i])]));
  if (!dress)
    choices.push(
      ["wand", "杖（つえ）"],
      ["table", "テーブルの上（うえ）"],
      ["fixed", "家具の交換（こうかん）"],
      ["free", "床と壁（ゆか・かべ）"],
      ["small", "小型"],
      ["medium", "中型"],
      ["large", "大型"],
    );
  if (p.addons?.length) choices.push(["addon", "アドオン"]);
  const tools =
    '<div class="filters">' +
    roomSelect("kinds", choices, kind, "しゅるい") +
    roomSelect(
      "themes",
      [[-1, "全系統（すべて）"], ...themes.map((name, i) => [i, name])],
      theme,
      "けいとう",
    ) +
    switcher +
    "</div>";
  const cards = cardsFor(tab, kind, theme)
    .map((it) => {
      const owned = owns(p, it),
        ready = !!it.src;
      const mounted = it.width ? placedCount(p, it.id) : 0;
      const selected = dress ? draft[it.kind] === it.id : chosen === it.id;
      const line = !ready
        ? jp("画像[がぞう]なし")
        : shop
          ? owned
            ? sym("check") + jp("所持[しょじ]")
            : priceLabel(it)
          : it.width
            ? number(mounted) + " / " + capacity(it)
            : it.source === "award"
              ? "★ " + jp("限定[げんてい]")
              : jp(themeName(it.i));
      return btn(
        "selectItem:" + it.id,
        tile(it) +
          "<span>" +
          labelOf(it) +
          "</span><small>" +
          line +
          "</small>",
        "card series" + it.i + (selected ? " chosen" : ""),
        !ready,
      );
    })
    .join("");
  const extra =
    dress && slots.includes(kind) && kind !== "outfit"
      ? btn("removePart", jp("なし"), "card " + (!draft[kind] ? "chosen" : ""))
      : "";
  const empty =
    '<div class="empty">' +
    (shop
      ? jp("商品[しょうひん]が ありません。")
      : jp("まだ 持[も]っていません。") +
        '<div class="shortcuts">' +
        (tab === "furnish" && kind === "all"
          ? btn("quickShop:wand", jp("杖[つえ]")) +
            btn("quickShop:table", jp("テーブルの 小物[こもの]"))
          : "") +
        btn(
          "quickShop:" +
            (kind === "all" ? (dress ? "wearables" : "items") : kind),
          "ショップ",
        ) +
        "</div>") +
    "</div>";
  return tools + '<div class="goods">' + extra + (cards || empty) + "</div>";
}
function pendingItem() {
  const { draft, all, chosen } = studio;
  const ids = [chosen, ...Object.values(draft)];
  return ids
    .map((id) => all.get(id))
    .find((it) => it && draft[it.kind] === it.id && !owns(p, it));
}
function displayControls(it) {
  const mounted = Object.entries(p.display || {})
    .filter(([, id]) => id === it.id)
    .map(([k]) => k);
  const n = placedCount(p, it.id);
  let controls = "";
  if (onTable(it)) {
    const positions = ["左[ひだり]", "中央[ちゅうおう]", "右[みぎ]"];
    controls +=
      '<div class="adjust tabletop"><span>テーブル</span>' +
      tableSlots
        .map((s, i) => {
          const current = p.display?.[s],
            same = current === it.id;
          return btn(
            (same ? "unmount:" : "mount:") + s,
            jp(
              positions[i] +
                (same ? "を外[はず]す" : current ? "と交換[こうかん]" : ""),
            ),
            same ? "chosen" : "",
            !same && n >= capacity(it),
          );
        })
        .join("") +
      "</div>";
  }
  if (fixedSlots.includes(it.surface)) {
    const key = it.surface,
      wand = key === "wand";
    return mounted.length
      ? btn(
          "unmount:" + key,
          jp(wand ? "杖[つえ]を 収納[しゅうのう]" : "元[もと]に 戻[もど]す"),
        )
      : btn(
          "mount:" + key,
          jp(
            wand
              ? "杖置[つえお]きに 飾[かざ]る"
              : furniture[key][0] + "を 交換[こうかん]",
          ),
          "primary",
        );
  }
  if (movable(it)) {
    const list = (p.decor || []).filter((x) => !x.stored && x.item === it.id);
    controls +=
      '<div class="adjust">' +
      list
        .map((x, i) => btn("object:" + x.id, sym("edit") + number(i + 1)))
        .join("") +
      btn(
        "put",
        jp(
          it.surface === "wall"
            ? "壁[かべ]に 飾[かざ]る"
            : "床[ゆか]に 置[お]く",
        ),
        "primary",
        n >= capacity(it),
      ) +
      "</div>";
  }
  return controls;
}
function toolbar() {
  const { all, tab, chosen } = studio,
    it = all.get(chosen),
    f = selectedFurniture();
  const offer = (item) =>
    '<span class="choice-label">' +
    labelOf(item) +
    priceLabel(item) +
    "</span>" +
    btn("checkout", jp("買[か]う"), "primary");
  if (tab === "dress") {
    const trial = pendingItem();
    return (
      btn("resetDress", jp("戻[もど]す")) +
      (trial
        ? offer(trial)
        : btn("wear", jp("着替[きが]えを 保存[ほぞん]"), "primary"))
    );
  }
  if (tab === "shop")
    return !it
      ? jp("品物[しなもの]を 選[えら]んで 試[ため]そう")
      : owns(p, it)
        ? '<span class="choice-label">' +
          labelOf(it) +
          "</span>" +
          btn(
            "useItem",
            jp(it.width ? "飾[かざ]る" : "着替[きが]える"),
            "primary",
          )
        : offer(it);
  if (f)
    return (
      '<div class="adjust">' +
      ["left", "up", "down", "right"]
        .map(
          (k, i) =>
            '<button data-act="move:' +
            k +
            '" aria-label="' +
            ["ひだり", "うえ", "した", "みぎ"][i] +
            '">' +
            sym(k) +
            "</button>",
        )
        .join("") +
      btn("store", jp("収納[しゅうのう]")) +
      '</div><div class="adjust">' +
      btn("backward", jp("奥[おく]へ")) +
      btn("forward", jp("前[まえ]へ")) +
      btn(
        "depth",
        jp(
          f.front ? "自分[じぶん]の 後[うし]ろへ" : "自分[じぶん]の 前[まえ]へ",
        ),
      ) +
      "</div>"
    );
  if (!it) return jp("飾[かざ]る アイテムを 選[えら]ぼう");
  return displayControls(it);
}
function roomView(message = "") {
  const { tab } = studio;
  const listKey = [tab, studio.collection, studio.theme, studio.kind].join("/");
  const scroll =
    listKey === studio.previousList
      ? app.querySelector(".goods")?.scrollTop || 0
      : 0;
  const active = document.activeElement?.dataset?.act;
  studio.previousList = listKey;
  const canZoom =
    tab === "dress" ||
    (tab === "shop" && !studio.all.get(studio.chosen)?.width);
  const content =
    '<div class="place"><div class="frame">' +
    stageHTML() +
    (canZoom
      ? btn("zoom", jp(studio.zoom ? "部屋[へや]" : "拡大[かくだい]"))
      : "") +
    (message
      ? '<div role="status" class="notice">' + jp(message) + "</div>"
      : "") +
    '</div><div class="controls">' +
    toolbar() +
    '</div></div><section class="panel wardrobe"><div class="room-tabs">' +
    ["dress", "shop", "furnish"]
      .map((key, i) =>
        btn(
          "rt:" + key,
          jp(["着替[きが]え", "ショップ", "アイテム"][i]),
          key === tab ? "chosen" : "",
        ),
      )
      .join("") +
    "</div>" +
    panels() +
    "</section>";
  if (view === "room") {
    app.querySelector(".atelier").innerHTML = content;
    app.querySelector("header .jewels").outerHTML = jewels(p.coins);
  } else
    draw(
      "<header>" +
        btn("home", "ホーム", "glass") +
        jewels(p.coins) +
        btn("ledger", jp("通帳[つうちょう]"), "glass") +
        '</header><div class="atelier">' +
        content +
        "</div>",
      "room",
    );
  app.querySelector(".goods").scrollTop = scroll;
  if (active && document.activeElement === document.body)
    app
      .querySelector('[data-act="' + CSS.escape(active) + '"]')
      ?.focus({ preventScroll: true });
}
async function commitPlayer(next) {
  const players = state.players.slice();
  players[state.current] = next;
  await save({ ...state, players });
}
function checkout() {
  const item =
    studio.tab === "dress" ? pendingItem() : studio.all.get(studio.chosen);
  if (!item || owns(p, item)) return;
  order = { item, id: uid() };
  pop(
    "<h2>" +
      itemTitle(item) +
      '</h2><div class="tile payArt">' +
      itemArt(item, true) +
      "</div><p>" +
      jewel(item.i) +
      jewelTypes[item.i].name +
      "なら " +
      number(prices[item.kind] / 2) +
      jp(" 個[こ]") +
      "<br>" +
      jp("他[ほか]の ジュエルなら ") +
      number(prices[item.kind]) +
      jp(" 個[こ]") +
      '</p><div class="pay">' +
      jewelTypes
        .map(
          ({ name }, i) =>
            "<label>" +
            jewel(i) +
            '<span aria-hidden="true">' +
            name +
            "</span>" +
            '<input type="number" inputmode="numeric" min="0" max="' +
            p.coins[i] +
            '" step="1"> / ' +
            number(p.coins[i]) +
            "</label>",
        )
        .join("") +
      '</div><p id="needed" role="status"></p>' +
      btn("autoPay", jp("自動[じどう]で 選[えら]ぶ")) +
      "<br>" +
      closeBtn() +
      btn("buy", jp("購入[こうにゅう]を 確定[かくてい]"), "primary", true),
  );
  payment(true);
}
function payment(auto = false) {
  const values = autoPay(order.item, p.coins);
  const chosen = Array.from(
    modal.querySelectorAll(".pay input"),
    (input, i) => {
      if (auto) input.value = values[i];
      return input.valueAsNumber;
    },
  );
  const ok = canPay(order.item, chosen, p.coins),
    left = due(order.item, chosen);
  modal.querySelector('[data-act="buy"]').disabled = !ok;
  modal.querySelector("#needed").innerHTML = ok
    ? jp("支払[しはら]い 合計[ごうけい] ") +
      number(chosen.reduce((a, b) => a + b)) +
      jp("個[こ]")
    : left > 0
      ? jp("あと ") + number(left) + jp(" 個分[こぶん] 必要[ひつよう]です。")
      : jp("数[かず]を 確認[かくにん]してね。");
  return chosen;
}
modal.addEventListener("input", (e) => {
  if (e.target.matches(".pay input")) payment();
});
function ledger() {
  const spent = zeros(),
    all = catalog(p);
  const parts = [zeros(), zeros(), zeros()];
  for (const log of p.log)
    for (let i = 0; i < 4; i++) {
      parts[+!!log.review][i] += log.gain[i];
      parts[2][i] += log.bonus[i];
    }
  const rows = (p.receipts || [])
    .slice()
    .reverse()
    .map((t) => {
      t.pay.forEach((v, i) => (spent[i] += v));
      return (
        "<p>" +
        new Date(t.when).toLocaleDateString("ja-JP") +
        "　" +
        itemTitle(all.get(t.item)) +
        "</p>" +
        jewels(t.pay)
      );
    });
  pop(
    "<h2>" +
      jp("集[あつ]めた ジュエル") +
      "</h2>" +
      jewels(
        p.coins.map((n, i) => n + spent[i]),
        { names: true },
      ) +
      "<h3>" +
      jp("使[つか]った ジュエル") +
      "</h3>" +
      jewels(spent) +
      "<details><summary>" +
      jp("獲得[かくとく]の 内訳[うちわけ]") +
      "</summary>" +
      parts
        .map(
          (v, i) =>
            "<p>" +
            jp(["通常[つうじょう]", "復習[ふくしゅう]", "クリアゲッター"][i]) +
            "</p>" +
            jewels(v),
        )
        .join("") +
      "</details>" +
      "<details><summary>" +
      jp("購入[こうにゅう] 履歴[りれき]") +
      "</summary>" +
      rows.join("") +
      "</details>" +
      closeBtn(),
  );
}
function freePosition(it, n) {
  if (it.surface === "wall")
    return constrain(it, 810 - it.width / 2 + 90 * n, 122 + 40 * n);
  return constrain(it, 976 + 146 * n, 1070 - it.height + 55 * n);
}
async function changeDisplay(action, slot) {
  const it = studio.all.get(studio.chosen);
  if (!it?.src || !owns(p, it) || !allowedAt(it, slot)) return;
  const display = { ...p.display };
  if (action === "unmount") {
    if (display[slot] !== it.id) return;
    delete display[slot];
  } else {
    if (placedCount(p, it.id) >= capacity(it)) return;
    display[slot] = it.id;
  }
  await commitPlayer({ ...p, display, roomVersion: 2 });
  studio.focus = action === "mount" ? slot : null;
  roomView(
    action === "mount" ? "飾[かざ]ったよ！" : "元[もと]に 戻[もど]したよ。",
  );
}
async function changeFurniture(action, key) {
  const { all, chosen } = studio,
    decor = structuredClone(p.decor || []);
  let f = decor.find((x) => x.id === studio.selected && !x.stored);
  if (action === "put") {
    const it = all.get(chosen);
    if (!movable(it) || !owns(p, it) || placedCount(p, it.id) >= capacity(it))
      return;
    const existing = decor.filter((x) => x.item === chosen);
    f = existing.find((x) => x.stored);
    if (!f) {
      if (existing.length >= limits[it.kind]) return;
      const n = existing.length;
      f = {
        id: uid(),
        item: chosen,
        front: false,
        ...freePosition(it, n),
      };
      decor.push(f);
    }
    f.stored = false;
    studio.selected = f.id;
  } else {
    if (!f) return;
    const item = all.get(f.item);
    if (action === "store") {
      f.stored = true;
      studio.selected = null;
    }
    if (action === "depth") f.front = !f.front;
    if (action === "forward" || action === "backward") {
      const index = decor.indexOf(f),
        step = action === "forward" ? 1 : -1;
      for (let i = index + step; decor[i]; i += step)
        if (!decor[i].stored && decor[i].front === f.front) {
          decor[index] = decor[i];
          decor[i] = f;
          break;
        }
    }
    if (action === "move") {
      const [dx, dy] = {
        left: [-10, 0],
        right: [10, 0],
        up: [0, -10],
        down: [0, 10],
      }[key];
      Object.assign(f, constrain(item, f.x + dx, f.y + dy));
    }
    if (action === "drag") Object.assign(f, constrain(item, key.x, key.y));
  }
  await commitPlayer({ ...p, decor, roomVersion: 2 });
  roomView();
}
function switchTab(tab, kind = "all") {
  Object.assign(studio, {
    tab,
    kind,
    theme: -1,
    chosen: null,
    selected: null,
    focus: null,
    collection: false,
    zoom: false,
    draft: { ...(p.dress || initialDress()) },
  });
}
async function roomAction(a, k) {
  if (a === "room") return enterRoom();
  if (a === "ledger") return ledger();
  const { all, draft, kind } = studio;
  switch (a) {
    case "rt":
      switchTab(k);
      break;
    case "quickShop":
      switchTab("shop", k);
      break;
    case "closet":
      studio.collection = !studio.collection;
      studio.kind = "all";
      studio.theme = -1;
      studio.chosen = null;
      break;
    case "useItem": {
      const it = all.get(studio.chosen);
      if (!owns(p, it)) return;
      switchTab(it.width ? "furnish" : "dress", it.kind);
      studio.chosen = it.id;
      if (!it.width) {
        studio.draft[it.kind] = it.id;
        studio.collection = it.id !== starterId(it.kind, it.i);
      }
      break;
    }

    case "selectItem": {
      const it = all.get(k);
      if (!it?.src || it.alias) return;
      if (studio.tab === "dress" && slots.includes(it.kind)) {
        draft[it.kind] =
          draft[it.kind] === k && it.kind !== "outfit" ? null : k;
      }
      studio.chosen = k;
      studio.selected = studio.focus = null;
      if (
        studio.tab === "furnish" &&
        fixedSlots.includes(it.surface) &&
        p.display?.[it.surface] === k
      )
        studio.focus = it.surface;
      break;
    }
    case "zoom":
      studio.zoom = !studio.zoom;
      break;
    case "starter":
      studio.draft = initialDress(Number(k));
      studio.chosen = null;
      break;
    case "removePart":
      if (slots.includes(kind) && kind !== "outfit") draft[kind] = null;
      break;
    case "resetDress":
      studio.draft = { ...(p.dress || initialDress()) };
      studio.chosen = null;
      break;
    case "wear": {
      try {
        const files = [heroBase];
        for (const slot of slots) {
          if (!draft[slot] && slot !== "outfit") continue;
          const it = all.get(draft[slot]);
          requireValid(it && it.kind === slot && it.src && owns(p, it));
          files.push(it.src);
        }
        await Promise.all(
          files.map((src) => {
            const img = new Image();
            img.src = src;
            return img.decode();
          }),
        );
      } catch {
        return roomView(
          "未購入[みこうにゅう]の 品[しな]や 画像[がぞう]を 確認[かくにん]してね。",
        );
      }
      await commitPlayer({ ...p, dress: { ...draft }, roomVersion: 2 });
      return roomView("着替[きが]えを 保存[ほぞん]したよ。");
    }
    case "checkout":
      return checkout();
    case "autoPay":
      return payment(true);
    case "buy": {
      if (!order) return;
      const next = {
        ...p,
        owned: p.owned.slice(),
        receipts: [...(p.receipts || [])],
        roomVersion: 2,
      };
      if (!buy(next, order.item, payment(), order.id)) return;
      order = null;
      await commitPlayer(next);
      modal.close();
      return roomView("購入[こうにゅう]したよ！");
    }
    case "focusSlot": {
      const id = p.display?.[k];
      if (id) {
        studio.chosen = id;
        studio.focus = k;
        studio.kind = "all";
        studio.theme = -1;
        studio.selected = null;
      } else {
        const category = k === "wand" ? "wand" : "fixed";
        switchTab("shop", category);
        studio.chosen = cardsFor("shop", category, -1).find(
          (it) => it.surface === k,
        )?.id;
      }
      break;
    }
    case "mount":
    case "unmount":
      return changeDisplay(a, k);
    case "object":
      studio.focus = null;
      studio.selected = k;
      studio.chosen = selectedFurniture()?.item;
      break;
    default:
      return changeFurniture(a, k);
  }
  roomView();
}
app.addEventListener("change", (e) => {
  if (view !== "room") return;
  if (e.target.id === "kinds") studio.kind = e.target.value;
  if (e.target.id === "themes") studio.theme = +e.target.value;
  studio.selected = studio.chosen = studio.focus = null;
  roomView();
});
app.addEventListener(
  "error",
  (e) => {
    const el = e.target;
    if (view !== "room" || el.tagName !== "IMG" || !el.closest(".hero")) return;
    const src = el.getAttribute("src");
    if (!unavailable.has(src)) {
      unavailable.add(src);
      roomView(
        "画像[がぞう]が ないので 初期[しょき]の 服[ふく]で 表示[ひょうじ]しています。",
      );
    }
  },
  true,
);
app.addEventListener("pointerdown", (e) => {
  const el = e.target.closest("button.placed");
  if (!el || busy || drag || e.button !== 0) return;
  const id = el.dataset.act.split(":")[1],
    f = p.decor.find((x) => x.id === id);
  el.setPointerCapture(e.pointerId);
  drag = {
    el,
    f,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    scale: 1600 / el.parentNode.getBoundingClientRect().width,
  };
});
app.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const { f, x, y, scale, el } = drag,
    it = studio.all.get(f.item);
  drag.pos = constrain(
    it,
    f.x + (e.clientX - x) * scale,
    f.y + (e.clientY - y) * scale,
  );
  el.style.cssText = roomPos(it, drag.pos);
});
function endDrag(e) {
  if (!drag || drag.id !== e.pointerId) return;
  const { f, pos } = drag;
  drag = null;
  if (e.type !== "pointerup" || busy) return roomView();
  if (!pos) return;
  studio.selected = f.id;
  studio.chosen = f.item;
  busy = true;
  changeFurniture("drag", pos)
    .then(() => (busy = false))
    .catch(failure);
}
app.addEventListener("pointerup", endDrag);
app.addEventListener("pointercancel", endDrag);
document.addEventListener("keydown", (e) => {
  if (
    view === "room" &&
    !modal.open &&
    studio.tab === "furnish" &&
    studio.selected &&
    e.target.tagName !== "SELECT" &&
    /^Arrow/.test(e.key)
  ) {
    e.preventDefault();
    app
      .querySelector('[data-act="move:' + e.key.slice(5).toLowerCase() + '"]')
      ?.click();
  }
});
let prizeCatalog;
function prizeArt(axis, mark) {
  prizeCatalog ??= coreCatalog();
  const first = prizeCatalog.has([axis, mark, 0, 0].join("-")) ? 0 : 1;
  return (
    '<span class="prize-art">' +
    series
      .map((_, i) => {
        const item = prizeCatalog.get([axis, mark, i, first].join("-"));
        return (
          '<span class="tile series' +
          i +
          '">' +
          itemArt(item, true) +
          "</span>"
        );
      })
      .join("") +
    "</span>"
  );
}
