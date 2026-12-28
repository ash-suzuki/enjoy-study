"""Build both directions of a set from a single list of facts."""

import re

from practice import RUBY, rows, sample


def set_questions():
    seen = set()
    for topic, subject, genre, level, title, forward, reverse, why, *facts in rows("sets.csv"):
        assert topic not in seen and re.fullmatch("[a-z]+", topic), topic
        seen.add(topic)
        assert subject in ("0", "2", "3") and 0 <= int(genre) <= 3 and 1 <= int(level) <= 6
        assert forward.count("#") == reverse.count("%") == 1 and "%" not in forward and "#" not in reverse
        assert "#" in why and "%" in why
        for text in (title, forward, reverse, why, *facts):
            assert not re.search(r"[一-龥々\[\]{}]", RUBY.sub("", text)), text

        # Only three-member sets need an extra, deliberately incorrect option.
        pairs = [fact.removeprefix("!").split(":") for fact in facts]
        distractors = sum(f.startswith("!") for f in facts)
        assert len(facts) >= 4 and (not distractors or (len(facts), distractors) == (4, 1)), topic
        columns = list(zip(*pairs, strict=True))
        for column in columns:
            assert all(column)
            assert len({RUBY.sub(r"\1", v).replace(" ", "") for v in column}) == len(facts), topic

        for fact, (term, clue) in zip(facts, pairs):
            if fact.startswith("!"):
                continue
            label = RUBY.sub(r"\1", term).replace(" ", "")
            for direction, template in enumerate((forward, reverse)):
                key = f"set-{topic}-{label}-{direction}"
                answer = (term, clue)[direction]
                wrong = sample(key, set(columns[direction]) - {answer})
                yield dict(
                    id=key, group=topic, s=int(subject), g=int(genre), grade=int(level),
                    title=title, q=template.replace("%", term).replace("#", clue),
                    opts=[answer, *wrong], ans=[answer],
                    why=why.replace("%", term).replace("#", clue), fig=None,
                )
