# 诗词语料（净库）

- 来源：[chinese-poetry/chinese-poetry](https://github.com/chinese-poetry/chinese-poetry)，MIT License，Copyright (c) 2016 JackeyGao
- 清洗口径（scripts/tools/import_corpus.py 可复跑）：剔残句短条（<6 字）、(篇目+作者+全文) 去重、御定全唐詩与全唐诗同键合并
- 体例：poems.jsonl.gz 每行 {id,title,author,dynasty,form,rhythmic,text}；report.txt 为对账报告
- 已知待办：全唐诗集内含大量残句条目（净库中仍偏多），二期按标题模式再收一遍
