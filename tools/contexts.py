"""Pair each elementary reading and its spelling exercise with an authored sentence."""

import re
from practice import KANJI, RUBY, rows


def add_contexts(items, lessons):
    contexts = {}
    for word, reading, level, sentence in rows("reading_sentences.csv"):
        pair = word, reading
        assert pair not in contexts and sentence.count("@") == 1, pair
        assert sentence.endswith(("。", "？")) and len(sentence) > 2, sentence
        assert not set(KANJI.findall(word)).intersection(sentence), (word, sentence)
        assert not re.search(r"[一-龥々\[\]{}]", RUBY.sub("", sentence)), sentence
        assert 1 <= int(level) <= 6
        contexts[pair] = int(level), sentence

    by_id = {q["id"]: q for q in items}
    used = set()
    tested = set()
    for q in items:
        key = q["id"]
        if q.get("practice") == "sound":
            reverse = by_id[key.replace("sound-", "pick-")]
            # The full reading in the reverse exercise also covers inflected
            # endings outside the marked part and sound changes in compounds.
            before, marked = q["q"].split("「")
            target, after = marked.split("」")
            whole = reverse["q"].split("」")[0][1:]
        elif q["title"] == "よみかたは？" or q.get("practice") == "special":
            before, target, after = "", q["q"], ""
            reverse = by_id["write-" + target]
            whole = q["ans"][0]
        else:
            continue

        word = RUBY.sub(r"\1", before) + target + RUBY.sub(r"\1", after)
        assert RUBY.sub(r"\2", before) + q["ans"][0] + RUBY.sub(r"\2", after) == whole, key
        level, sentence = contexts[word, whole]
        used.add((word, whole))
        tested.update(KANJI.findall(target))
        q["grade"] = reverse["grade"] = max(q["grade"], level)
        title = "赤[あか]い 部分[ぶぶん]の 読[よ]み方[かた]は？"

        prompt = sentence.replace("@", before + "〔" + target + "〕" + after)
        text = lessons.setdefault(key, {})
        text.update(title=title, q=prompt)
        if q["title"] == "よみかたは？":
            text.setdefault("why", f"「{whole}」と 読[よ]むよ。声[こえ]に 出[だ]して 読[よ]んでみよう。")
        if "□" in reverse["q"]:
            gap = reverse["q"].split(" ", 1)[1]
            spelling = sentence.replace("@", gap)
            title = f"「{whole}」と 読[よ]むには、□に どの 漢字[かんじ]を 入[い]れる？"
        else:
            spelling = sentence.replace("@", "〔" + whole + "〕")
            title = "赤[あか]い 部分[ぶぶん]を 漢字[かんじ]で 書[か]くと？"
        lessons[reverse["id"]] = dict(q=spelling, title=title)
    assert used == contexts.keys(), contexts.keys() - used
    print(f"{len(used)} words in sentences, {len(tested)} tested characters")
