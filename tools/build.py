import csv, json, hashlib, re
from pathlib import Path
root = Path(__file__).resolve().parents[1]
items = []
lessons = {}
annotation = re.compile(r'([一-龥]+)\[(=?)([ぁ-ん]+)\]')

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
        q,a,b,c,why = map(original, row)
        title = original(heading)
        assert all(row) and len({a,b,c}) == 3 and ('□' not in q or q.count('□')==1), row
        key = hashlib.sha256(q.encode()).hexdigest()[:14]
        prompt, *options, explanation = map(display, row)
        lessons[key] = dict(title=display(heading), q=prompt, opts=options, why=explanation)
        items.append(dict(id=key,s=s,g=int(g[1:]),grade=int(grade),title=title,q=q,opts=[a,b,c],ans=[a],why=why,fig=fig or None))
# KANJI
# 「学年別漢字配当表」順。複数の文字が同じ熟語にある場合はまとめる。
lines=(root/'data/kanji.txt').read_text().splitlines()
by_grade = ['', '', '']
known=set()
readings={}
for i in range(0,len(lines),2):
    grade=1 if i<8 else 2 if i<24 else 3
    by_grade[grade-1] += lines[i]
    assert len(lines[i])==20
    for char, pair in zip(lines[i], lines[i+1].split(), strict=True):
        word,reading=pair.split(':')
        assert char in word and char not in known
        known.add(char)
        readings[word]=(grade,reading)
assert len(known)==440
for lesson in lessons.values():
    for value in (lesson['title'], lesson['q'], *lesson['opts'], lesson['why']):
        for word, _, reading in annotation.findall(value):
            assert set(word) <= known, word
        rest = annotation.sub('', value)
        assert not re.search(r'[\[\]{}]', rest), rest
        if value == lesson['q']:
            # Only the tested characters may be printed without a reading.
            if lesson['title'] == '読[よ]み方[かた]は？':
                continue
            rest = re.sub('「(海|林|走る|文)」', '', rest)
        assert not re.search('[一-龥]', rest), rest
for word,(grade,reading) in readings.items():
    if any(q['q']==word and q['ans']==[reading] for q in items):
        continue
    # Prefer familiar readings with the same number of kana.
    wrong=['あじさい','なないろ','はるかぜ'] if len(reading)<=2 else ['そら','ゆめ','にじ']
    import random
    choices=list(dict.fromkeys(r for w,(g,r) in readings.items() if g<=grade and len(r)==len(reading) and r!=reading and r[-1]!=reading[-1]))
    distractors=random.Random(word).sample(choices,2) if len(choices)>2 else wrong[:2]
    items.append(dict(id='read-'+word,s=0,g=0,grade=grade,title='よみかたは？',q=word,opts=[reading,*distractors],ans=[reading],why=f'「{reading}」と よむよ。こえに だして よんでみよう。'))
assert len(set(i['id'] for i in items)) == len(items)
for item in items:
    allowed = set(''.join(by_grade[:item['grade']]))
    assert set(re.findall('[一-龥]', item['q'])) <= allowed, item['q']
for grade in range(1,4):
    for s in [0,2,3]:
        counts = [sum(i['grade']<=grade and i['s']==s and i['g']==g for i in items) for g in range(4)]
        print(grade,s,counts)
        assert min(counts)>=20
with (root/'questions.js').open('w') as out:
    for name, data, indent in [('bank', items, 1), ('schoolKanji', by_grade, None), ('lessonText', lessons, 1)]:
        print('const '+name+'='+json.dumps(data,ensure_ascii=False,indent=indent)+';', file=out)
print(len(items))
