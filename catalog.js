// Save IDs are stable. Neutral is a wardrobe choice, never a fifth currency.
const series = ["cute", "cool", "natural", "pop"],
  themes = ["キュート", "クール", "ナチュラル", "ポップ"],
  slots = ["head", "outfit", "wrist", "shoes"],
  layers = ["shoes", "outfit", "wrist", "head"],
  wardrobeOrder = ["wrist", "head", "shoes", "outfit"],
  legacyPrices = {
    head: 128,
    outfit: 256,
    wrist: 128,
    shoes: 192,
    wand: 512,
    small: 128,
    medium: 384,
    large: 768,
  },
  // Base price counts other jewels at 1 and a matching jewel at 2.
  prices = {
    ...legacyPrices,
    wrist: 128,
    head: 256,
    shoes: 512,
    outfit: 1024,
    wand: 768,
  },
  itemPrices = { plant: 64, lamp: 192, grimoire: 320, desk: 1536, sofa: 2560 },
  priceOf = (item) => itemPrices[item.shape] ?? prices[item.kind],
  limits = { small: 3, medium: 2, large: 1 },
  kinds = Object.keys(prices),
  partLabels = [
    "髪飾[かみかざ]り",
    "ドレス",
    "腕飾[うでかざ]り",
    "靴[くつ]",
    "杖[つえ]",
    "小型[こがた]",
    "中型[ちゅうがた]",
    "大型[おおがた]",
  ],
  themeName = (i) => (i < 0 ? "無属性[むぞくせい]" : themes[i]),
  starterId = (slot, i = -1) =>
    i < 0
      ? "core/starter-" + slot + "/neutral"
      : "core/shop-" + slot + "-0/" + series[i],
  artFile = (stem) => "assets/room/" + stem + ".webp",
  starterFile = (slot, i) => artFile(slot + "-" + (series[i] ?? "neutral")),
  initialDress = (i = -1) =>
    Object.fromEntries(slots.map((s) => [s, starterId(s, i)])),
  oldSlots = ["head", "top", "bottom", "shoes", "weapon"],
  oldKinds = { top: "outfit", bottom: "outfit", weapon: "wand" },
  oldStageFiles = [
    "hero",
    "room",
    ...oldSlots.flatMap((s) => series.map((t) => s + "-" + t)),
  ].map(artFile);
const designNames = {
  head: [
    "薔薇[ばら]の リボン",
    "月[つき]の 帽子[ぼうし]",
    "森[もり]の 髪飾[かみかざ]り",
    "太陽[たいよう]の 帽子[ぼうし]",
  ],
  outfit: [
    "薔薇[ばら]の ドレス",
    "星図[せいず]の 礼服[れいふく]",
    "鈴蘭[すずらん]の ドレス",
    "鼓笛隊[こてきたい]の 制服[せいふく]",
  ],
  wrist: [
    "ハートの 腕飾[うでかざ]り",
    "流星[りゅうせい]の 腕飾[うでかざ]り",
    "蝶[ちょう]の 腕飾[うでかざ]り",
    "太陽[たいよう]の 腕飾[うでかざ]り",
  ],
  shoes: [
    "薔薇[ばら]の 靴[くつ]",
    "星[ほし]の ブーツ",
    "若葉[わかば]の 靴[くつ]",
    "太陽[たいよう]の 靴[くつ]",
  ],
  wand: [
    "薔薇[ばら]の 杖[つえ]",
    "三日月[みかづき]の 杖[つえ]",
    "蝶[ちょう]の 杖[つえ]",
    "太陽[たいよう]の 杖[つえ]",
  ],
};
// Keep retired shapes for old receipts only. Free placement is for add-ons.
const furniture = {
  grimoire: ["魔導書[まどうしょ]", "small", 464, 371, "table"],
  lamp: ["ランプ", "small", 332, 455, "table"],
  plant: ["花[はな]の 鉢[はち]", "small", 359, 376, "table"],
  desk: ["テーブル", "large", 500, 380, "desk"],
  chair: ["椅子[いす]", "medium", 225, 340, "floor"],
  book: ["本棚[ほんだな]", "medium", 345, 510, "book"],
  bed: ["ベッド", "large", 610, 442, "bed"],
  clock: ["時計[とけい]", "small", 138, 244, "wall"],
  picture: ["額縁[がくぶち]", "medium", 300, 241, "wall"],
  sofa: ["ソファ", "large", 588, 356, "sofa"],
};
const tableSlots = ["left", "center", "right"],
  fixedSlots = ["desk", "sofa", "wand"],
  onTable = (it) => it?.surface === "table",
  allowedAt = (it, key) =>
    tableSlots.includes(key)
      ? onTable(it)
      : fixedSlots.includes(key) && it?.surface === key,
  movable = (it) => ["wall", "floor"].includes(it?.surface),
  capacity = (it) => (fixedSlots.includes(it.surface) ? 1 : limits[it.kind]),
  placedCount = (u, id) =>
    (u.decor || []).filter((f) => !f.stored && f.item === id).length +
    Object.values(u.display || {}).filter((x) => x === id).length;
function coreCatalog() {
  const items = new Map();
  function add(id, i, kind, name, source, variant = 0, shape = null) {
    const it = { id, i, kind, name, source, variant, shape };
    if (
      source === "shop" &&
      (variant || (shape && !Object.hasOwn(itemPrices, shape)))
    )
      it.disabled = true;
    if (shape) {
      const [, size, width, height, surface] = furniture[shape];
      Object.assign(it, {
        kind: size,
        width,
        height,
        surface,
        src: artFile(
          ["desk", "sofa", "book", "bed"].includes(surface)
            ? "replace-" + shape + (i ? "-" + i : "")
            : shape,
        ),
      });
    } else {
      it.src = starterFile(kind, i);
      if (kind === "wand")
        Object.assign(it, { width: 204, height: 600, surface: "wand" });
    }
    items.set(id, it);
    return it;
  }
  slots.forEach((s, j) =>
    add(
      starterId(s),
      -1,
      s,
      [
        "星[ほし]の リボン",
        "学園[がくえん]の 制服[せいふく]",
        "星[ほし]の 腕飾[うでかざ]り",
        "ローファー",
      ][j],
      "starter",
    ),
  );
  for (let i = 0; i < 4; i++) {
    for (const kind of [...slots, "wand"]) {
      const label = partLabels[kinds.indexOf(kind)];
      add(starterId(kind, i), i, kind, designNames[kind][i], "shop");
      for (const v of [1, 2])
        add(
          "core/shop-" + kind + "-" + v + "/" + series[i],
          i,
          kind,
          (v === 1 ? "夕焼[ゆうや]け" : "夜空[よぞら]") + "の " + label,
          "shop",
          v,
        );
    }
    for (const [shape, [name]] of Object.entries(furniture)) {
      add(
        "core/shop-" + shape + "/" + series[i],
        i,
        null,
        name,
        "shop",
        0,
        shape,
      );
    }
    // Keep receipts under their original IDs, including separately bought halves.
    for (const [old, kind] of Object.entries(oldKinds)) {
      for (let v = 0; v < 3; v++) {
        const target = "core/shop-" + kind + "-" + v + "/" + series[i];
        const id = "core/shop-" + old + "-" + v + "/" + series[i];
        items.set(id, {
          ...items.get(target),
          id,
          alias: target,
          disabled: true,
        });
      }
    }
    axes.forEach((axis, a) =>
      marks.forEach((mark, j) => {
        if (!prize(a, j).item) return;
        const parts = awardParts(a, j);
        for (const part of parts) {
          const id = [a, j, i, part].join("-");
          if (a === 0 || a === 3) {
            const slot =
              parts.length > 1 ? part : a === 0 ? j : j === 1 ? 1 : 4;
            const title =
              a === 3
                ? "連続[れんぞく]"
                : j === 6
                  ? "千問[せんもん]"
                  : j === 5
                    ? "記念[きねん]"
                    : j === 4
                      ? "学[まな]び"
                      : "初[はじ]めて";
            add(
              id,
              i,
              kinds[slot],
              title + "の " + partLabels[slot],
              "award",
              4 + j + a,
            );
          } else {
            const shape =
              a === 2
                ? ["lamp", "grimoire", "sofa", "desk", "plant"][j - 2]
                : [
                    "grimoire",
                    "lamp",
                    "plant",
                    "desk",
                    "plant",
                    "lamp",
                    "grimoire",
                    "sofa",
                  ][a - 5];
            const title =
              a === 2
                ? "学習[がくしゅう] " + mark + "日[にち]"
                : [
                    "国語[こくご]",
                    "算数[さんすう]",
                    "理科[りか]",
                    "社会[しゃかい]",
                  ][Math.floor((a - 5) / 2)] + (a % 2 ? " 記念[きねん]" : "");
            add(
              id,
              i,
              null,
              title + "の " + furniture[shape][0],
              "award",
              a + j,
              shape,
            );
          }
        }
      }),
    );
  }
  return items;
}
function catalog(player, all = coreCatalog()) {
  for (const pack of player.addons || []) {
    const assets = new Map(pack.assets.map((x) => [x.asset_id, x]));
    for (const item of pack.items)
      series.forEach((t, i) => {
        const v = item.variants[t],
          id = pack.addon_id + "/" + item.id + "/" + t,
          asset = assets.get(v.asset_id);
        const src =
          asset && asset.sha256 === v.digest
            ? "data:" + asset.mime + ";base64," + asset.data
            : null;
        const kind = oldKinds[item.price_class] || item.price_class;
        all.set(id, {
          id,
          i,
          src,
          name: v.name_html,
          kind,
          source: "addon",
          original: item.slot,
          width: kind === "wand" ? 204 : item.display_width,
          height:
            kind === "wand"
              ? 600
              : item.display_width &&
                Math.round((item.display_width * v.height) / v.width),
          surface: kind === "wand" ? "wand" : item.surface,
          disabled: pack.disabled || item.retired || !src,
        });
      });
  }
  for (const id of player.owned || []) {
    const alias = all.get(id)?.alias;
    if (alias) all.get(alias).legacy = true;
  }
  for (const id of player.classic || []) {
    if (all.has(id)) all.get(id).legacy = true;
  }
  return all;
}
const owns = (u, it) =>
  !!it &&
  (it.source === "starter" || it.legacy === true || u.owned.includes(it.id));
function autoPay(item, balances) {
  const payment = zeros(),
    order = [
      item.i,
      ...range(4)
        .filter((i) => i !== item.i)
        .sort((a, b) => balances[b] - balances[a] || a - b),
    ];
  let left = priceOf(item);
  for (const i of order) {
    const weight = i === item.i ? 2 : 1;
    payment[i] = Math.min(balances[i], left / weight);
    left -= payment[i] * weight;
  }
  return payment;
}
const due = (item, values, price = priceOf(item)) =>
  price - values.reduce((s, n, i) => s + n * (i === item.i ? 2 : 1), 0);
function canPay(item, values, balances, price) {
  return (
    Array.isArray(values) &&
    values.length === 4 &&
    values.every(
      (v, i) => Number.isSafeInteger(v) && v >= 0 && v <= balances[i],
    ) &&
    due(item, values, price) === 0
  );
}
function buy(u, item, pay, ticket) {
  if (
    !item ||
    item.disabled ||
    !["shop", "addon"].includes(item.source) ||
    owns(u, item) ||
    !canPay(item, pay, u.coins)
  )
    return false;
  const receipts = (u.receipts ??= []);
  if (receipts.some((t) => t.id === ticket)) return false;
  u.coins = u.coins.map((n, i) => n - pay[i]);
  u.owned.push(item.id);
  receipts.push({
    version: 2,
    id: ticket,
    when: Date.now(),
    item: item.id,
    pay: [...pay],
  });
  return true;
}
function constrain(item, x, y) {
  const h = item.height,
    wall = item.surface === "wall",
    clamp = (n, min, max) => Math.min(Math.max(Math.round(n), min), max);
  return {
    x: clamp(x, 0, 1600 - item.width),
    y: clamp(
      y,
      wall ? 0 : Math.max(0, 720 - h),
      Math.min(1200 - h, wall ? 720 - Math.ceil(h / 2) : 1200),
    ),
  };
}
// Check placements against the dimensions in the save's own format before
// grouping furniture into fixed locations or scaling movable items.
function checkDecor(user, all, old = false) {
  const ids = new Set(),
    counts = new Map();
  const previousWidths = {
    lamp: 210,
    plant: 180,
    clock: 180,
    book: 345,
    chair: 275,
    picture: 300,
    sofa: 550,
    bed: 610,
    desk: 500,
  };
  for (const f of user.decor || []) {
    const item = all.get(f.item);
    requireValid(
      item?.width &&
        owns(user, item) &&
        typeof f.id === "string" &&
        /^[0-9-]{1,60}$/.test(f.id) &&
        !ids.has(f.id) &&
        typeof f.front === "boolean" &&
        typeof f.stored === "boolean",
    );
    ids.add(f.id);
    let bounds = item;
    if (old && item.shape) {
      const width = previousWidths[item.shape];
      requireValid(!!width);
      const ratio =
        item.shape === "book" ? 1.25 : item.kind === "large" ? 0.62 : 1;
      bounds = {
        width,
        height: Math.round(width * ratio),
        surface: ["picture", "clock"].includes(item.shape) ? "wall" : "floor",
      };
    }
    const pos = constrain(bounds, f.x, f.y);
    requireValid(movable(bounds) && pos.x === f.x && pos.y === f.y);
    const n = (counts.get(item.id) || 0) + 1;
    requireValid(n <= limits[item.kind]);
    counts.set(item.id, n);
  }
}
// Lift v1 outfits on local load and on import. Do not change balances or receipts.
function upgradeRoom(u) {
  const old = u.dress;
  const classic = old && Object.hasOwn(old, "top");
  const oldItems = !u.roomVersion && (u.decor || []).length;
  if (!classic && !oldItems) return retirePlacements(u);
  requireValid(
    u.roomVersion === undefined &&
      u.classic === undefined &&
      u.display === undefined,
  );
  const all = catalog(u);
  if (oldItems) checkDecor(u, all, true);
  if (classic) {
    requireValid(Object.keys(old).length === 5);
    const gifts = new Set();
    const translate = (slot) => {
      const id = old[slot];
      if (id === null && !["top", "bottom"].includes(slot)) return null;
      const i = series.findIndex(
        (t) => id === "core/starter-" + slot + "/" + t,
      );
      if (i !== -1) {
        const target = starterId(oldKinds[slot] || slot, i);
        gifts.add(target);
        return target;
      }
      const it = all.get(id);
      requireValid(owns(u, it) && u.owned.includes(id));
      if (it.source === "award") {
        const previous =
          it.kind === "wrist"
            ? "bottom"
            : it.kind === "outfit"
              ? "top"
              : it.kind === "wand"
                ? "weapon"
                : it.kind;
        requireValid(slot === previous);
      } else if (it.source === "addon") requireValid(it.original === slot);
      else requireValid(id.startsWith("core/shop-" + slot + "-"));
      return it.alias || id;
    };
    const head = translate("head"),
      shoes = translate("shoes"),
      top = translate("top"),
      bottom = translate("bottom"),
      wand = translate("weapon");
    u.classic = [...gifts];
    u.dress = {
      head,
      shoes,
      outfit:
        gifts.has(top) &&
        !gifts.has(bottom) &&
        all.get(bottom).kind === "outfit"
          ? bottom
          : top,
      wrist: all.get(bottom).kind === "wrist" ? bottom : starterId("wrist"),
    };
    if (wand) u.display = { wand };
  }
  if (oldItems) {
    u.decor = u.decor.filter((f) => {
      const it = all.get(f.item);
      requireValid(!!it?.width);
      if (fixedSlots.includes(it.surface)) {
        if (!f.stored) (u.display ??= {})[it.surface] = it.id;
        return false;
      }
      if (it.shape) Object.assign(f, constrain(it, f.x, f.y));
      return true;
    });
  }
  u.roomVersion = 2;
  retirePlacements(u);
  return true;
}
// Retain ownership, payment history and learning data when retiring wall/floor
// positions or the two background-only replacements from earlier room saves.
function retirePlacements(u) {
  let changed = false;
  for (const key of ["book", "bed"]) {
    if (u.display && Object.hasOwn(u.display, key)) {
      delete u.display[key];
      changed = true;
    }
  }
  if (Array.isArray(u.decor) && u.decor.length) {
    const all = catalog(u);
    const keep = u.decor.filter((f) => !all.get(f.item)?.shape);
    if (keep.length !== u.decor.length) {
      u.decor = keep;
      changed = true;
    }
  }
  return changed;
}
function validateInventory(u) {
  const check = (ok) => {
    if (!ok) throw Error("inventory");
  };
  check(
    [u.receipts, u.decor, u.addons, u.classic].every(
      (x) => x === undefined || Array.isArray(x),
    ),
  );
  upgradeRoom(u);
  const all = catalog(u);
  check(u.roomVersion === undefined || u.roomVersion === 2);
  check(new Set(u.owned).size === u.owned.length);
  if (u.classic) {
    check(
      u.roomVersion === 2 &&
        u.classic.length <= 5 &&
        new Set(u.classic).size === u.classic.length,
    );
    const remaining = { head: 1, outfit: 2, shoes: 1, wand: 1 };
    check(
      u.classic.every((id) => {
        const it = all.get(id);
        return (
          it &&
          remaining[it.kind]-- > 0 &&
          id === starterId(it.kind, it.i) &&
          it.i >= 0
        );
      }),
    );
  }
  const purchased = new Set(),
    tickets = new Set();
  for (const t of u.receipts || []) {
    const it = all.get(t.item);
    check(
      it &&
        ["addon", "shop"].includes(it.source) &&
        u.owned.includes(t.item) &&
        !purchased.has(t.item) &&
        !tickets.has(t.id) &&
        typeof t.id === "string" &&
        Number.isSafeInteger(t.when) &&
        (t.version === undefined || t.version === 2) &&
        canPay(
          it,
          t.pay,
          u.coins.map(() => Number.MAX_SAFE_INTEGER),
          t.version === 2 ? priceOf(it) : legacyPrices[it.kind],
        ),
    );
    purchased.add(t.item);
    tickets.add(t.id);
  }
  for (const id of u.owned) {
    const it = all.get(id);
    check(
      it &&
        (purchased.has(id) ||
          (it.source === "award" &&
            u.earned.includes(id.split("-").slice(0, 2).join("-")))),
    );
  }
  if (u.dress !== undefined) {
    check(
      u.roomVersion === 2 &&
        u.dress &&
        Object.keys(u.dress).length === slots.length,
    );
    for (const slot of slots) {
      const id = u.dress[slot],
        it = all.get(id);
      check(
        (id === null && slot !== "outfit") ||
          (it?.kind === slot && owns(u, it)),
      );
    }
  }
  if (u.display !== undefined) {
    check(
      u.roomVersion === 2 &&
        u.display &&
        typeof u.display === "object" &&
        !Array.isArray(u.display),
    );
    for (const [key, id] of Object.entries(u.display)) {
      const it = all.get(id);
      check(
        it &&
          owns(u, it) &&
          allowedAt(it, key) &&
          placedCount(u, id) <= capacity(it),
      );
    }
  }
  checkDecor(u, all);
}
