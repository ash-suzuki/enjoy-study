import csv, json, hashlib
from pathlib import Path
root = Path(__file__).resolve().parents[1]
items = []
for s, name in [(0,'ja'),(2,'science'),(3,'social')]:
    for row in csv.reader((root/'data'/f'{name}.csv').read_text().splitlines()):
        if row[0].startswith('#'):
            g, grade, title, *fig = row
            continue
        q,a,b,c,why = row
        assert all(row) and len({a,b,c}) == 3 and ('□' not in q or q.count('□')==1), row
        key = hashlib.sha256(q.encode()).hexdigest()[:14]
        items.append(dict(id=key,s=s,g=int(g[1:]),grade=int(grade),title=title,q=q,opts=[a,b,c],ans=[a],why=why,fig=fig or None))
# KANJI
# 「学年別漢字配当表」順。複数の文字が同じ熟語にある場合はまとめる。
lines=(root/'data/kanji.txt').read_text().splitlines()
known=set()
readings={}
for i in range(0,len(lines),2):
    grade=1 if i<8 else 2 if i<24 else 3
    assert len(lines[i])==20
    for char, pair in zip(lines[i], lines[i+1].split(), strict=True):
        word,reading=pair.split(':')
        assert char in word and char not in known
        known.add(char)
        readings[word]=(grade,reading)
assert len(known)==440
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
for grade in range(1,4):
    for s in [0,2,3]:
        counts = [sum(i['grade']<=grade and i['s']==s and i['g']==g for i in items) for g in range(4)]
        print(grade,s,counts)
        assert min(counts)>=20
(root/'questions.js').write_text('const bank='+json.dumps(items,ensure_ascii=False,indent=1)+';\n')
print(len(items))
