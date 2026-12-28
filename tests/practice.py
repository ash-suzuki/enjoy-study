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
        assert grades[k] <= forward["grade"] == reverse["grade"], key
        assert reverse["ans"] == [k], key
        if key == "板-ハン":
            assert forward["ans"] == ["ぱん"] and "てっぱん" in reverse["q"]
            assert "はん" in forward["why"]
        elif forward["ans"] != [kana(reading)]:
            assert len(target) > 1 and "〔" + k + "〕" + target[1:] in lessons[forward["id"]]["q"], key
            assert forward["ans"][0] + target[1:] == reading, key
            assert known[k].intersection(v + target[1:] for v in forward["opts"]) == {reading}, key
        else:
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

# Each authored context must actually be used, in both directions. Check
# grade limits and the word in the rendered sentence, independent of saved IDs.
corpus = {(word, reading): (int(level), sentence) for word, reading, level, sentence in data("reading_sentences.csv")}
used = set()
first = {}
for q in bank:
    if q["title"] != "よみかたは？" and q.get("practice") not in ("special", "sound"):
        continue
    prompt = lessons[q["id"]]["q"]
    assert prompt.count("〔") == prompt.count("〕") == 1
    for char in re.findall("[一-龥]", prompt.split("〔")[1].split("〕")[0]):
        first[char] = min(first.get(char, 7), q["grade"])
    if q.get("practice") == "sound":
        key = q["id"].replace("sound-", "pick-")
        r = by_id[key]
        word = plain(r["q"].split(" ")[1]).replace("□", r["ans"][0])
        sound = r["q"].split("」")[0][1:]
    else:
        word, sound = q["q"], q["ans"][0]
        key = "write-" + word
    level, sentence = corpus[word, sound]
    assert q["grade"] >= level and sentence.endswith(("。", "？"))
    assert plain(prompt).replace("〔", "").replace("〕", "") == plain(sentence.replace("@", word))
    spelling = lessons[key]["q"]
    assert spelling.endswith(("。", "？"))
    assert "□" in spelling or "〔" + sound + "〕" in spelling
    used.add((word, sound))
assert first == grades
assert corpus.keys() == used
print(len(used), "contextual words OK")

required = {
    "tree": "春 夏 秋 冬", "weather": "春 夏 秋 冬",
    "sunyear": "春分 夏至 秋分 冬至", "pillowtime": "あけぼの 夜 夕暮れ つとめて",
    "season": "春 夏 秋 冬", "kigo": "春 夏 秋 冬", "pillow": "春 夏 秋 冬",
    "branches": "国会 内閣 裁判所", "roles": "国会 内閣 裁判所",
    "gov": "国会 内閣 裁判所", "checks": "国会 内閣 裁判所",
    "duties": "納税の義務 勤労の義務 教育を受けさせる義務",
    "constitution": "国民主権 基本的人権の尊重 平和主義",
    "river": "侵食 運搬 堆積", "phase": "固体 液体 気体",
    "lever": "支点 力点 作用点", "seed": "水 空気 適した温度",
    "organs": "頭 胸 腹", "butterfly": "卵 幼虫 さなぎ 成虫",
    "direction": "北 北東 東 南東 南 南西 西 北西",
    "case": "から まで で と", "caserole": "が で と を",
}
grouped = [q for q in bank if q.get("group")]
total = 0
for topic, s, g, grade, title, forward, reverse, why, *members in data("sets.csv"):
    entities = [pair.split(":") for pair in members if not pair.startswith("!")]
    total += 2 * len(entities)
    if topic in required:
        assert {plain(a).replace(" ", "") for a, _ in entities} == set(required.pop(topic).split()), topic
    for term, clue in entities:
        for answer, template in [(term, forward), (clue, reverse)]:
            prompt = template.replace("%", term).replace("#", clue)
            matches = [q for q in grouped if q["group"] == topic and q["q"] == prompt]
            assert len(matches) == 1 and matches[0]["ans"] == [answer], (topic, prompt)
            q = matches[0]
            assert (q["s"], q["g"], q["grade"]) == (int(s), int(g), int(grade))
            assert len({plain(v).replace(" ", "") for v in q["opts"]}) == 4
assert not required and total == len(grouped)
print(len(data("sets.csv")), "sets,", total, "questions in both directions OK")
