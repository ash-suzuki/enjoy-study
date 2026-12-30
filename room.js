Object.assign(paths, {
  bag: "M4 8H20L21 21H3ZM8 10V6A4 4 0 0 1 16 6V10",
  grid: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  up: "M5 15L12 8L19 15",
  down: "M5 9L12 16L19 9",
  left: "M15 5L8 12L15 19",
  right: paths.arrow,
  stack: "M2 8L12 2L22 8L12 14ZM2 13L12 19L22 13M2 17L12 23L22 17",
});
Object.assign(actionIcons, {
  wear: "check",
  resetDress: "undo",
  checkout: "bag",
  buy: "check",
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
  clearFilters: "undo",
  archive: "download",
  "archive-player": "download",
  reloadData: "replay",
});
Object.assign(paths, {
  lock: "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 15V17",
  overview: "M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M7 9H17V15H7Z",
  zoomIn: "M16 16L22 22M10 6V14M6 10H14M18 10A8 8 0 1 1 2 10A8 8 0 0 1 18 10",
});
Object.assign(actionIcons, {
  mount: "add",
  unmount: "undo",
  quickShop: "bag",
  useItem: "check",
});
let studio, order, drag;
function enterRoom() {
  studio = { all: catalog(p) };
  switchTab(null);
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
  const { all, draft, tab, chosen, selected } = studio;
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
  if (trial?.width && !placedCount(p, trial.id)) {
    const key = previewSlot(trial);
    if (key) shown[key] = trial.id;
    else
      extra =
        '<div class="placed preview" style="' +
        roomPos(
          trial,
          (p.decor || []).find((f) => f.stored && f.item === trial.id) ||
            freePosition(trial, 0),
        ) +
        '">' +
        itemArt(trial) +
        "</div>";
  }
  const outfit =
    trial && !trial.width ? { ...draft, [trial.kind]: trial.id } : draft;
  return (
    '<div class="stage">' +
    displayHTML(all, shown, tab === "furnish", studio.focus) +
    placed(false) +
    '<div class="hero" role="img" aria-label="' +
    esc(p.name) +
    '">' +
    avatar(all, outfit) +
    "</div>" +
    placed(true) +
    extra +
    "</div>"
  );
}
const tile = (it) => '<span class="tile">' + itemArt(it, true) + "</span>";
const priceLabel = (it) =>
  '<span class="price">' +
  jewel(it.i) +
  number(jewelPrice(it, it.i)) +
  "</span>";
const tabNames = {
  wrist: "腕飾[うでかざ]り",
  head: "髪飾[かみかざ]り",
  shoes: "靴[くつ]",
  outfit: "服[ふく]",
  items: "アイテム",
  all: "すべて",
  wand: "杖[つえ]",
  table: "小物[こもの]",
  desk: "テーブル",
  sofa: "ソファ",
  wallclock: furniture.wallclock[0],
  bed: furniture.bed[0],
  rug: furniture.rug[0],
  free: "床[ゆか]と壁[かべ]",
};
const itemCategory = (it) => (movable(it) ? "free" : it.surface);
function categories(tab) {
  if (tab === "dress") return wardrobeOrder;
  if (tab === "shop") return [...wardrobeOrder, "items"];
  const list = ["all", "wand", "table", "desk", "sofa", "wallclock", "bed", "rug"];
  if (
    [...studio.all.values()].some(
      (it) => movable(it) && (!it.shape || !it.disabled) && owns(p, it),
    )
  )
    list.push("free");
  return list;
}
function categoryIcon(key) {
  const { all } = studio;
  switch (key) {
    case "all":
      return sym("grid");
    case "free":
      return sym("stack");
    case "items":
      return '<span class="tile"><img alt="" src="assets/menu/furnish.webp"></span>';
    case "table":
      return tile(all.get("core/shop-grimoire/cute"));
    case "desk":
      return tile(all.get("core/shop-desk/cool"));
    case "sofa":
      return tile(all.get("core/shop-sofa/natural"));
    case "bed":
      return tile(all.get("core/shop-bed/cute"));
    case "rug":
      return tile(all.get("core/shop-rug/pop"));
    case "wallclock":
      return tile(all.get("core/shop-wallclock/cool"));
    case "wand":
      return tile(all.get(starterId("wand", 1)));
    default:
      return tile(all.get(starterId(key)));
  }
}
function goodsPanel(contents, cls = "") {
  const { all, draft, kind, tab } = studio;
  const keys = categories(tab);
  const title = {
    dress: "着替える部位",
    shop: "商品の種類",
    furnish: "アイテムの種類",
  }[tab];
  const tabs = keys
    .map((key) => {
      const selected = key === kind;
      const worn = tab === "dress" && all.get(draft[key]);
      const lock =
        worn && !owns(p, worn)
          ? '<span class="lock">' +
            sym("lock") +
            '<span class="sr">未購入</span></span>'
          : "";
      return `<button role="tab" id="part-${key}" data-act="part:${key}" aria-controls="goods-panel" aria-selected="${selected}" tabindex="${selected ? 0 : -1}">${worn?.src ? tile(worn) : categoryIcon(key)}${jp(tabNames[key])}${lock}</button>`;
    })
    .join("");
  return `<div class="part-tabs${keys.length > 4 ? " many" : ""}" role="tablist" aria-label="${title}">${tabs}</div><div class="goods ${cls}" role="tabpanel" id="goods-panel" aria-labelledby="part-${kind}">${contents}</div>`;
}
function wardrobePanel() {
  const { all, draft, kind } = studio;
  const card = (it) => {
    const active = draft[kind] === it.id;
    const owned = owns(p, it);
    const state = !it.src
      ? jp("画像[がぞう]なし")
      : !owned
        ? sym("lock") + priceLabel(it)
        : it.source === "award"
          ? "★ " + jp("限定[げんてい]")
          : jp("所持[しょじ]");
    return (
      '<button class="garment series' +
      it.i +
      '" data-act="selectItem:' +
      esc(it.id) +
      '" aria-pressed="' +
      active +
      '" ' +
      (!it.src ? "disabled" : "") +
      ">" +
      tile(it) +
      '<span class="garment-name">' +
      labelOf(it) +
      "</span><small>" +
      state +
      "</small>" +
      (active ? '<span class="tick">' + sym("check") + "</span>" : "") +
      "</button>"
    );
  };
  // Always offer the five original pieces to try on. Keep earned items,
  // purchased add-ons and older colour variations in the same list.
  const basic = [-1, 0, 1, 2, 3].map((i) => all.get(starterId(kind, i)));
  const extras = [...all.values()].filter(
    (it) => it.kind === kind && !it.alias && owns(p, it) && !basic.includes(it),
  );
  const none =
    kind === "outfit"
      ? ""
      : '<button data-act="removePart" aria-pressed="' +
        !draft[kind] +
        '" class="garment series-1">' +
        sym("close") +
        "なし</button>";
  const previous = extras.filter((it) => it.oldAward);
  const oldList = previous.length
    ? '<details class="old-garments"' +
      (previous.some((it) => it.id === draft[kind]) ? " open" : "") +
      "><summary>" +
      jp("以前[いぜん]の 限定品[げんていひん]") +
      "</summary><div>" +
      previous.map(card).join("") +
      "</div></details>"
    : "";
  return goodsPanel(
    basic.map(card).join("") +
      none +
      extras
        .filter((it) => !it.oldAward)
        .map(card)
        .join("") +
      oldList,
    "garments",
  );
}
function cardsFor(tab, kind) {
  return [...studio.all.values()]
    .filter((it) => {
      if (it.alias || (it.disabled && it.shape)) return false;
      if (tab === "shop") {
        if (it.disabled || !["shop", "addon"].includes(it.source)) return false;
        return (
          kind === "all" || (kind === "items" ? !!it.width : it.kind === kind)
        );
      }
      return (
        owns(p, it) && it.width && (kind === "all" || itemCategory(it) === kind)
      );
    })
    .sort((a, b) => {
      const rank = (it) =>
        it.source === "award"
          ? -2
          : it.source === "addon"
            ? -1
            : it.variant
              ? 30
              : it.width
                ? 4 + itemOrder.indexOf(it.shape || it.kind)
                : wardrobeOrder.indexOf(it.kind);
      return rank(a) - rank(b);
    });
}
function panels() {
  const { kind, tab, chosen } = studio;
  if (tab === "dress") return wardrobePanel();
  const shop = tab === "shop";
  const cards = cardsFor(tab, kind)
    .map((it) => {
      const owned = owns(p, it),
        ready = !!it.src;
      const mounted = it.width ? placedCount(p, it.id) : 0;
      const selected = chosen === it.id;
      const line = !ready
        ? jp("画像[がぞう]なし")
        : shop
          ? owned
            ? sym("check") + jp("所持[しょじ]")
            : priceLabel(it)
          : number(mounted) + " / " + capacity(it);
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
        btn("quickShop:" + (kind === "all" ? "items" : kind), "ショップ") +
        "</div>") +
    "</div>";
  return goodsPanel(
    cards || empty,
    shop && kind !== "items" ? "shop-clothes" : "",
  );
}
function pendingItem() {
  const { draft, all, chosen } = studio;
  const ids = [chosen, ...wardrobeOrder.map((k) => draft[k])];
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
  if (tab === "shop") {
    if (!it) return jp("品物[しなもの]を 選[えら]んで 試[ため]そう");
    if (!owns(p, it)) return offer(it);
    const slot = previewSlot(it);
    const label = !it.width
      ? "着替[きが]える"
      : placedCount(p, it.id)
        ? "配置[はいち]を 見[み]る"
        : slot === "center" && p.display?.center
          ? "中央[ちゅうおう]と 交換[こうかん]して 飾[かざ]る"
          : "飾[かざ]る";
    return (
      '<span class="choice-label">' +
      labelOf(it) +
      "</span>" +
      btn("useItem", jp(label), "primary")
    );
  }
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
  if (!it) {
    const kind = studio.kind;
    if (Object.hasOwn(roomPatches, kind))
      return jp("交換[こうかん]する " + tabNames[kind] + "を 選[えら]ぼう");
    if (kind === "table")
      return jp("テーブルに 置[お]く 小物[こもの]を 選[えら]ぼう");
    return jp("飾[かざ]る アイテムを 選[えら]ぼう");
  }
  return displayControls(it);
}
// All crops use the same 1600 × 1200 scene. Changing the viewport never
// changes a saved position or the relation between a prop and its surface.
const roomCrops = {
  whole: [0, 0, 1600, 1200],
  desk: [0, 555, 570, 620],
  table: [0, 617, 565, 383],
  sofa: [0, 340, 685, 520],
  wallclock: [1021, 165, 300, 330],
  bed: [1160, 320, 440, 650],
  rug: [42, 685, 1516, 515],
  wand: [1070, 250, 500, 840],
};
function cameraTarget() {
  const it = studio.all.get(studio.chosen);
  if (it?.width) {
    if (onTable(it)) return "table";
    return roomCrops[it.surface] ? it.surface : "whole";
  }
  if (studio.tab === "furnish")
    return roomCrops[studio.kind] ? studio.kind : "whole";
  if (studio.tab === "shop" && studio.kind === "items") return "whole";
  return "hero";
}
function layoutRoom() {
  if (view !== "room") return;
  const stage = app.querySelector(".stage"),
    free = app.querySelector(".sight").getBoundingClientRect();
  const cx = free.x + free.width / 2,
    cy = free.y + free.height / 2;
  const target = studio.zoom ? "whole" : cameraTarget();
  stage.dataset.detail = target;
  stage.querySelector(".hero").hidden = !["whole", "hero"].includes(target);
  let scale, x, y;
  if (target === "hero") {
    // In portrait the drawer covers the lower half of the room. Frame the
    // carpet just above its edge so the shoes remain on the floor.
    const bottom =
      studio.tab && free.right > app.clientWidth * 0.9
        ? free.bottom + 12
        : app.clientHeight;
    scale = Math.max(bottom / 1200, free.width / 1600);
    x = cx - 800 * scale;
    y = (bottom - 1200 * scale) * 0.9;
    // 512 × 768 の中央から左右216pxを確保し、腕飾りのリボンまで収める。
    const height = Math.min(free.height * 0.96, free.width * (768 / 432));
    Object.assign(stage.querySelector(".hero").style, {
      width: (height * 2) / 3 + "px",
      height: height + "px",
      top: cy - y - height / 2 + "px",
      left: cx - x - height / 3 + "px",
    });
  } else {
    const [left, top, w, h] = roomCrops[target];
    scale = Math.min(free.width / w, free.height / h);
    const offset = (start, available, center, length) =>
      length <= available
        ? start + (available - length) / 2
        : Math.min(
            start,
            Math.max(
              start + available - length,
              start + available / 2 - center * scale,
            ),
          );
    x = offset(free.x, free.width, left + w / 2, 1600 * scale);
    y = offset(free.y, free.height, top + h / 2, 1200 * scale);
  }
  // Feather just the margin behind a side panel if the painting ends there.
  const edge = x + 1600 * scale;
  stage.classList.toggle(
    "fade-edge",
    edge > free.right && edge < app.clientWidth,
  );
  stage.style.setProperty("--fade-start", free.right - x + "px");
  Object.assign(stage.style, {
    width: 1600 * scale + "px",
    height: 1200 * scale + "px",
    left: x + "px",
    top: y + "px",
  });
}
window.addEventListener("resize", layoutRoom);
function roomMenu(tab) {
  const buttons = ["dress", "shop", "furnish"]
    .map((key, i) =>
      btn(
        "rt:" + key,
        '<img alt="" src="assets/menu/' +
          key +
          '.webp">' +
          jp(["着替[きが]え", "ショップ", "アイテム"][i]),
        key === tab ? "chosen" : "",
      ),
    )
    .join("");
  if (!tab) return '<div class="room-dock">' + buttons + "</div>";
  return (
    '<section class="wardrobe"><div class="room-tabs">' +
    buttons +
    '<button data-act="rt:close" aria-label="メニューを閉じる">' +
    sym("close") +
    "</button></div>" +
    panels() +
    '<div class="controls">' +
    toolbar() +
    "</div></section>"
  );
}
function roomView(message = "") {
  const { tab } = studio;
  const listKey = [tab, studio.kind].join("/");
  const sameList = listKey === studio.previousList;
  const scroll = sameList ? app.querySelector(".goods")?.scrollTop || 0 : 0;
  const active = document.activeElement?.dataset?.act;
  studio.previousList = listKey;
  const content =
    stageHTML() +
    '<div class="sight">' +
    (cameraTarget() !== "whole"
      ? btn(
          "zoom",
          sym(studio.zoom ? "zoomIn" : "overview") +
            jp(studio.zoom ? "拡大[かくだい]" : "全体[ぜんたい]"),
        )
      : "") +
    (message
      ? '<div role="status" class="notice">' + jp(message) + "</div>"
      : "") +
    "</div>" +
    roomMenu(tab);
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
  layoutRoom();
  if (tab) {
    const goods = app.querySelector(".goods");
    goods.scrollTop = scroll;
    if (!sameList) {
      const selected = goods.querySelector('[aria-pressed="true"], .chosen');
      if (selected)
        goods.scrollTop = Math.max(
          0,
          selected.getBoundingClientRect().bottom -
            goods.getBoundingClientRect().bottom +
            5,
        );
    }
  }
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
  order = { item, id: uid(), jewel: null };
  const choices = jewelTypes
    .map(({ name }, i) => {
      const cost = jewelPrice(item, i);
      const short = p.coins[i] < cost;
      return `<button class="series${i}" data-act="payWith:${i}" aria-pressed="false" ${short ? "disabled" : ""}>
      <span>${jewel(i)}<span aria-hidden="true">${name}</span></span>
      <span class="cost">${number(cost)}${jp("個[こ]")}</span>
      <small>${jp("手持[ても]ち")} ${p.coins[i]} ${jp("個[こ]")}</small>
      ${sym("check")}</button>`;
    })
    .join("");
  const possible = p.coins.some((n, i) => n >= jewelPrice(item, i));
  pop(`<h2><span class="tile">${itemArt(item, true)}</span>${itemTitle(item)}</h2>
    <p>${jp(possible ? "使[つか]う ジュエルを 選[えら]ぼう" : "ジュエルが 足[た]りません。")}</p>
    <div class="pay">${choices}</div>
    <div class="pay-actions">${closeBtn()}${btn("buy", jp("購入[こうにゅう]を 確定[かくてい]"), "primary", true)}</div>`);
}
function chooseJewel(i) {
  if (!order || !jewelTypes[i] || p.coins[i] < jewelPrice(order.item, i))
    return;
  order.jewel = i;
  modal
    .querySelectorAll(".pay button")
    .forEach((b, j) => b.setAttribute("aria-pressed", i === j));
  modal.querySelector('[data-act="buy"]').disabled = false;
}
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
  const replaced = Object.hasOwn(roomPatches, slot);
  const notice =
    action === "mount"
      ? replaced
        ? "交換[こうかん]したよ！"
        : "飾[かざ]ったよ！"
      : replaced
        ? "元[もと]に 戻[もど]したよ。"
        : "収納[しゅうのう]したよ。";
  roomView(notice);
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
function openItemShop(category) {
  switchTab("shop", "items");
  if (category !== "items")
    studio.chosen = cardsFor("shop", "items").find(
      (it) => itemCategory(it) === category,
    )?.id;
}
function switchTab(
  tab,
  kind = tab === "dress" || tab === "shop" ? wardrobeOrder[0] : "all",
) {
  Object.assign(studio, {
    tab,
    kind,
    chosen: null,
    selected: null,
    focus: null,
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
      if (k === studio.tab) return;
      switchTab(k === "close" ? null : k);
      break;
    case "quickShop":
      openItemShop(k);
      break;
    case "part":
      if (!categories(studio.tab).includes(k) || k === kind) return;
      studio.kind = k;
      studio.chosen = studio.tab === "dress" ? draft[k] : null;
      studio.selected = studio.focus = null;
      studio.zoom = false;
      break;
    case "useItem": {
      const it = all.get(studio.chosen);
      if (!owns(p, it)) return;
      if (!it.width) {
        switchTab("dress", it.kind);
        studio.draft[it.kind] = studio.chosen = it.id;
        break;
      }
      switchTab("furnish", itemCategory(it));
      studio.chosen = it.id;
      if (placedCount(p, it.id)) break;
      const slot = previewSlot(it);
      return slot ? changeDisplay("mount", slot) : changeFurniture("put");
    }
    case "selectItem": {
      studio.zoom = false;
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
    case "removePart":
      if (studio.tab === "dress" && kind !== "outfit") {
        draft[kind] = null;
        studio.chosen = null;
      }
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
    case "payWith":
      return chooseJewel(+k);
    case "buy": {
      if (!modal.open || !order) return;
      const next = {
        ...p,
        owned: p.owned.slice(),
        receipts: [...(p.receipts || [])],
        roomVersion: 2,
      };
      if (!buy(next, order.item, order.jewel, order.id)) return;
      order = null;
      await commitPlayer(next);
      modal.close();
      return roomView("購入[こうにゅう]したよ！");
    }
    case "focusSlot": {
      studio.zoom = false;
      const id = p.display?.[k];
      if (id) {
        studio.chosen = id;
        studio.focus = k;
        studio.kind = itemCategory(all.get(id));
        studio.selected = null;
      } else openItemShop(k);
      break;
    }
    case "mount":
    case "unmount":
      return changeDisplay(a, k);
    case "object":
      studio.focus = null;
      studio.selected = k;
      studio.chosen = selectedFurniture()?.item;
      studio.kind = "free";
      break;
    default:
      return changeFurniture(a, k);
  }
  roomView();
}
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
  studio.kind = "free";
  studio.focus = null;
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
    e.target.matches('.part-tabs [role="tab"]')
  ) {
    const tabs = [...app.querySelectorAll('.part-tabs [role="tab"]')];
    const i = tabs.indexOf(e.target);
    const next = {
      ArrowLeft: (i + tabs.length - 1) % tabs.length,
      ArrowRight: (i + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key];
    if (next !== undefined) {
      e.preventDefault();
      tabs[next].focus();
      tabs[next].click();
      return;
    }
  }
  if (view === "room" && !modal.open && e.key === "Escape" && studio.tab) {
    app.querySelector('[data-act="rt:close"]').click();
    return;
  }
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
  return (
    '<span class="prize-art">' +
    prize(axis, mark)
      .ids.map((id) => tile(prizeCatalog.get(id)))
      .join("") +
    "</span>"
  );
}
