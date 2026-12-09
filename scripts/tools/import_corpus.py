#!/usr/bin/env python3
# 诗词语料清洗管线：chinese-poetry 底本 → 净库 jsonl（篇目/作者/朝代/体裁/全文）＋对账报告。
# 用法：python3 -I import_corpus.py <corpus-root> <out-dir>
# 规则：残句/过短条目剔除；(篇目+作者+全文) 去重；御定全唐詩 与 全唐诗 同键自动并。
import gzip, hashlib, json, os, sys, collections

DIR_DYNASTY = {
    '全唐诗': 'tang', '御定全唐詩': 'tang', '五代诗词': 'wudai',
    '宋词': 'song', '元曲': 'yuan', '诗经': 'shijing', '楚辞': 'chuci',
    '纳兰性德': 'qing', '曹操诗集': 'han',
}
FORM = {'宋词': 'ci', '元曲': 'qu', '诗经': 'shijing', '楚辞': 'chuci'}
SKIP_DIRS = {'论语', '蒙学', '四书五经', '幽梦影', '水墨唐诗', 'images', 'loader', 'rank', 'strains'}


def norm(v):
    if isinstance(v, list):
        return ''.join(x.strip() for x in v if isinstance(x, str))
    return (v or '').strip() if isinstance(v, str) else ''


def main():
    root, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    seen, rows, stats = set(), [], collections.Counter()
    dupes = dropped = 0
    for d, dynasty in DIR_DYNASTY.items():
        base = os.path.join(root, d)
        if not os.path.isdir(base):
            continue
        for name in sorted(os.listdir(base)):
            if not name.endswith('.json'):
                continue
            try:
                data = json.load(open(os.path.join(base, name)))
            except Exception:
                stats[d + '/read-err'] += 1
                continue
            items = data if isinstance(data, list) else [data]
            for x in items:
                if not isinstance(x, dict):
                    continue
                title = norm(x.get('title'))
                author = norm(x.get('author')) or '佚名'
                text = norm(x.get('paragraphs') or x.get('content') or x.get('paragraphs'))
                if len(text) < 6:
                    dropped += 1
                    continue
                key = hashlib.md5((title + '|' + author + '|' + text).encode()).hexdigest()
                if key in seen:
                    dupes += 1
                    continue
                seen.add(key)
                rows.append({
                    'id': key[:12], 'title': title, 'author': author, 'dynasty': dynasty,
                    'form': FORM.get(d, 'shi'), 'rhythmic': norm(x.get('rhythmic')),
                    'text': text,
                })
                stats[d] += 1
    jl = os.path.join(out, 'poems.jsonl')
    with open(jl, 'w', encoding='utf-8') as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + '\n')
    with gzip.open(jl + '.gz', 'wt', encoding='utf-8') as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + '\n')
    rep = ['净篇数 %d（去重并入 %d，剔残句短条 %d）' % (len(rows), dupes, dropped)]
    rep += ['%s: %d' % kv for kv in stats.most_common()]
    rep.append('sizes: jsonl=%d gz=%d' % (os.path.getsize(jl), os.path.getsize(jl + '.gz')))
    open(os.path.join(out, 'report.txt'), 'w', encoding='utf-8').write('\n'.join(rep))
    print('\n'.join(rep))


if __name__ == '__main__':
    main()
