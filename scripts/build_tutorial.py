# -*- coding: utf-8 -*-
"""把 docs/tutorial/ 下的章节 Markdown 编译成 data/tutorial.js（教程式学习系统）。

用法：
  python scripts/build_tutorial.py            # 校验并编译
  python scripts/build_tutorial.py --check    # 只校验不写文件
  python scripts/build_tutorial.py --run      # 校验 + 编译 + 实跑「完整代码示例」里的 python 示例并比对预期输出

源文件： docs/tutorial/<mod>/<任意名>.md
每章必须带 front matter（--- 包围）与 7 个二级标题（顺序固定）：
  ## 一、知识点讲解   ## 二、必背知识   ## 三、完整代码示例   ## 四、本章练习
  ## 五、本章面试题   ## 六、面试追问   ## 七、闭卷默写
交互小节约定：
  · 四/五/六/七 用 ### 分题，用单独一行的 **标签** 分段：
      练习：题目 / 标准答案 / 详细解析 / 考察知识点 / 常见错误
      面试：题目(可省) / 标准答案 / 回答关键词 / 考察目的 / 常见错误 / 进一步追问
      追问：标准答案（可加 考察点）
      默写：题目 / 参考答案 / 验收标准 / 常见遗漏
  · 面试的「进一步追问」写 - 问题；第六部分每题必须能与之按问题文字对应。

产物： data/tutorial.js -> window.TUTORIAL = { version, modules, chapters, order }
"""
import glob
import html
import json
import os
import re
import subprocess
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TUT_DIR = os.path.join(BASE, "docs", "tutorial")
OUT_FILE = os.path.join(BASE, "data", "tutorial.js")

SECTIONS = ["知识点讲解", "必背知识", "完整代码示例", "本章练习", "本章面试题", "面试追问", "闭卷默写"]
SECTION_NO = "一二三四五六七"

MODULES = [
    ("Python", "Python 后端开发", {
        1: "第一阶段：Python 基础",
        2: "第二阶段：Python 核心",
        3: "第三阶段：Python 进阶",
        4: "第四阶段：Python 工程化",
        5: "第五阶段：Python 后端（FastAPI）",
        6: "第六阶段：AI Agent 开发基础",
    }),
    ("Git", "Git 版本控制", {1: "Git 核心操作"}),
    ("HTTP", "HTTP 与 RESTful API", {1: "HTTP 基础"}),
]
MOD_LABEL = {m[0]: m[1] for m in MODULES}
STAGE_TITLE = {m[0]: m[2] for m in MODULES}

MARKS = {"必背": "rec", "必写": "write", "理解": "understand", "面试": "interview", "刷题": "practice"}

REQUIRED_LABELS = {
    "exercises": ["标准答案", "详细解析", "考察知识点", "常见错误"],
    "interviews": ["标准答案", "回答关键词", "考察目的", "常见错误", "进一步追问"],
    "followups": ["标准答案"],
    "dictations": ["题目", "参考答案", "验收标准", "常见遗漏"],
}
ALL_LABELS = set(sum(REQUIRED_LABELS.values(), [])) | {"题目", "考察点", "要点"}


# ----------------------------------------------------------------------------
# Markdown 子集渲染
# ----------------------------------------------------------------------------
def inline(text):
    codes = []

    def keep(m):
        codes.append(m.group(1))
        return "\x00%d\x00" % (len(codes) - 1)

    s = re.sub(r"`([^`]+)`", keep, text)
    s = html.escape(s, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(
        r"<strong>【(必背|必写|理解|面试|刷题)】</strong>",
        lambda m: '<span class="mark mark-%s">%s</span>' % (MARKS[m.group(1)], m.group(1)),
        s,
    )
    s = re.sub(r"\x00(\d+)\x00", lambda m: "<code>%s</code>" % html.escape(codes[int(m.group(1))], quote=False), s)
    return s


def split_row(line):
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|"):
        s = s[:-1]
    cells, buf, in_code = [], [], False
    for ch in s:
        if ch == "`":
            in_code = not in_code
            buf.append(ch)
        elif ch == "|" and not in_code:
            cells.append("".join(buf).strip())
            buf = []
        else:
            buf.append(ch)
    cells.append("".join(buf).strip())
    return cells


def is_table_sep(line):
    s = line.strip()
    return bool(s) and "-" in s and re.fullmatch(r"\|?[\s:\-|]+\|?", s) is not None


class Ctx(object):
    def __init__(self, prefix):
        self.prefix = prefix
        self.n = 0

    def next_id(self):
        self.n += 1
        return "%s-%d" % (self.prefix, self.n)


def render_blocks(lines, ctx):
    out = []
    i, n = 0, len(lines)
    while i < n:
        raw = lines[i]
        s = raw.strip()
        if not s:
            i += 1
            continue

        # 围栏代码块
        m = re.match(r"^```([\w+-]*)\s*$", s)
        if m:
            lang = m.group(1) or "text"
            code = []
            i += 1
            while i < n and not lines[i].strip().startswith("```"):
                code.append(lines[i])
                i += 1
            i += 1
            out.append(
                '<div class="doc-code"><div class="doc-code-bar"><span>%s</span>'
                '<button type="button" class="code-copy" data-act="copy-code">复制</button></div>'
                '<pre class="pre"><code>%s</code></pre></div>'
                % (html.escape(lang), html.escape("\n".join(code), quote=False))
            )
            continue

        # 表格
        if s.startswith("|") and i + 1 < n and is_table_sep(lines[i + 1]):
            header = split_row(s)
            aligns = []
            for c in split_row(lines[i + 1]):
                c = c.strip()
                if c.startswith(":") and c.endswith(":"):
                    aligns.append("ta-c")
                elif c.endswith(":"):
                    aligns.append("ta-r")
                else:
                    aligns.append("")
            i += 2
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            th = "".join(
                '<th class="%s">%s</th>' % (aligns[k] if k < len(aligns) else "", inline(c))
                for k, c in enumerate(header)
            )
            trs = []
            for r in rows:
                tds = "".join(
                    '<td class="%s">%s</td>' % (aligns[k] if k < len(aligns) else "", inline(c))
                    for k, c in enumerate(r)
                )
                trs.append("<tr>%s</tr>" % tds)
            out.append(
                '<div class="doc-table-wrap"><table class="doc-table"><thead><tr>%s</tr></thead>'
                "<tbody>%s</tbody></table></div>" % (th, "".join(trs))
            )
            continue

        # 引用块
        if s.startswith(">"):
            bq = []
            while i < n and lines[i].strip().startswith(">"):
                bq.append(re.sub(r"^>\s?", "", lines[i].strip()))
                i += 1
            out.append('<blockquote class="doc-quote">%s</blockquote>' % render_blocks(bq, ctx))
            continue

        # 列表
        lm = re.match(r"^([-*+]|\d+\.)\s+(.*)$", s)
        if lm:
            ordered = lm.group(1)[0].isdigit()
            items = []
            while i < n:
                mm = re.match(r"^([-*+]|\d+\.)\s+(.*)$", lines[i].strip())
                if not mm:
                    break
                if mm.group(1)[0].isdigit() != ordered:
                    break
                items.append(mm.group(2))
                i += 1
            tag = "ol" if ordered else "ul"
            lis = []
            for it in items:
                tm = re.match(r"^\[([ xX])\]\s+(.*)$", it)
                if tm:
                    done = tm.group(1).lower() == "x"
                    lis.append(
                        '<li class="task%s"><span class="task-box" aria-hidden="true">%s</span>%s</li>'
                        % (" done" if done else "", "✓" if done else "", inline(tm.group(2)))
                    )
                else:
                    lis.append("<li>%s</li>" % inline(it))
            out.append("<%s>%s</%s>" % (tag, "".join(lis), tag))
            continue

        # 标题
        hm = re.match(r"^(#{1,4})\s+(.+)$", s)
        if hm:
            lv = len(hm.group(1))
            txt = hm.group(2).strip()
            hid = ctx.next_id()
            out.append(
                '<h%d id="%s"><span class="doc-h-mark">%s</span>%s</h%d>'
                % (lv, hid, {1: "§", 2: "▸", 3: "·", 4: "·"}[lv], inline(txt), lv)
            )
            i += 1
            continue

        # 分隔线
        if re.fullmatch(r"(-{3,}|\*{3,})", s):
            out.append("<hr>")
            i += 1
            continue

        # 段落
        para = []
        while i < n:
            t = lines[i].strip()
            if not t:
                break
            if re.match(r"^(#{1,4}\s|```|>|\||[-*+]\s|\d+\.\s)", t) or re.fullmatch(r"(-{3,}|\*{3,})", t):
                break
            para.append(t)
            i += 1
        if not para:
            para.append(lines[i].strip())
            i += 1
        out.append("<p>%s</p>" % inline("\n".join(para)))
    return "".join(out)


def md(text_lines, prefix):
    return render_blocks(text_lines, Ctx(prefix)).strip()


# ----------------------------------------------------------------------------
# 结构拆分
# ----------------------------------------------------------------------------
def split_h3(lines):
    """按 ### 拆题；返回 (preamble_lines, [{title, lines}])。忽略代码块内的 ###。"""
    pre, items, cur, in_code = [], [], None, False
    for line in lines:
        st = line.strip()
        if st.startswith("```"):
            in_code = not in_code
        if not in_code and re.match(r"^###\s+", line):
            cur = {"title": re.sub(r"^###\s+", "", line).strip(), "lines": []}
            items.append(cur)
        elif cur is None:
            pre.append(line)
        else:
            cur["lines"].append(line)
    return pre, items


LABEL_RE = re.compile(r"^\*\*(.+?)\*\*\s*$")


def split_labels(lines, allowed):
    """按独立一行的 **标签** 分段；返回 (dict label->lines, labels order, unknown lines)。"""
    parts = {"": []}
    order = []
    in_code = False
    for line in lines:
        st = line.strip()
        if st.startswith("```"):
            in_code = not in_code
        m = None if in_code else LABEL_RE.match(st)
        if m and m.group(1) in allowed:
            key = m.group(1)
            parts[key] = []
            order.append(key)
        else:
            if not in_code and m and m.group(1) not in ALL_LABELS and len(parts) > 0:
                # 形如 **粗体** 单独成行但非标签：当普通内容
                parts[order[-1]].append(line) if order else parts[""].append(line)
            elif order:
                parts[order[-1]].append(line)
            else:
                parts[""].append(line)
    return parts, order


def lines_text(lines):
    return "\n".join(lines).strip()


def cn_to_key(title):
    t = title.strip()
    return re.sub(r"^[一二三四五六七]\s*[、.．]\s*", "", t).strip()


# ----------------------------------------------------------------------------
# 单章解析
# ----------------------------------------------------------------------------
def parse_front(text):
    lines = text.replace("\r\n", "\n").split("\n")
    meta = {}
    if lines and lines[0].strip() == "---":
        end = None
        for i in range(1, len(lines)):
            if lines[i].strip() == "---":
                end = i
                break
        if end is None:
            raise ValueError("front matter 缺少结束的 ---")
        for l in lines[1:end]:
            if not l.strip():
                continue
            if ":" not in l:
                raise ValueError("front matter 行格式错误：%r" % l)
            k, v = l.split(":", 1)
            meta[k.strip()] = v.strip()
        lines = lines[end + 1:]
    return meta, lines


def parse_chapter(path):
    fname = os.path.basename(path)
    rel = os.path.relpath(path, BASE).replace("\\", "/")
    text = open(path, encoding="utf-8").read()
    errors = []
    try:
        meta, lines = parse_front(text)
    except ValueError as e:
        return None, ["%s: %s" % (fname, e)]

    chid = meta.get("id", "")
    mod = meta.get("mod", "")
    for key in ("id", "mod", "stage", "order", "minutes", "summary", "keywords"):
        if not meta.get(key):
            errors.append("%s: front matter 缺少 %s" % (fname, key))
    if mod and mod not in MOD_LABEL:
        errors.append("%s: mod 必须是 %s，实际 %r" % (fname, "/".join(MOD_LABEL), mod))
    try:
        stage = int(meta.get("stage", "0"))
        ord_no = int(meta.get("order", "0"))
        minutes = int(meta.get("minutes", "0"))
    except ValueError:
        errors.append("%s: stage / order / minutes 必须是整数" % fname)
        stage = ord_no = minutes = 0
    if mod and stage and stage not in STAGE_TITLE.get(mod, {}):
        errors.append("%s: stage=%s 在 %s 模块中没有定义标题" % (fname, stage, mod))

    # 标题
    title = ""
    for idx, l in enumerate(lines):
        if l.startswith("# "):
            title = l[2:].strip()
            del lines[idx]
            break
    if not title:
        errors.append("%s: 缺少 # 章节标题" % fname)

    # 按 ## 切分七部分（忽略代码块）
    secs = []
    cur_title, cur_lines, in_code = None, [], False
    first_h1_done = False
    for line in lines:
        st = line.strip()
        if st.startswith("```"):
            in_code = not in_code
        if not in_code and re.match(r"^##\s+", line):
            if cur_title is not None:
                secs.append((cur_title, cur_lines))
            cur_title, cur_lines = re.sub(r"^##\s+", "", line).strip(), []
        else:
            if cur_title is not None:
                cur_lines.append(line)
            # 顶层（第一个 ## 之前）只允许空行
            elif st:
                errors.append("%s: 在第一个 ## 之前出现多余内容：%r" % (fname, st[:40]))
    if cur_title is not None:
        secs.append((cur_title, cur_lines))

    keys = [cn_to_key(t) for t, _ in secs]
    if keys != SECTIONS:
        errors.append("%s: 二级标题必须依次为 %s，实际为 %s" % (fname, " / ".join(SECTIONS), " / ".join(keys) or "空"))
        return None, errors
    raw = {keys[i]: secs[i][1] for i in range(min(len(keys), len(SECTIONS)))}

    # 一、知识点讲解 & 二、必背知识 & 三、完整代码示例
    knowledge_html = md(raw["知识点讲解"], chid + "-s1")
    must_html = md(raw["必背知识"], chid + "-s2")
    code_html = md(raw["完整代码示例"], chid + "-s3")

    plain = lambda s: re.sub(r"\s+", "", re.sub(r"<[^>]+>", "", s))
    if len(plain(knowledge_html)) < 300:
        errors.append("%s: 知识点讲解过短（至少 300 字实质内容）" % fname)
    if len(plain(must_html)) < 100:
        errors.append("%s: 必背知识过短（至少 100 字）" % fname)
    code_lines = raw["完整代码示例"]
    if "```python" not in lines_text(code_lines):
        errors.append("%s: 完整代码示例缺少 ```python 代码块" % fname)
    for need in ("**预期输出**", "**执行流程**", "**常见错误**"):
        if need not in lines_text(code_lines):
            errors.append("%s: 完整代码示例缺少 %s 小节" % (fname, need))
    if len(plain(code_html)) < 200:
        errors.append("%s: 完整代码示例过短" % fname)

    # 四、本章练习
    exercises = []
    pre, items = split_h3(raw["本章练习"])
    if lines_text(pre):
        errors.append("%s: 本章练习 在第一个 ### 之前有多余内容" % fname)
    if len(items) < 2:
        errors.append("%s: 本章练习至少需要 2 道练习" % fname)
    for idx, it in enumerate(items, 1):
        parts, _labels = split_labels(it["lines"], ALL_LABELS)
        for lb in REQUIRED_LABELS["exercises"]:
            if lb not in parts or not lines_text(parts[lb]):
                errors.append("%s: 练习 %d「%s」缺少标准答案类标签 **%s**" % (fname, idx, it["title"], lb))
        if not lines_text(parts.get("题目", [])) and lines_text(parts.get("", [])):
            qlines = parts.get("", [])
        else:
            qlines = parts.get("题目", [])
        if not lines_text(qlines):
            errors.append("%s: 练习 %d「%s」缺少题目" % (fname, idx, it["title"]))
        exercises.append({
            "no": idx,
            "title": it["title"],
            "questionHtml": md(qlines, "%s-ex%d-q" % (chid, idx)),
            "answerHtml": md(parts.get("标准答案", []), "%s-ex%d-a" % (chid, idx)),
            "analysisHtml": md(parts.get("详细解析", []), "%s-ex%d-an" % (chid, idx)),
            "pointHtml": md(parts.get("考察知识点", []), "%s-ex%d-p" % (chid, idx)),
            "mistakeHtml": md(parts.get("常见错误", []), "%s-ex%d-m" % (chid, idx)),
        })

    # 五、本章面试题
    interviews = []
    pre, items = split_h3(raw["本章面试题"])
    if lines_text(pre):
        errors.append("%s: 本章面试题 在第一个 ### 之前有多余内容" % fname)
    if len(items) < 2:
        errors.append("%s: 本章面试题至少需要 2 道" % fname)
    listed_followups = []
    for idx, it in enumerate(items, 1):
        parts, _labels = split_labels(it["lines"], ALL_LABELS)
        for lb in REQUIRED_LABELS["interviews"]:
            if lb not in parts or not lines_text(parts[lb]):
                errors.append("%s: 面试题 %d「%s」缺少 **%s**" % (fname, idx, it["title"], lb))
        follow_lines = parts.get("进一步追问", [])
        qs = []
        for fl in follow_lines:
            m = re.match(r"^\s*[-*+]\s+(.+?)\s*$", fl) or re.match(r"^\s*\d+[.、]\s*(.+?)\s*$", fl)
            if m:
                qs.append(re.sub(r"\*\*", "", m.group(1)).strip())
        if not qs:
            errors.append("%s: 面试题 %d「%s」的 进一步追问 需要写成 - 问题 列表" % (fname, idx, it["title"]))
        listed_followups.extend(qs)
        extra_q = ""
        if lines_text(parts.get("题目", [])):
            extra_q = " " + lines_text(parts.get("题目", []))
        interviews.append({
            "no": idx,
            "title": it["title"] + extra_q,
            "answerHtml": md(parts.get("标准答案", []), "%s-iv%d-a" % (chid, idx)),
            "keywordsHtml": md(parts.get("回答关键词", []), "%s-iv%d-k" % (chid, idx)),
            "intentHtml": md(parts.get("考察目的", []), "%s-iv%d-i" % (chid, idx)),
            "mistakeHtml": md(parts.get("常见错误", []), "%s-iv%d-m" % (chid, idx)),
            "followups": qs,
        })

    # 六、面试追问
    followups = []
    pre, items = split_h3(raw["面试追问"])
    if lines_text(pre):
        errors.append("%s: 面试追问 在第一个 ### 之前有多余内容" % fname)
    if len(items) < 2:
        errors.append("%s: 面试追问至少需要 2 条" % fname)
    for idx, it in enumerate(items, 1):
        parts, _labels = split_labels(it["lines"], ALL_LABELS)
        ans = parts.get("标准答案", [])
        if not lines_text(ans):
            errors.append("%s: 追问 %d「%s」缺少 **标准答案**" % (fname, idx, it["title"]))
        qtext = re.sub(r"^\s*追问\s*\d*\s*[：:]\s*", "", it["title"]).strip()
        followups.append({
            "no": idx,
            "title": it["title"],
            "question": qtext,
            "answerHtml": md(ans, "%s-fu%d" % (chid, idx)),
            "pointHtml": md(parts.get("考察点", []), "%s-fu%d-p" % (chid, idx)),
        })

    # 追问问题与答案一一对应
    def norm_q(s):
        s = re.sub(r"\*\*|`", "", s)
        s = re.sub(r"[\s？?。\.，,：:、；;！!“”\"'‘’]", "", s)
        return s
    ans_keys = set(norm_q(f["question"]) for f in followups)
    for q in listed_followups:
        if norm_q(q) not in ans_keys:
            errors.append("%s: 面试追问「%s」在第六部分找不到对应的 **追问** 答案" % (fname, q))
    if len(followups) != len(listed_followups):
        errors.append("%s: 第六部分追问数(%d)与第五部分列出的追问数(%d)不一致" % (fname, len(followups), len(listed_followups)))

    # 七、闭卷默写
    dictations = []
    pre, items = split_h3(raw["闭卷默写"])
    if lines_text(pre):
        errors.append("%s: 闭卷默写 在第一个 ### 之前有多余内容" % fname)
    if len(items) < 2:
        errors.append("%s: 闭卷默写至少需要 2 题" % fname)
    for idx, it in enumerate(items, 1):
        parts, _labels = split_labels(it["lines"], ALL_LABELS)
        for lb in REQUIRED_LABELS["dictations"]:
            if lb not in parts or not lines_text(parts[lb]):
                errors.append("%s: 默写 %d「%s」缺少 **%s**" % (fname, idx, it["title"], lb))
        qlines = parts.get("题目", [])
        dictations.append({
            "no": idx,
            "title": it["title"],
            "promptHtml": md(qlines, "%s-dc%d-q" % (chid, idx)),
            "answerHtml": md(parts.get("参考答案", []), "%s-dc%d-a" % (chid, idx)),
            "criteriaHtml": md(parts.get("验收标准", []), "%s-dc%d-c" % (chid, idx)),
            "omissionsHtml": md(parts.get("常见遗漏", []), "%s-dc%d-o" % (chid, idx)),
        })

    # 代码块语法检查（所有 python 围栏）
    code_all = "\n".join("\n".join(v) for v in raw.values())
    for m in re.finditer(r"```python\s*\n(.*?)```", code_all, re.S):
        src = m.group(1)
        try:
            compile(src, "%s:<code>" % fname, "exec")
        except SyntaxError as e:
            errors.append("%s: python 代码块语法错误：%s" % (fname, e))

    # 搜索索引 & 章节元信息
    heading_text = " ".join(re.findall(r"^#{2,4}\s+(.+)$", text, re.M))
    search = " ".join([title, meta.get("summary", ""), meta.get("keywords", ""), heading_text, chid]).lower()
    words = len(re.sub(r"\s+", "", text))
    toc = []
    for i, (t, _) in enumerate(secs, 1):
        toc.append({"id": "%s-s%d" % (chid, i), "text": "%s、%s" % (SECTION_NO[i - 1], SECTIONS[i - 1])})

    chapter = {
        "id": chid,
        "mod": mod,
        "modLabel": MOD_LABEL.get(mod, mod),
        "stage": stage,
        "stageTitle": STAGE_TITLE.get(mod, {}).get(stage, "未分组"),
        "order": ord_no,
        "title": title,
        "minutes": minutes,
        "summary": meta.get("summary", ""),
        "keywords": [k.strip() for k in re.split(r"[,，、]", meta.get("keywords", "")) if k.strip()],
        "words": words,
        "src": rel,
        "search": search,
        "toc": toc,
        "knowledgeHtml": knowledge_html,
        "mustHtml": must_html,
        "codeHtml": code_html,
        "exercises": exercises,
        "interviews": interviews,
        "followups": followups,
        "dictations": dictations,
    }
    return chapter, errors


# ----------------------------------------------------------------------------
# 校验 python 示例并实跑（--run）
# ----------------------------------------------------------------------------
def run_examples(chapter):
    """执行「完整代码示例」里每个 python 代码块，并比对紧随的「预期输出」代码块文本。"""
    src = open(os.path.join(BASE, chapter["src"]), encoding="utf-8").read().replace("\r\n", "\n")
    lines = src.split("\n")
    problems = []
    i, n = 0, len(lines)
    # 定位完整代码示例段
    start = next((k for k, l in enumerate(lines) if re.match(r"^##\s+", l) and "完整代码示例" in l), None)
    if start is None:
        return ["%s: 未找到完整代码示例段" % chapter["id"]]
    end = next((k for k in range(start + 1, n) if re.match(r"^##\s+", lines[k])), n)
    seg = lines[start + 1:end]
    while i < len(seg):
        m = re.match(r"^```python\s*$", seg[i].strip())
        if not m:
            i += 1
            continue
        code = []
        i += 1
        while i < len(seg) and not seg[i].strip().startswith("```"):
            code.append(seg[i])
            i += 1
        i += 1
        # 找该代码块后、下一个 ```python 之前的 **预期输出** 代码块
        expected = None
        j = i
        while j < len(seg):
            if re.match(r"^```python\s*$", seg[j].strip()):
                break
            if seg[j].strip() == "**预期输出**":
                k = j + 1
                while k < len(seg) and not seg[k].strip().startswith("```"):
                    k += 1
                if k < len(seg):
                    lang = seg[k].strip()[3:].strip()
                    k += 1
                    exp = []
                    while k < len(seg) and not seg[k].strip().startswith("```"):
                        exp.append(seg[k])
                        k += 1
                    if lang in ("text", ""):
                        expected = "\n".join(exp)
                break
            j += 1
        if expected is None:
            continue
        try:
            r = subprocess.run([sys.executable, "-c", "\n".join(code)], capture_output=True, text=True, timeout=10, cwd=BASE)
        except subprocess.TimeoutExpired:
            problems.append("%s: 示例执行超时：%s" % (chapter["id"], code[0][:40] if code else ""))
            continue
        if r.returncode != 0:
            problems.append("%s: 示例退出码 %d：%s" % (chapter["id"], r.returncode, (r.stderr or "").strip().splitlines()[-1:] or ["?"]))
            continue
        got = r.stdout.replace("\r\n", "\n").strip()
        exp = expected.replace("\r\n", "\n").strip()
        if got != exp:
            problems.append("%s: 预期输出不一致\n  --- 实际 ---\n%s\n  --- 预期 ---\n%s" % (chapter["id"], got, exp))
        else:
            print("  [run ok] %s  example %d chars output" % (chapter["id"], len(got)))
    return problems


def main():
    args = sys.argv[1:]
    do_write = "--check" not in args
    do_run = "--run" in args
    files = sorted(glob.glob(os.path.join(TUT_DIR, "*", "*.md")))
    if not files:
        print("找不到章节源文件：%s/*/*.md" % TUT_DIR)
        sys.exit(1)

    chapters, all_errors, ids, titles = [], [], {}, {}
    for f in files:
        ch, errs = parse_chapter(f)
        all_errors.extend(errs)
        if not ch:
            continue
        if ch["id"] in ids:
            all_errors.append("%s: 章节 id 重复：%s（与 %s 冲突）" % (os.path.basename(f), ch["id"], ids[ch["id"]]))
        ids[ch["id"]] = os.path.basename(f)
        if ch["title"] in titles:
            all_errors.append("%s: 章节标题重复：%s" % (os.path.basename(f), ch["title"]))
        titles[ch["title"]] = os.path.basename(f)
        chapters.append(ch)

    # 排序：模块顺序 -> 阶段 -> order
    mod_idx = {m[0]: i for i, m in enumerate(MODULES)}
    chapters.sort(key=lambda c: (mod_idx.get(c["mod"], 99), c["stage"], c["order"], c["id"]))
    # 同阶段内 order 唯一
    seen_ord = {}
    for c in chapters:
        k = (c["mod"], c["stage"], c["order"])
        if k in seen_ord:
            all_errors.append("%s: 同一模块同一阶段的 order=%s 与 %s 重复" % (c["id"], c["order"], seen_ord[k]))
        seen_ord[k] = c["id"]

    # 组装模块 → 阶段 → 章节
    modules = []
    order = [c["id"] for c in chapters]
    for mid, mlabel, stages in MODULES:
        chs = [c for c in chapters if c["mod"] == mid]
        if not chs:
            continue
        st_list = []
        for st in sorted(set(c["stage"] for c in chs)):
            st_list.append({
                "id": "%s-s%d" % (mid.lower(), st),
                "stage": st,
                "title": stages.get(st, "第 %d 阶段" % st),
                "chapterIds": [c["id"] for c in chs if c["stage"] == st],
            })
        modules.append({"id": mid, "label": mlabel, "stages": st_list})

    if all_errors:
        print("校验失败，共 %d 处问题：" % len(all_errors))
        for e in all_errors:
            print("  ✗ " + e)
        sys.exit(2)

    if do_run:
        run_errs = []
        for c in chapters:
            run_errs.extend(run_examples(c))
        if run_errs:
            print("示例运行校验失败，共 %d 处问题：" % len(run_errs))
            for e in run_errs:
                print("  ✗ " + e)
            sys.exit(3)

    chapters_map = {}
    for c in chapters:
        chapters_map[c["id"]] = {k: v for k, v in c.items() if k != "src"}
    payload = {"version": 1, "modules": modules, "order": order, "chapters": chapters_map}
    payload_json = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    js = (
        "/* 由 scripts/build_tutorial.py 根据 docs/tutorial 下的章节 md 自动生成，请勿手改；修改章节请改源 md 后重新运行脚本 */\n"
        "window.TUTORIAL = " + payload_json + ";\n"
    )
    if do_write:
        with open(OUT_FILE, "w", encoding="utf-8") as f:
            f.write(js)
    print("OK: %d 章 / %d 阶段 / %d 模块%s -> %s (%.1f KB)" % (
        len(chapters), sum(len(m["stages"]) for m in modules), len(modules),
        "" if do_write else "（--check 未写文件）",
        os.path.relpath(OUT_FILE, BASE), len(js.encode("utf-8")) / 1024.0,
    ))
    for c in chapters:
        print("  %-10s %-10s s%d.%d  %-6s字 %4d分  ex=%d iv=%d fu=%d dc=%d  %s" % (
            c["id"], c["mod"], c["stage"], c["order"], c["words"], c["minutes"],
            len(c["exercises"]), len(c["interviews"]), len(c["followups"]), len(c["dictations"]), c["title"]))


if __name__ == "__main__":
    main()
