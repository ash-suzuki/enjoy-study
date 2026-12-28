"""Build the two directions of the kanji exercises and the geography links."""

import csv
import math
import random
import re
from collections import defaultdict
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
RUBY = re.compile(r"([一-龥々]+)\[([ぁ-ん]+)\]")
KANJI = re.compile("[一-龥々]")


def rows(name):
    with (DATA / name).open(encoding="utf-8") as f:
        reader = csv.reader(f)
        next(reader)
        yield from reader


def kana(text):
    return "".join(chr(ord(c) - 96) if "ァ" <= c <= "ン" else c for c in text)


def sample(key, candidates):
    # Fixed distractors make history/backup comparisons reproducible.
    return random.Random(key).sample(sorted(set(candidates)), 3)


def question(key, grade, title, prompt, options, why, subject=0, fig=None, answer=None):
    assert len(set(options)) == 4 and (answer is None or answer in options), key
    for text in [title, why]:
        assert not KANJI.search(RUBY.sub("", text)), text
    return dict(
        id=key,
        practice=key.split("-")[0],
        s=subject,
        g=0,
        grade=grade,
        title=title,
        q=prompt,
        opts=options,
        ans=[answer or options[0]],
        why=why,
        fig=fig,
    )


def kanji_questions(items, by_grade):
    grade = {c: i for i, chars in enumerate(by_grade, 1) for c in chars}
    words = {(q["q"], q["ans"][0]): q for q in items if q["title"] == "よみかたは？"}
    entries = {}
    allowed = defaultdict(set)
    for char, examples, later in rows("kanji_readings.csv"):
        assert char in grade and char not in allowed
        allowed[char].update(map(kana, later.split()))
        for example in examples.split():
            reading, context = example.split(":")
            before, target, after = context.split("|")
            assert (char, reading) not in entries
            assert re.fullmatch(char + "[ぁ-ん]*", target) and reading.endswith(target[1:])
            assert not KANJI.search(RUBY.sub("", before + after))
            entries[char, reading] = before, target, after
            allowed[char].add(kana(reading))
    assert set(allowed) == set(grade) and len(entries) == 2062
    appendix = {(w, r): int(group) for group, w, r in rows("kanji_appendix.csv")}
    assert list(appendix.values()).count(1) == 33 and list(appendix.values()).count(2) == 12
    assert set(grade) == {k for k, _ in entries} | set(KANJI.findall("".join(w for w, _ in appendix)))

    # Preserve already tested words and their saved IDs. Test each other special
    # reading as a whole word, even when it contains more than one known kanji.
    word_grades = {pair: q["grade"] for pair, q in words.items()}
    for pair, group in appendix.items():
        word_grades.setdefault(
            pair, max(4 if group == 2 else 1, *(grade[c] for c in KANJI.findall(pair[0])))
        )
    spellings = defaultdict(set)
    for word, reading in word_grades:
        spellings[word].add(reading)
    for char, readings in allowed.items():
        spellings[char].update(readings)
    for (_, r), (before, target, after) in entries.items():
        word = RUBY.sub(r"\1", before) + target + RUBY.sub(r"\1", after)
        spellings[word].add(RUBY.sub(r"\2", before) + kana(r) + RUBY.sub(r"\2", after))
    # Special readings not used as targets, but valid as answers.
    for word, other in {
        "明日": "あした みょうにち",
        "昨日": "さくじつ",
        "今日": "こんにち",
        "一日": "いちにち いちじつ",
        "大分": "だいぶ",
        "博士": "はくし",
        "上手": "かみて うわて",
        "下手": "しもて したて",
        "今年": "こんねん",
        "今朝": "こんちょう",
        "一人": "いちにん",
        "二人": "ににん",
        "十回": "じゅっかい",
    }.items():
        spellings[word].update(other.split())
    special = {
        "母さん": ["とうさん", "にいさん", "ねえさん"],
        "父さん": ["かあさん", "にいさん", "ねえさん"],
        "兄さん": ["とうさん", "かあさん", "ねえさん"],
        "姉さん": ["とうさん", "にいさん", "かあさん"],
        "手伝う": ["うたう", "ならう", "むかう"],
        "真っ赤": ["まっしろ", "まっくろ", "まっさお"],
        "真っ青": ["まっしろ", "まっくろ", "まっか"],
    }
    result = []
    for (word, reading), g in word_grades.items():
        # Annotate each contiguous run, preserving visible kana between them.
        parts = re.split("[一-龥々]+", word)
        match = re.fullmatch("([ぁ-ん]+?)".join(parts), reading)
        assert match, word
        runs = iter(match.groups())
        marked = re.sub("[一-龥々]+", lambda m: m[0] + "[" + next(runs) + "]", word)
        why = f"「{marked}」は 「{reading}」と 読[よ]むよ。"
        if (word, reading) not in words:
            key = "special-" + word
            wrong = special.get(word) or sample(
                key,
                (
                    r
                    for (w, r), level in word_grades.items()
                    if level <= g
                    and r not in spellings[word]
                    and len(w) >= 2
                    and re.fullmatch("[一-龥]+", w)
                ),
            )
            assert all(re.fullmatch("[ぁ-ん]+".join(parts), opt) for opt in wrong), word
            result.append(
                question(key, g, "特別[とくべつ]な 読[よ]み方[かた]", word, [reading, *wrong], why)
            )

        key = "write-" + word
        # Leave inflections in the prompt, so the options cannot reveal the
        # answer through different okurigana. Multi-kanji words are kept intact.
        chars = KANJI.findall(word)
        if len(chars) == 1 or re.search("[ぁ-ん]", word):
            # Use the last kanji for words like 日の出 or 手伝う.
            answer = chars[-1]
            before, suffix = word.rsplit(answer, 1)
            if len(chars) > 1:
                # Spell out the boundary explicitly for stems that cannot
                # be split by the kana in the source word.
                if word in ("手伝う", "面白い"):
                    before = {"手伝う": "手[て]", "面白い": "面[おも]"}[word]
                else:
                    before = marked.rsplit(answer, 1)[0]
            prefix = RUBY.sub(r"\2", before)
            assert reading.startswith(prefix) and reading.endswith(suffix)
            stem = reading[len(prefix) : len(reading) - len(suffix)]
            assert stem
            prompt = f"「{reading}」 {before}□{suffix}"
            title = "□に 入[はい]る 漢字[かんじ]は？"
            candidates = "父母兄姉" if word.endswith("さん") else grade
            wrong = sample(
                key,
                (
                    k
                    for k in candidates
                    if grade[k] <= g
                    and k != answer
                    and not {reading, stem} & allowed[k]
                    and reading not in spellings.get(word.replace(answer, k), ())
                ),
            )
        else:
            answer, prompt = word, f"「{reading}」"
            title = "この 読[よ]み方[かた]の 言葉[ことば]は？"
            pool = {
                w
                for (w, _), level in word_grades.items()
                if level <= g and re.fullmatch("[一-龥]{2,}", w) and reading not in spellings[w]
            }
            similar = {w for w in pool if len(w) == len(word)}
            wrong = sample(key, similar if len(similar) >= 3 else pool)
        result.append(question(key, g, title, prompt, [answer, *wrong], why))

    # For a displayed okurigana, take every alternative from attested words
    # with that ending. If too few exist, leave the suffix in the sentence
    # and ask only for the part represented by the kanji.
    sounds = {kana(r) for _, r in entries if r != kana(r)}
    kun = {r for _, r in entries if r == kana(r)}
    inflected = {r for (_, r), (_, t, _) in entries.items() if len(t) > 1}
    vocabulary = inflected | {
        v for (w, _), q in words.items() if re.fullmatch("[一-龥][ぁ-ん]+", w) for v in q["opts"]
    }
    stems = {sound[:1-len(t)] for (_, sound), (_, t, _) in entries.items() if len(t) > 1}
    reused = 0
    for (char, reading), (before, target, after) in entries.items():
        if not before and not after and (target, reading) in words:
            reused += 1
            continue
        g = grade[char]
        # In 鉄板 the dictionary reading ハン changes to ぱん.
        value = "ぱん" if (char, reading) == ("板", "ハン") else kana(reading)
        suffix = target[1:]
        stem = value[: len(value) - len(suffix)]
        assert stem
        example = before + char + "[" + stem + "]" + suffix + after
        whole = RUBY.sub(r"\2", example)
        why = f"「{example}」は 「{whole}」と 読[よ]むよ。"
        if (char, reading) == ("板", "ハン"):
            why += "「板[いた]」の 音読[おんよ]み「はん」が 「ぱん」に 変[か]わるよ。"
        if (char, reading) == ("后", "コウ"):
            why += "「皇后[こうごう]」では 「ごう」に 変[か]わるよ。"
        key = char + "-" + reading
        title = "音[おん]読[よ]み" if value != reading else "訓[くん]読[よ]み"
        prompt = before + "「" + target + "」" + after
        pool = sounds if value != reading else kun - inflected
        if suffix:
            matches = {v for v in vocabulary if v.endswith(suffix) and len(v) > len(suffix)}
            if len(matches - allowed[char] - spellings[target]) >= 3:
                pool = matches
            else:
                prompt = before + "「" + char + "」" + suffix + after
                value = stem
                pool = {s for s in stems if len(s) == len(stem) and s + suffix not in allowed[char]}
        # Exclude other accepted readings, including the common じゅっかい.
        blocked = allowed[char] | spellings[target] | {value}
        if char == "十":
            blocked = blocked | {"じゅっ"}
        wrong = sample(key, pool - blocked)
        if not after and any(opt.endswith("っ") for opt in wrong):
            wrong = sample(key, {v for v in pool - blocked if not v.endswith("っ")})
        if before or after:
            title = "赤[あか]い 部分[ぶぶん]の " + title
        result.append(
            question("sound-" + key, g, title + "を 選[えら]ぼう", prompt, [value, *wrong], why)
        )

        prompt = f"「{whole}」 {before}□{suffix}{after}"
        assert char not in RUBY.sub(r"\1", prompt), prompt
        wrong = sample(
            "pick-" + key,
            (
                k
                for k in grade
                if grade[k] <= g
                and k != char
                and not {stem, value} & allowed[k]
                and whole not in spellings.get(RUBY.sub(r"\1", before + k + suffix + after), ())
            ),
        )
        result.append(
            question("pick-" + key, g, "□に 入[はい]る 漢字[かんじ]は？", prompt, [char, *wrong], why)
        )
    assert len(result) == 2 * (len(entries) - reused + len(word_grades)) - len(words)
    print(
        f"Kanji: {len(entries)} readings ({reused} already tested), {len(appendix)} appendix words, "
        f"{len(word_grades)} whole words including appendix, {len(result)} added questions"
    )
    return result


def map_targets(key, target, japan):
    # Choose well separated locations at phone scale. Shuffle the markers too,
    # so neither the order in the data nor the answer buttons give away the key.
    rng = random.Random(key)
    places = list(range(1, 48))
    for _ in range(100):
        rng.shuffle(places)
        selected = [target]
        for n in places:
            if all(math.dist(japan[n - 1][1:3], japan[i - 1][1:3]) >= 430 for i in selected):
                selected.append(n)
                if len(selected) == 4:
                    rng.shuffle(selected)
                    return ["locate", *selected], "ABCD"[selected.index(target)]
    raise ValueError(key)


def geography_questions(items, lessons, locations, japan):
    places = {}
    for q in items:
        if q["s"] != 3 or q["title"] != "とどうふけんと けんちょうしょざいち":
            continue
        text = lessons[q["id"]]
        name = text["q"].split("の ")[0]
        places[name] = text["opts"][0]
    assert len(places) == len(set(places.values())) == 47
    for q in locations:
        n = int(q["fig"][1])
        name, *nearby = lessons[q["id"]]["opts"]
        city = places[name]
        office = {
            1: "道庁[どうちょう]",
            13: "都庁[とちょう]",
            26: "府庁[ふちょう]",
            27: "府庁[ふちょう]",
        }.get(n, "県庁[けんちょう]")
        why = f"{name}の {office}は {city}に あるよ。"
        assert RUBY.sub(r"\1", name) == japan[n - 1][0]
        assert city in lessons[q["id"]]["why"], name
        yield question(
            f"city-pref-{n}",
            4,
            "都道府県[とどうふけん]を 選[えら]ぼう",
            f"{city}に 本庁舎[ほんちょうしゃ]が ある 都道府県[とどうふけん]は？",
            [name, *nearby],
            why,
            3,
        )
        yield question(
            f"map-city-{n}",
            4,
            "地図[ちず]と 庁舎[ちょうしゃ]の 所在地[しょざいち]",
            "赤[あか]い 都道府県[とどうふけん]の 本庁舎[ほんちょうしゃ]が あるのは？",
            [city, *(places[p] for p in nearby)],
            why,
            3,
            ["pref", str(n)],
        )
        for source, prompt in [
            ("pref", f"{name}は どこ？"),
            ("city", f"{city}に 本庁舎[ほんちょうしゃ]が ある 都道府県[とどうふけん]は どこ？"),
        ]:
            key = f"{source}-map-{n}"
            fig, answer = map_targets(key, n, japan)
            yield question(
                key,
                4,
                "地図[ちず]から 選[えら]ぼう",
                prompt,
                list("ABCD"),
                f"{answer}は {name}だよ。" + why,
                3,
                fig,
                answer,
            )
