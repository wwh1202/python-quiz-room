# -*- coding: utf-8 -*-
"""题库分片校验器（Python 后端求职刷题作战室）

用法：
    python scripts/lint_part.py data/part-py-01.js     # 校验单个分片
    python scripts/lint_part.py --all                  # 校验全部分片并做全局去重
    python scripts/lint_part.py --stats                # 统计全库题型/模块分布

每个分片文件形如：
    window.BANK_PARTS = window.BANK_PARTS || [];
    window.BANK_PARTS.push([ {...}, {...} ]);
数组内部必须是严格 JSON（不能有注释、尾逗号、单引号）。
"""
import collections
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data")

TYPES = ["single", "multi", "judge", "blank", "read", "code", "scenario", "oral"]
TYPE_CN = {
    "single": "单选", "multi": "多选", "judge": "判断", "blank": "填空",
    "read": "代码阅读", "code": "编程", "scenario": "场景分析", "oral": "面试口述",
}
LEVELS = ["基础", "进阶", "挑战"]
MODS = ["Python", "Git", "HTTP"]

# 题型配额模板（每分片 50 题）
Q_PY = {"single": 14, "multi": 5, "judge": 5, "blank": 5, "read": 8, "code": 7, "scenario": 4, "oral": 2}
Q_PY_SPECIAL = {"single": 12, "multi": 5, "judge": 5, "blank": 5, "read": 9, "code": 8, "scenario": 4, "oral": 2}
Q_GIT = {"single": 13, "multi": 5, "judge": 5, "blank": 5, "read": 7, "code": 5, "scenario": 7, "oral": 3}
Q_HTTP = {"single": 10, "multi": 5, "judge": 5, "blank": 5, "read": 6, "code": 9, "scenario": 6, "oral": 4}


def build_specs():
    specs = {}
    py_special = {"py-01", "py-05", "py-09", "py-12"}
    for i in range(1, 13):
        name = "py-%02d" % i
        specs["part-%s.js" % name] = dict(
            mod="Python", prefix="PY", start=(i - 1) * 50 + 1, count=50,
            days=["D%02d" % (2 * i - 1), "D%02d" % (2 * i)],
            quota=Q_PY_SPECIAL if name in py_special else Q_PY,
        )
    for i in range(1, 4):
        name = "git-%02d" % i
        specs["part-%s.js" % name] = dict(
            mod="Git", prefix="GT", start=(i - 1) * 50 + 1, count=50,
            days=["D%02d" % (24 + 2 * i - 1), "D%02d" % (24 + 2 * i)],
            quota=Q_GIT,
        )
    for i in range(1, 6):
        name = "http-%02d" % i
        specs["part-%s.js" % name] = dict(
            mod="HTTP", prefix="HT", start=(i - 1) * 50 + 1, count=50,
            days=["D%02d" % (30 + 2 * i - 1), "D%02d" % (30 + 2 * i)],
            quota=Q_HTTP,
        )
    return specs


SPECS = build_specs()


def load_part(path):
    with open(path, encoding="utf-8") as f:
        txt = f.read()
    i = txt.rfind("push(")
    if i < 0:
        raise ValueError("找不到 window.BANK_PARTS.push( ... )")
    a = txt.find("[", i)
    b = txt.rfind("]")
    if a < 0 or b < 0:
        raise ValueError("找不到题目数组 [ ... ]")
    return json.loads(txt[a:b + 1])


def norm(s):
    return re.sub(r"[\s\u3000，。、；：？！,.;:?!\"'“”‘’（）()《》【】\[\]{}<>`~\-—_=+/\\|]", "", str(s)).lower()


def norm_opt(s):
    return re.sub(r"\s+", " ", str(s)).strip()


def qkey(q):
    """去重键：代码阅读题以 题干+代码片段 为身份，其余以题干为身份"""
    ns = norm(q.get("stem", ""))
    if q.get("type") == "read":
        return ns + "|" + norm(str(q.get("code", ""))[:120])
    return ns


def lint_items(items, spec, fname):
    errs, warns = [], []
    cnt = collections.Counter()
    if not isinstance(items, list):
        return ["题目数组不是 list"], warns, cnt
    if len(items) != spec["count"]:
        errs.append("题目数量为 %d，应为 %d" % (len(items), spec["count"]))

    seen_stem, seen_id = {}, set()
    for idx, q in enumerate(items):
        tag = "第%d题(%s)" % (idx + 1, q.get("id", "?") if isinstance(q, dict) else "?")
        if not isinstance(q, dict):
            errs.append("%s 不是对象" % tag)
            continue
        t = q.get("type")
        cnt[t] += 1

        # 必填字段
        for k in ["id", "mod", "topic", "type", "level", "stem", "answer", "explain", "goal", "scene", "interview", "day"]:
            if k not in q or q[k] in (None, "", []):
                errs.append("%s 缺少字段 %s" % (tag, k))
        if q.get("mod") != spec["mod"]:
            errs.append("%s mod 应为 %s，实际 %s" % (tag, spec["mod"], q.get("mod")))
        if t not in TYPES:
            errs.append("%s 非法题型 %s" % (tag, t))
            continue
        if q.get("level") not in LEVELS:
            errs.append("%s level 非法：%s" % (tag, q.get("level")))
        if q.get("day") not in spec["days"]:
            errs.append("%s day 应为 %s 之一，实际 %s" % (tag, spec["days"], q.get("day")))

        exp_id = "%s%04d" % (spec["prefix"], spec["start"] + idx)
        if q.get("id") != exp_id:
            errs.append("%s ID 应为 %s" % (tag, exp_id))
        if q.get("id") in seen_id:
            errs.append("%s ID 重复" % tag)
        seen_id.add(q.get("id"))

        stem = str(q.get("stem", ""))
        min_len = 8 if t == "read" else 14
        if len(stem) < min_len:
            errs.append("%s 题干过短（%d 字）" % (tag, len(stem)))
        elif len(stem) < 14:
            warns.append("%s 题干偏短，建议写清具体代码场景" % tag)
        key = qkey(q)
        if key in seen_stem:
            errs.append("%s 题干/代码与本文件 %s 重复" % (tag, seen_stem[key]))
        elif t != "read" and key[:24] in seen_stem:
            errs.append("%s 题干与本文件 %s 高度相似" % (tag, seen_stem[key[:24]]))
        seen_stem[key] = tag
        seen_stem.setdefault(key[:24], tag)

        if len(str(q.get("explain", ""))) < 18:
            errs.append("%s 解析过短（需 >=18 字）" % tag)
        if len(str(q.get("goal", ""))) < 5:
            errs.append("%s 考查目标过短" % tag)
        if len(str(q.get("scene", ""))) < 8:
            errs.append("%s 实际应用场景过短" % tag)
        iv = q.get("interview", [])
        if not isinstance(iv, list) or len(iv) < 1:
            errs.append("%s interview 至少 1 条面试追问" % tag)
        elif len(iv) < 2:
            warns.append("%s 建议 interview 给 2 条" % tag)
        if not str(q.get("topic", "")).strip():
            errs.append("%s topic 为空" % tag)

        opts = q.get("options")
        ans = q.get("answer")
        code = q.get("code", "")

        if t in ("single", "read", "scenario"):
            if not isinstance(opts, list) or len(opts) != 4:
                errs.append("%s 需要 4 个 options" % tag)
            else:
                if any(not str(o).strip() for o in opts):
                    errs.append("%s options 有空项" % tag)
                if len(set(norm_opt(o) for o in opts)) != 4:
                    errs.append("%s options 存在重复项" % tag)
            if ans not in ("A", "B", "C", "D"):
                errs.append("%s answer 应为 A/B/C/D，实际 %r" % (tag, ans))
            if t == "read" and len(str(code)) < 10:
                errs.append("%s 代码阅读题必须提供 code 代码片段" % tag)

        elif t == "multi":
            if not isinstance(opts, list) or len(opts) not in (4, 5):
                errs.append("%s 多选需要 4 或 5 个 options" % tag)
            if not isinstance(ans, list) or len(ans) < 2 or len(ans) == len(opts or []):
                errs.append("%s 多选 answer 应为至少 2 项且不能全选的字母数组" % tag)
            else:
                if len(set(ans)) != len(ans) or any(a not in "ABCDE"[:len(opts or [])] for a in ans):
                    errs.append("%s 多选 answer 含非法/重复字母：%r" % (tag, ans))
                if ans != sorted(ans):
                    errs.append("%s 多选 answer 需按字母升序：%r" % (tag, ans))

        elif t == "judge":
            if opts not in (None, ["正确", "错误"]):
                errs.append("%s judge 的 options 应为 [\"正确\",\"错误\"] 或省略" % tag)
            if ans not in ("正确", "错误"):
                errs.append("%s 判断 answer 应为 正确/错误，实际 %r" % (tag, ans))

        elif t == "blank":
            if not isinstance(ans, list) or not ans or any(not str(a).strip() for a in ans):
                errs.append("%s 填空 answer 应为非空字符串数组" % tag)
            if "____" not in stem and "___" not in stem:
                errs.append("%s 填空题干必须用 ____ 标出空位" % tag)

        elif t == "code":
            if len(str(code)) < 30:
                errs.append("%s 编程题必须给出参考代码 code（>=30 字符）" % tag)
            if not str(ans).strip():
                errs.append("%s 编程题 answer 需给出参考答案/要点" % tag)
            sp = q.get("spec")
            if not isinstance(sp, dict):
                errs.append("%s 编程题缺少 spec" % tag)
            else:
                for k in ["input", "output", "constraints", "examples", "tests", "criteria", "hints"]:
                    if k not in sp or sp[k] in (None, "", []):
                        errs.append("%s spec 缺少 %s" % (tag, k))
                if isinstance(sp.get("tests"), list):
                    for tc in sp["tests"]:
                        if not (isinstance(tc, list) and len(tc) == 2):
                            errs.append("%s spec.tests 每项应为 [输入, 期望输出]" % tag)
                            break
                if isinstance(sp.get("hints"), list) and len(sp["hints"]) < 2:
                    errs.append("%s spec.hints 至少 2 条思路" % tag)

        elif t == "oral":
            if len(str(ans)) < 15:
                errs.append("%s 口述题 answer 需给要点摘要" % tag)
            sp = q.get("spec")
            if not isinstance(sp, dict):
                errs.append("%s 口述题缺少 spec" % tag)
            else:
                st, pt = sp.get("structure"), sp.get("points")
                if not isinstance(st, list) or len(st) < 3:
                    errs.append("%s spec.structure 至少 3 条回答结构" % tag)
                if not isinstance(pt, list) or len(pt) < 3:
                    errs.append("%s spec.points 至少 3 条关键得分点" % tag)

    # 配额校对
    for t, n in spec["quota"].items():
        if cnt.get(t, 0) != n:
            errs.append("题型配额不符：%s 应为 %d，实际 %d" % (t, n, cnt.get(t, 0)))
    for t in cnt:
        if t not in spec["quota"]:
            errs.append("出现计划外题型 %r" % t)
    return errs, warns, cnt


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return 0

    total_cnt = collections.Counter()
    total_mod = collections.Counter()
    all_ok = True
    files = []

    if args[0] in ("--all", "--stats"):
        files = [os.path.join(DATA, n) for n in sorted(SPECS, key=lambda x: list(SPECS).index(x))]
        files = [f for f in files if os.path.exists(f)]
    else:
        for a in args:
            p = a if os.path.isabs(a) else os.path.join(os.getcwd(), a)
            if not os.path.exists(p):
                p = os.path.join(DATA, os.path.basename(a))
            files.append(p)

    global_stems = {}
    global_ids = {}

    for f in files:
        fname = os.path.basename(f)
        spec = SPECS.get(fname)
        print("=" * 66)
        print("检查 %s" % fname)
        if not spec:
            print("  [FAIL] 未登记的分片文件名（应为 part-py-01.js 等）")
            all_ok = False
            continue
        try:
            items = load_part(f)
        except Exception as e:  # noqa
            print("  [FAIL] JSON 解析失败：%s" % e)
            all_ok = False
            continue
        errs, warns, cnt = lint_items(items, spec, fname)
        for q in items:
            if not isinstance(q, dict):
                continue
            ns = qkey(q)
            if ns in global_stems and global_stems[ns] != fname:
                errs.append("与 %s 题干重复：%s" % (global_stems[ns], q.get("id")))
            global_stems.setdefault(ns, fname)
            qid = q.get("id")
            if qid in global_ids and global_ids[qid] != fname:
                errs.append("ID 跨文件重复：%s" % qid)
            global_ids.setdefault(qid, fname)
        total_cnt.update(cnt)
        total_mod[spec["mod"]] += len(items)
        if errs:
            all_ok = False
            for e in errs[:60]:
                print("  [FAIL] " + e)
            if len(errs) > 60:
                print("  ... 还有 %d 个错误" % (len(errs) - 60))
        for w in warns[:12]:
            print("  [WARN] " + w)
        print("  题量 %d | %s" % (len(items), " ".join("%s=%d" % (TYPE_CN[t], cnt.get(t, 0)) for t in TYPES)))
        if not errs:
            print("  [PASS] 本分片通过")

    print("=" * 66)
    print("合计 %d 题 | 模块分布：%s" % (sum(total_cnt.values()), dict(total_mod)))
    print("题型分布：" + " ".join("%s=%d(%.1f%%)" % (TYPE_CN[t], total_cnt.get(t, 0), 100.0 * total_cnt.get(t, 0) / max(1, sum(total_cnt.values()))) for t in TYPES))
    print("结果：%s" % ("全部通过 ✔" if all_ok else "存在错误 ✘"))
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
