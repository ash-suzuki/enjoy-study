"""Audit the shipped offline bank against both directions of each source row."""

import csv
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = (root / "questions.js").read_text()
bank = json.JSONDecoder().raw_decode(source.split("const bank=")[1])[0]
lessons = json.JSONDecoder().raw_decode(source.split("const lessonText=")[1])[0]
by_id = {q["id"]: q for q in bank}
assert len(bank) == len(by_id)


def plain(value):
    return re.sub(r"\[[ぁ-ん]+\]", "", value)


def kana(value):
    return "".join(chr(ord(c) - 96) if "ァ" <= c <= "ン" else c for c in value)


def data(name):
    with (root / "data" / name).open() as f:
        reader = csv.reader(f)
        next(reader)
        return list(reader)


glyphs = "".join((root / "data/kanji.txt").read_text().splitlines()[::2])
grades = dict(
    zip(
        glyphs,
        [i for i, count in enumerate([80, 160, 200, 202, 193, 191], 1) for _ in range(count)],
        strict=True,
    )
)
readings = data("kanji_readings.csv")
known = {k: {kana(t.split(":")[0]) for t in (rs + " " + later).split()} for k, rs, later in readings}
assert set(known) == set(grades)
words = {q["q"]: q for q in bank if q["title"] == "よみかたは？" or q.get("practice") == "special"}
for word, q in words.items():
    reverse = by_id["write-" + word]
    assert reverse["grade"] == q["grade"]
    assert reverse["q"].startswith("「" + q["ans"][0] + "」")
    if "□" in reverse["q"]:
        assert plain(reverse["q"].split(" ")[1]).replace("□", reverse["ans"][0]) == word
    else:
        assert reverse["ans"] == [word]
for group, word, reading in data("kanji_appendix.csv"):
    assert words[word]["ans"] == [reading]
    if group == "2":
        assert words[word]["grade"] >= 4

for q in bank:
    if q.get("practice") in ("write", "pick"):
        assert all(grades[c] <= q["grade"] for v in q["opts"] for c in v)
        assert q["ans"][0] not in plain(q["q"])
pairs = set()
for k, examples, _ in readings:
    for item in examples.split():
        reading, example = item.split(":")
        before, target, after = example.split("|")
        key = k + "-" + reading
        if "sound-" + key in by_id:
            forward = by_id["sound-" + key]
            reverse = by_id["pick-" + key]
            assert k in plain(forward["q"]) and "□" in reverse["q"]
        else:
            assert not before and not after
            forward = words[target]
            reverse = by_id["write-" + target]
        assert forward["grade"] == grades[k] == reverse["grade"], key
        assert forward["ans"] == [kana(reading)] and reverse["ans"] == [k], key
        assert known[k].intersection(forward["opts"]) == {kana(reading)}, key
        assert [v for v in reverse["opts"] if kana(reading) in known[v]] == [k], key
        pairs.add(key)
assert len(pairs) == 2062 and len(data("kanji_appendix.csv")) == 45
print(len(pairs), "elementary readings and", len(words), "words including appendix, both ways OK")

cities = """札幌市 青森市 盛岡市 仙台市 秋田市 山形市 福島市 水戸市 宇都宮市 前橋市
さいたま市 千葉市 新宿区 横浜市 新潟市 富山市 金沢市 福井市 甲府市 長野市 岐阜市 静岡市
名古屋市 津市 大津市 京都市 大阪市 神戸市 奈良市 和歌山市 鳥取市 松江市 岡山市 広島市
山口市 徳島市 高松市 松山市 高知市 福岡市 佐賀市 長崎市 熊本市 大分市 宮崎市 鹿児島市 那覇市""".split()
japan = json.loads((root / "data/japan.json").read_text())
names = {
    plain(lessons[q["id"]]["q"]).split("の ")[0]: plain(lessons[q["id"]]["opts"][0])
    for q in bank
    if q["title"] == "とどうふけんと けんちょうしょざいち"
}
maps = {
    int(q["fig"][1]): plain(lessons[q["id"]]["opts"][0])
    for q in bank
    if q["title"] == "ちずで さがそう" and q.get("fig") and q["fig"][0] == "pref"
}
assert len(names) == len(maps) == 47
for n, (city, (pref, *_)) in enumerate(zip(cities, japan, strict=True), 1):
    assert names[pref] == city and maps[n] == pref
    reverse = by_id[f"city-pref-{n}"]
    direct = by_id[f"map-city-{n}"]
    assert direct["grade"] == reverse["grade"] == 4
    assert plain(reverse["q"]).startswith(city) and plain(reverse["ans"][0]) == pref
    assert direct["fig"] == ["pref", str(n)] and plain(direct["ans"][0]) == city
    for source, text in [("pref", pref), ("city", city)]:
        q = by_id[f"{source}-map-{n}"]
        kind, *markers = q["fig"]
        assert kind == "locate" and q["grade"] == 4 and plain(q["q"]).startswith(text)
        assert len(set(markers)) == 4 and all(1 <= v <= 47 for v in markers)
        assert markers["ABCD".index(q["ans"][0])] == n
print("47 prefectures × 6 directions OK")
