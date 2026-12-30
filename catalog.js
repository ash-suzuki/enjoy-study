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
  v2Prices = { plant: 64, lamp: 192, grimoire: 320, desk: 1536, sofa: 2560 },
  // Items in the same tier share a price. Keep earlier receipts valid.
  itemTiers = [
    ["plant"],
    ["lamp"],
    ["grimoire"],
    ["wand", "wallclock"],
    ["desk"],
    ["sofa"],
    ["hourglass"],
    ["musicbox"],
    ["palace"],
  ],
  itemOrder = itemTiers.flat(),
  itemPrices = Object.fromEntries(
    itemTiers.flatMap((tier, rank) => tier.map((key) => [key, 32 * 3 ** rank])),
  ),
  priceOf = (item) =>
    item.source === "shop"
      ? (itemPrices[item.shape || item.kind] ?? prices[item.kind])
      : prices[item.kind],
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
  hourglass: ["砂時計[すなどけい]", "small", 210, 332, "table"],
  musicbox: ["小鳥[ことり]の オルゴール", "small", 272, 300, "table"],
  palace: ["小[ちい]さな 宮殿[きゅうでん]", "small", 340, 376, "table"],
  desk: ["テーブル", "large", 500, 380, "desk"],
  wallclock: ["壁時計[かべどけい]", "medium", 140, 265, "wallclock"],
  chair: ["椅子[いす]", "medium", 225, 340, "floor"],
  book: ["本棚[ほんだな]", "medium", 345, 510, "book"],
  bed: ["ベッド", "large", 610, 442, "bed"],
  clock: ["時計[とけい]", "small", 138, 244, "wall"],
  picture: ["額縁[がくぶち]", "medium", 300, 241, "wall"],
  sofa: ["ソファ", "large", 588, 356, "sofa"],
};
const tableSlots = ["left", "center", "right"],
  fixedSlots = ["desk", "sofa", "wallclock", "wand"],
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
// Reference proportions, display width at the middle seat, and vertical contact point.
const keepsakes = {
  quill: [236, 301, 80, 0.94],
  tea: [278, 235, 90, 0.9],
  stars: [242, 310, 96, 0.93],
  telescope: [260, 280, 104, 0.93],
  trophy: [273, 302, 104, 0.94],
  rabbit: [202, 301, 73, 0.94],
  swan: [248, 290, 91, 0.94],
  tree: [239, 308, 96, 0.94],
  books: [280, 269, 101, 0.94],
  fan: [319, 257, 115, 0.94],
  abacus: [296, 269, 97, 0.94],
  clock: [247, 290, 90, 0.94],
  butterfly: [250, 315, 88, 0.94],
  microscope: [211, 313, 82, 0.94],
  ship: [291, 314, 115, 0.94],
  globe: [225, 312, 89, 0.94],
};
const giftPartNames = {
  scholar: {
    head: "羽根[はね]の ベレー帽[ぼう]",
    outfit: "郵便屋[ゆうびんや]さんの 制服[せいふく]",
    wrist: "手紙[てがみ]の 腕飾[うでかざ]り",
    shoes: "編[あ]み上[あ]げ 靴[ぐつ]",
  },
  regalia: {
    head: "星空[ほしぞら]の 王冠[おうかん]",
    outfit: "女王[じょおう]の 礼服[れいふく]",
    wrist: "星[ほし]の 翼[つばさ]の 腕飾[うでかざ]り",
    shoes: "女王[じょおう]の 靴[くつ]",
  },
};
function coreCatalog(owned = []) {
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
          ["desk", "sofa", "wallclock", "book", "bed"].includes(surface)
            ? "replace-" + shape + (i ? "-" + i : "")
            : surface === "table" &&
                (i || !["plant", "lamp", "grimoire"].includes(shape))
              ? "decor-" + shape + "-" + series[i]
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
  }
  for (const [key, [stem, name, parts]] of Object.entries(clearGifts)) {
    const ids = giftIds(key);
    if (parts) {
      parts.forEach((slot, j) => {
        const it = add(ids[j], -1, slot, giftPartNames[stem][slot], "award");
        it.src = artFile("prize-" + stem + "-" + slot);
        if (slot === "head")
          it.crop = stem === "scholar" ? [485, 0, 186] : [498, 0, 216];
        if (slot === "wrist" && stem === "regalia") it.crop = [130, 585, 236];
      });
      continue;
    }
    const isWand = stem === "feather" || stem === "phoenix";
    const shape = isWand || keepsakes[stem] ? null : stem;
    const it = add(
      ids[0],
      -1,
      isWand ? "wand" : "small",
      name,
      "award",
      0,
      shape,
    );
    it.src = artFile("prize-" + stem);
    if (keepsakes[stem]) {
      const [width, height] = keepsakes[stem];
      Object.assign(it, {
        shape: stem,
        kind: "small",
        surface: "table",
        width,
        height,
      });
    }
  }
  // Reconstruct only the old colour variants actually held by this player.
  for (const id of owned) {
    if (!/^(?:[0-9]|1[012])-[0-6]-[0-3]-[0-4]$/.test(id)) continue;
    const [a, j, i, part] = id.split("-").map(Number);
    if (!clearGifts[a + "-" + j]) continue;
    let it;
    if (a === 0 || a === 3) {
      const oldParts = j === 5 ? [1, 2, 3] : j === 6 ? [0, 1, 2, 3, 4] : [0];
      if (!oldParts.includes(part)) continue;
      const k = j >= 5 ? part : a === 0 ? j : j === 1 ? 1 : 4;
      const label = a === 3 ? "連続[れんぞく]" : marks[j] + "問[もん]";
      it = add(
        id,
        i,
        kinds[k],
        label + "の " + partLabels[k],
        "award",
        4 + j + a,
      );
    } else {
      if (part) continue;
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
      const label =
        a === 2
          ? marks[j] + "日[にち]"
          : ["国語[こくご]", "算数[さんすう]", "理科[りか]", "社会[しゃかい]"][
              Math.floor((a - 5) / 2)
            ] + (a % 2 ? " 記念[きねん]" : "");
      it = add(
        id,
        i,
        null,
        label + "の " + furniture[shape][0],
        "award",
        a + j,
        shape,
      );
    }
    it.oldAward = true;
  }
  return items;
}
function catalog(player, all = coreCatalog(player.owned)) {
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
const jewelPrice = (item, i) => priceOf(item) / (i === item.i ? 2 : 1);
// Older receipts may combine several kinds of jewels.
const due = (item, values, price = priceOf(item)) =>
  price - values.reduce((s, n, i) => s + n * (i === item.i ? 2 : 1), 0);
function canPay(item, values, balances, price) {
  return (
    price !== null &&
    Array.isArray(values) &&
    values.length === 4 &&
    values.every(
      (v, i) => Number.isSafeInteger(v) && v >= 0 && v <= balances[i],
    ) &&
    due(item, values, price) === 0
  );
}
function buy(u, item, jewelIndex, ticket) {
  if (
    !item ||
    !Number.isInteger(jewelIndex) ||
    jewelIndex < 0 ||
    jewelIndex >= 4
  )
    return false;
  const pay = zeros();
  pay[jewelIndex] = jewelPrice(item, jewelIndex);
  if (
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
    version: 3,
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
  if (!classic && !oldItems) return upgradeInventory(u);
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
  upgradeInventory(u);
  return true;
}
// Retain ownership, payment history and learning data when retiring wall/floor
// positions or the two background-only replacements from earlier room saves.
function upgradeInventory(u) {
  let changed = false;
  // Existing achievements grant the new gifts once. Preserve old purchases,
  // badges and equipment, including worn colour variants.
  const held = new Set(u.owned);
  for (const key of u.earned) {
    if (!Object.hasOwn(clearGifts, key)) continue;
    for (const id of giftIds(key)) {
      if (held.has(id)) continue;
      u.owned.push(id);
      held.add(id);
      changed = true;
    }
  }
  // A player already past the new final goal will never cross it again.
  if (u.stats[0] >= firstMarks[7] && !u.earned.includes("0-7") && u.log[0]) {
    grantBadge(u, u.log[0], 0, 7);
    changed = true;
  }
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
function receiptPrice(it, version) {
  if (version === 3) return priceOf(it);
  // These items did not exist in either previous payment system.
  if (
    it.shape &&
    Object.hasOwn(itemPrices, it.shape) &&
    !Object.hasOwn(v2Prices, it.shape)
  )
    return null;
  if (version === 2) return v2Prices[it.shape] ?? prices[it.kind];
  if (version === undefined) return legacyPrices[it.kind];
  return null;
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
        canPay(
          it,
          t.pay,
          u.coins.map(() => Number.MAX_SAFE_INTEGER),
          receiptPrice(it, t.version),
        ) &&
        (t.version !== 3 || t.pay.filter(Boolean).length === 1),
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
