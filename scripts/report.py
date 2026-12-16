# -*- coding: utf-8 -*-
"""生成题库统计报告：reports/bank_report.md 与 reports/bank_stats.json

用法： python scripts/report.py
"""
import collections
import glob
import json
import os
import re

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data")
REPORTS = os.path.join(BASE, "reports")

TYPE_ORDER = ["single", "multi", "judge", "blank", "read", "code", "scenario", "oral"]
TYPE_CN = {"single": "单选题", "multi": "多选题", "judge": "判断题", "blank": "填空题", "read": "代码阅读", "code": "编程题", "scenario": "场景分析", "oral": "面试口述"}
MOD_ORDER = ["Python", "Git", "HTTP"]
MOD_CN = {"Python": "Python", "Git": "Git", "HTTP": "HTTP / REST / API"}
LEVEL_ORDER = ["基础", "进阶", "挑战"]
PROJECT_WORDS = ["Inventory_Manager_test", "库存", "商品", "订单", "products", "orders", "product_manager", "order_manager", "save_json", "load_json"]


def load_all():
    items = []
    files = sorted(glob.glob(os.path.join(DATA, "part-*.js")))
    for f in files:
        txt = open(f, encoding="utf-8").read()
        i = txt.rfind("push(")
        a = txt.find("[", i)
        b = txt.rfind("]")
        arr = json.loads(txt[a:b + 1])
        for q in arr:
            q["_file"] = os.path.basename(f)
        items.extend(arr)
    return items, files


def bar(n, total, width=24):
    filled = int(round(n * width / total)) if total else 0
    return "█" * filled + "░" * (width - filled)


def main():
    items, files = load_all()
    total = len(items)
    st = collections.OrderedDict()
    st["total"] = total

    by_mod = collections.Counter(q["mod"] for q in items)
    by_type = collections.Counter(q["type"] for q in items)
    by_level = collections.Counter(q["level"] for q in items)
    by_day = collections.Counter(q["day"] for q in items)
    matrix = collections.defaultdict(collections.Counter)
    st["byModule"] = {m: by_mod.get(m, 0) for m in MOD_ORDER}
    for q in items:
        matrix[q["mod"]][q["type"]] += 1

    topics = collections.defaultdict(collections.Counter)
    for q in items:
        topics[q["mod"]][q["topic"]] += 1
    st["byTopicCount"] = {m: dict(topics[m]) for m in MOD_ORDER}

    # 项目结合度（题干/场景/代码中提到项目关键词的题）
    proj = 0
    for q in items:
        hay = " ".join([str(q.get("stem", "")), str(q.get("scene", "")), str(q.get("code", "")), str(q.get("goal", ""))])
        if any(w in hay for w in PROJECT_WORDS):
            proj += 1
    st["projectRelated"] = {"count": proj, "ratio": round(proj / total, 3) if total else 0}

    # 唯一性
    stems_norm = [re.sub(r"\s+", "", q.get("stem", "")) for q in items]
    st["uniqueStemCount"] = len(set(stems_norm))
    st["uniqueIdCount"] = len(set(q["id"] for q in items))

    per_file = {}
    for q in items:
        per_file[q["_file"]] = per_file.get(q["_file"], 0) + 1

    st["byDay"] = {d: by_day[d] for d in sorted(by_day)}
    st["files"] = {k: per_file[k] for k in sorted(per_file)}

    os.makedirs(REPORTS, exist_ok=True)
    with open(os.path.join(REPORTS, "bank_stats.json"), "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, indent=2)

    L = []
    L.append("# Python 后端求职刷题作战室 · 题库报告")
    L.append("")
    L.append("> 本报告由 `scripts/report.py` 根据 `data/part-*.js` 自动生成，所有数字均为实际统计结果。")
    L.append("")
    L.append("## 一、总览")
    L.append("")
    L.append("| 指标 | 数值 |")
    L.append("|---|---:|")
    L.append("| 题目总数 | **%d** |" % total)
    L.append("| 唯一 ID 数 | %d |" % st["uniqueIdCount"])
    L.append("| 唯一题干数（去空白后） | %d |" % st["uniqueStemCount"])
    L.append("| 分片文件数 | %d |" % len(files))
    L.append("| 覆盖学习日 | %d 天（%s ~ %s） |" % (len(by_day), min(by_day) if by_day else "-", max(by_day) if by_day else "-"))
    L.append("| 结合库存项目的题目 | %d 题（%.1f%%） |" % (proj, 100.0 * proj / total if total else 0))
    L.append("")

    L.append("## 二、模块分布")
    L.append("")
    L.append("| 模块 | 题量 | 占比 | 分布 |")
    L.append("|---|---:|---:|---|")
    for m in MOD_ORDER:
        n = by_mod.get(m, 0)
        L.append("| %s | %d | %.1f%% | `%s` |" % (MOD_CN[m], n, 100.0 * n / total if total else 0, bar(n, total)))
    L.append("")

    L.append("## 三、题型分布")
    L.append("")
    L.append("| 题型 | 题量 | 占比 | 目标占比 | 分布 |")
    L.append("|---|---:|---:|---:|---|")
    targets = {"single": "25%", "multi": "10%", "judge": "10%", "blank": "10%", "read": "15%", "code": "15%", "scenario": "10%", "oral": "5%"}
    for t in TYPE_ORDER:
        n = by_type.get(t, 0)
        L.append("| %s | %d | %.1f%% | %s | `%s` |" % (TYPE_CN[t], n, 100.0 * n / total if total else 0, targets[t], bar(n, total)))
    L.append("")

    L.append("### 模块 × 题型 交叉表")
    L.append("")
    L.append("| 模块 | " + " | ".join(TYPE_CN[t] for t in TYPE_ORDER) + " | 合计 |")
    L.append("|---|" + "---:|" * (len(TYPE_ORDER) + 1))
    for m in MOD_ORDER:
        row = [str(matrix[m].get(t, 0)) for t in TYPE_ORDER]
        L.append("| %s | %s | %d |" % (MOD_CN[m], " | ".join(row), by_mod.get(m, 0)))
    L.append("")

    L.append("## 四、难度分布")
    L.append("")
    L.append("| 难度 | 题量 | 占比 | 分布 |")
    L.append("|---|---:|---:|---|")
    for lv in LEVEL_ORDER:
        n = by_level.get(lv, 0)
        L.append("| %s | %d | %.1f%% | `%s` |" % (lv, n, 100.0 * n / total if total else 0, bar(n, total)))
    L.append("")

    L.append("## 五、知识点覆盖")
    L.append("")
    for m in MOD_ORDER:
        L.append("### %s（%d 个知识点，%d 题）" % (MOD_CN[m], len(topics[m]), by_mod.get(m, 0)))
        L.append("")
        L.append("| 知识点 | 题量 |")
        L.append("|---|---:|")
        for t, n in sorted(topics[m].items(), key=lambda x: (-x[1], x[0])):
            L.append("| %s | %d |" % (t, n))
        L.append("")

    L.append("## 六、40 天计划每日题量")
    L.append("")
    L.append("| 日期 | 题量 | 日期 | 题量 | 日期 | 题量 | 日期 | 题量 |")
    L.append("|---|---:|---|---:|---|---:|---|---:|")
    days = sorted(by_day)
    cols = 4
    rows = (len(days) + cols - 1) // cols
    for r in range(rows):
        cells = []
        for c in range(cols):
            idx = r + c * rows
            if idx < len(days):
                cells += [days[idx], str(by_day[days[idx]])]
            else:
                cells += ["", ""]
        L.append("| " + " | ".join(cells) + " |")
    L.append("")

    L.append("## 七、分片文件清单")
    L.append("")
    L.append("| 文件 | 题量 |")
    L.append("|---|---:|")
    for fn in sorted(per_file):
        L.append("| `data/%s` | %d |" % (fn, per_file[fn]))
    L.append("")
    L.append("## 八、校验说明")
    L.append("")
    L.append("运行 `python scripts/lint_part.py --all` 会对每个分片逐题校验：ID 连续唯一、模块/日期/题型配额、必填字段、选项与答案匹配、")
    L.append("编程题 `spec` 完整性、口述题回答结构与得分点、解析与考查目标长度、以及同文件与跨文件的题干/代码重复检测。")
    L.append("本报告中的数字来自通过校验的最终数据。")
    L.append("")

    with open(os.path.join(REPORTS, "bank_report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L))

    print("total=%d uniqueId=%d uniqueStem=%d files=%d project=%.1f%%" % (
        total, st["uniqueIdCount"], st["uniqueStemCount"], len(files),
        100.0 * proj / total if total else 0))
    for m in MOD_ORDER:
        print("  %-6s %4d  知识点 %d" % (m, by_mod.get(m, 0), len(topics[m])))
    print("  types: " + " ".join("%s=%d" % (TYPE_CN[t], by_type.get(t, 0)) for t in TYPE_ORDER))
    print("  levels: " + " ".join("%s=%d" % (lv, by_level.get(lv, 0)) for lv in LEVEL_ORDER))
    print("report -> " + os.path.join(REPORTS, "bank_report.md"))


if __name__ == "__main__":
    main()
