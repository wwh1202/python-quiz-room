# -*- coding: utf-8 -*-
"""把 docs/*.md 学习文档编译成网站可直接加载的 data/docs.js。

用法： python scripts/build_docs.py
源文件： docs/00_12月执行安排.md … docs/06_HTTP复习文档.md（来自「12月文档」修订包，原样保留）
产物：   data/docs.js  ->  window.LEARNING_DOCS = [{ id, no, title, kind, group, mod, meta, intro, toc, html }]

只实现文档实际用到的 Markdown 子集：标题(#~####)、段落、引用、有序/无序/任务列表、
表格(含列对齐)、围栏代码块、行内代码、加粗、以及【必背】等标记转为标签。
"""
import glob
import html
import json
import os
import re

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS_DIR = os.path.join(BASE, "docs")
OUT_FILE = os.path.join(BASE, "data", "docs.js")

MARKS = {"必背": "rec", "必写": "write", "理解": "understand", "面试": "interview", "刷题": "practice"}

# 文件名前缀 -> (分类, 所属模块, 分组)
DOC_META = {
    "00": ("执行安排", "", "plan"),
    "01": ("学习文档", "Python", "Python"),
    "02": ("复习文档", "Python", "Python"),
    "03": ("学习文档", "Git", "Git"),
    "04": ("复习文档", "Git", "Git"),
    "05": ("学习文档", "HTTP", "HTTP"),
    "06": ("复习文档", "HTTP", "HTTP"),
}


def inline(text, toc_seed=None):
    """行内渲染：先保护行内代码，再转义 HTML，再处理加粗与【标记】。"""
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
    """按 | 拆表格行，但忽略行内代码里的 |。"""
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
        self.sec = 0
        self.toc = []

    def next_id(self):
        self.sec += 1
        return "%s-s%d" % (self.prefix, self.sec)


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
            i += 1  # 跳过结束围栏
            out.append(
                '<div class="doc-code"><div class="doc-code-bar"><span>%s</span>'
                '<button type="button" class="code-copy" data-act="copy-code">复制</button></div>'
                '<pre class="pre"><code>%s</code></pre></div>'
                % (html.escape(lang), html.escape("\n".join(code), quote=False))
            )
            continue

        # 表格：当前行以 | 开头且下一行是分隔行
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
                '<div class="doc-table-wrap"><table class="doc-table"><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>'
                % (th, "".join(trs))
            )
            continue

        # 引用块（内部可含列表、加粗等，递归渲染）
        if s.startswith(">"):
            bq = []
            while i < n and lines[i].strip().startswith(">"):
                bq.append(re.sub(r"^>\s?", "", lines[i].strip()))
                i += 1
            out.append('<blockquote class="doc-quote">%s</blockquote>' % render_blocks(bq, ctx))
            continue

        # 列表（有序 / 无序 / 任务清单）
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
            plain = re.sub(r"[`*]", "", txt)
            if lv <= 2:
                ctx.toc.append({"id": hid, "text": plain, "level": lv})
            out.append('<h%d id="%s"><span class="doc-h-mark">%s</span>%s</h%d>' % (
                lv, hid, {1: "§", 2: "▸", 3: "·", 4: "·"}[lv], inline(txt), lv))
            i += 1
            continue

        # 分隔线
        if re.fullmatch(r"(-{3,}|\*{3,})", s):
            out.append("<hr>")
            i += 1
            continue

        # 段落：合并连续普通行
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
            # 兜底：无法归类的行（例如没有表头的孤立表格行）按普通段落消费，避免死循环
            para.append(lines[i].strip())
            i += 1
        out.append("<p>%s</p>" % inline("\n".join(para)))
    return "".join(out)


def build_doc(path):
    fname = os.path.basename(path)
    no = fname[:2]
    kind, mod, group = DOC_META.get(no, ("文档", "", "其他"))
    text = open(path, encoding="utf-8").read().replace("\r\n", "\n")
    lines = text.split("\n")

    # 首个一级标题作为文档标题，并从正文移除
    title = ""
    for idx, l in enumerate(lines):
        if l.startswith("# "):
            title = l[2:].strip()
            del lines[idx]
            break
    if not title:
        title = os.path.splitext(fname)[0]

    # 首个引用块第一行作为摘要
    intro = ""
    for l in lines:
        t = l.strip()
        if t.startswith(">"):
            cand = re.sub(r"^>\s?", "", t).replace("**", "").replace("`", "").strip()
            if cand and not cand.startswith("-"):
                intro = cand
                break
        elif t.startswith("#") or t.startswith("```"):
            break

    ctx = Ctx("d%s" % no)
    body = render_blocks(lines, ctx)
    words = len(re.sub(r"\s+", "", text))
    chapters = len([t for t in ctx.toc if t["level"] == 1]) or len([t for t in ctx.toc if t["level"] == 2])
    doc = {
        "id": "doc-%s" % no,
        "no": no,
        "title": title,
        "kind": kind,
        "mod": mod,
        "group": group,
        "meta": "%s · %d 章 · %d 字" % (kind, chapters, words),
        "intro": intro[:110] + ("…" if len(intro) > 110 else ""),
        "toc": ctx.toc,
        "html": body,
    }
    return doc


def main():
    files = sorted(glob.glob(os.path.join(DOCS_DIR, "[0-9][0-9]_*.md")))
    docs = [build_doc(f) for f in files]
    payload = json.dumps(docs, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    header = "/* 由 scripts/build_docs.py 根据 docs/*.md 自动生成，请勿手改；修改文档请改 docs/ 后重新运行脚本 */\n"
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        f.write(header + "(window.LEARNING_DOCS = window.LEARNING_DOCS || []).push.apply(window.LEARNING_DOCS, " + payload + ");\n")
    print("docs:", len(docs), "->", os.path.relpath(OUT_FILE, BASE), "%.1f KB" % (os.path.getsize(OUT_FILE) / 1024.0))
    for d in docs:
        print("  %-8s %-12s %-8s toc=%-2d %s" % (d["id"], d["kind"], d["mod"] or "-", len(d["toc"]), d["title"]))


if __name__ == "__main__":
    main()
