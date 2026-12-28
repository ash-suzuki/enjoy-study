import csv, json, hashlib, re
from pathlib import Path
from practice import kanji_questions, geography_questions
from release import build_release
from contexts import add_contexts
from sets import set_questions
root = Path(__file__).resolve().parents[1]
items = []
lessons = {}
annotation = re.compile(r'([一-龥々]+)\[(=?)([ぁ-ん]+)\]')

def original(text):
    # The stored question, answer keys and hash must also match pre-ruby backups.
    visible, sep, legacy = text.partition('{')
    if sep:
        assert legacy.endswith('}')
        return legacy[:-1]
    return annotation.sub(lambda m: m[1] if m[2] else m[3], visible)

def display(text):
    return text.partition('{')[0].replace('[=', '[')


for s, name in [(0,'ja'),(2,'science'),(3,'social')]:
    for row in csv.reader((root/'data'/f'{name}.csv').read_text().splitlines()):
        if row[0].startswith('#'):
            g, grade, heading, *fig = row
            continue
        q,a,b,c,d,why = map(original, row)
        title = original(heading)
        assert all(row) and len({a,b,c,d}) == 4 and ('□' not in q or q.count('□')==1), row
        key = hashlib.sha256(q.encode()).hexdigest()[:14]
        prompt, *options, explanation = map(display, row)
        lessons[key] = dict(title=display(heading), q=prompt, opts=options, why=explanation)
        items.append(dict(id=key,s=s,g=int(g[1:]),grade=int(grade),title=title,q=q,opts=[a,b,c,d],ans=[a],why=why,fig=fig or None))
japan = json.loads((root / "data/japan.json").read_text())
assert len(japan) == 47
locations = [q for q in items if q["fig"] and q["fig"][0] == "pref"]
assert sorted(int(q["fig"][1]) for q in locations) == list(range(1,48))
for q in locations:
    expected = japan[int(q["fig"][1])-1][0]
    assert annotation.sub(r"\1", lessons[q["id"]]["opts"][0]) == expected, q
# KANJI
# 「学年別漢字配当表」順。複数の文字が同じ熟語にある場合はまとめる。
lines=(root/'data/kanji.txt').read_text().splitlines()
counts_by_grade = [80, 160, 200, 202, 193, 191]
by_grade = [''] * len(counts_by_grade)
grade = 1
known=set()
readings={}
for i in range(0,len(lines),2):
    if len(by_grade[grade-1]) == counts_by_grade[grade-1]:
        grade += 1
    by_grade[grade-1] += lines[i]
    assert 0 < len(lines[i]) <= 20
    for char, pair in zip(lines[i], lines[i+1].split(), strict=True):
        word,reading=pair.split(':')
        assert char in word and char not in known
        known.add(char)
        readings[word]=(grade,reading)
assert list(map(len, by_grade)) == counts_by_grade
assert len(known) == 1026
for lesson in lessons.values():
    for value in (lesson['title'], lesson['q'], *lesson['opts'], lesson['why']):
        rest = annotation.sub('', value)
        assert not re.search(r'[\[\]{}]', rest), rest
        if value == lesson['q']:
            # Only the tested characters may be printed without a reading.
            if lesson['title'] == '読[よ]み方[かた]は？':
                continue
            rest = re.sub('「(海|林|走る|文)」', '', rest)
        assert not re.search('[一-龥々]', rest), rest
# Use reviewed Japanese words instead of guessing the reading from a suffix.
choices = {}
with (root/'data/reading_choices.csv').open() as file:
    for row in csv.DictReader(file):
        word = row['出題語']
        assert word not in choices, word
        choices[word] = [row['誤答1'], row['誤答2'], row['誤答3']]

for word,(grade,reading) in readings.items():
    if any(q['q']==word and q['ans']==[reading] for q in items):
        continue
    distractors = choices.pop(word)
    items.append(dict(id='read-'+word,s=0,g=0,grade=grade,title='よみかたは？',q=word,opts=[reading,*distractors],ans=[reading],why=f'「{reading}」と よむよ。こえに だして よんでみよう。'))
assert not choices, choices
items.extend(kanji_questions(items, by_grade))
items.extend(list(geography_questions(items, lessons, locations, japan)))
for item in items:
    if item['title'] != 'よみかたは？':
        continue
    kana = re.split('[一-龥々]+', item['q'])
    pattern = '[ぁ-ん]+'.join(kana)
    assert len(set(item['opts'])) == 4, item
    assert all(re.fullmatch(pattern, opt) for opt in item['opts']), item
    allowed = set(''.join(by_grade[:item['grade']]))
    assert set(re.findall('[一-龥々]', item['q'])) <= allowed, item['q']
add_contexts(items, lessons)
items.extend(set_questions())
assert len(set(i["id"] for i in items)) == len(items)
for grade in range(1,7):
    for s in [0,2,3]:
        counts = [sum(i['grade']<=grade and i['s']==s and i['g']==g for i in items) for g in range(4)]
        print(grade,s,counts)
        assert min(counts)>=20
# Previous backups include the original distractors inside each history row.
legacy = json.loads((root/'data/legacy_choices.json').read_text())
prior = json.loads((root/'data/prior_questions.json').read_text())
assert prior.keys() <= {item["id"] for item in items}
with (root/'questions.js').open('w') as out:
    for name, data, indent in [('japan', japan, 1), ('bank', items, 1), ('legacyReadings', legacy, 1), ('priorQuestions', prior, None), ('lessonText', lessons, 1)]:
        print('const '+name+'='+json.dumps(data,ensure_ascii=False,indent=indent)+';', file=out)
print(len(items))

build_release()
