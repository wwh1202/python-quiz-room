# -*- coding: utf-8 -*-
"""把 scripts/plan_data.py 的源数据编译成 data/plan.js（每日学习任务与主动推进系统）。

用法：
  python scripts/build_plan.py            # 校验 + 编译
  python scripts/build_plan.py --check    # 只校验不写文件

排程规则：
  · 从 META.startDate 到 META.deadline 逐日排（当前 2026-12-18 → 2027-02-28，共 73 天）
  · 每 7 天中第 7 天为「周检测 + 阶段交付 + 复习」日，其余为内容日
  · 内容日按优先级顺序分配 UNITS（52 个知识单元），用完后循环分配 SPRINT_TEMPLATES
  · 每天固定 6 小时新学练测（5 个时段任务）+ 2 小时专项复习（复习任务），共 8 小时
  · 复习按间隔 [0,1,3,7,14,30] 天由系统自动调度，明确「复习什么/默写什么/背什么/重练什么/通过标准」
  · 复习未通过时前端按单元的 remediation 生成补强任务（数据里已给出补充讲解、追加练习、重新检测）

产物： data/plan.js -> window.LEARNING_PLAN = { version, meta, schedule, reviewIntervals,
        phases, days, tasks, interviews, followups, units, tutorialExtras }
"""
import datetime
import html
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan_data as D  # noqa: E402

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_FILE = os.path.join(BASE, "data", "plan.js")
TUT_FILE = os.path.join(BASE, "data", "tutorial.js")


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=False)


def para(text):
    """纯文本转安全 HTML 段落；保留换行。"""
    lines = [esc(x) for x in str(text or "").split("\n")]
    return "<p>" + "</p><p>".join(x if x else "&nbsp;" for x in lines) + "</p>"


def code_block(text):
    return '<div class="doc-code"><div class="doc-code-bar"><span>python</span>' \
           '<button type="button" class="code-copy" data-act="copy-code">复制</button></div>' \
           '<pre class="pre"><code>' + esc(text) + '</code></pre></div>'


def fmt_date(d):
    return d.strftime("%Y-%m-%d")


WEEKDAY = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"]

# ---------------------------------------------------------------- 全局容器
DAYS, TASKS, INTERVIEWS_OUT, FOLLOWUPS_OUT, UNITS_OUT = [], {}, {}, {}, {}
ERRORS = []
TASK_SEQ = [0]


def new_task(day_obj, slot, kind, title, detail, points, criteria, checks,
             answers=None, quiz=None, uid=None, chapter="", bank="", minutes=60,
             remediation=None, review_for=None, interval=None):
    TASK_SEQ[0] += 1
    tid = "d%02d-t%03d" % (day_obj["no"], TASK_SEQ[0])
    t = {
        "id": tid, "day": day_obj["day"], "date": day_obj["date"],
        "slot": slot["time"], "slotKey": slot["key"], "kind": kind,
        "no": len(day_obj["tasks"]) + 1, "title": title, "detail": detail,
        "points": points, "criteria": criteria,
        "checks": [{"id": tid + "-c" + str(i + 1), "label": c} for i, c in enumerate(checks)],
        "answers": answers or [], "quiz": quiz,
        "unitId": uid or "", "chapter": chapter, "bankDay": bank,
        "minutes": minutes,
        "reviewFor": review_for or "", "interval": interval,
    }
    TASKS[tid] = t
    day_obj["tasks"].append(tid)
    return t


def interview_out(iid, iv):
    """把面试题写入全局字典并返回追问 id 列表。"""
    if iid in INTERVIEWS_OUT:
        return INTERVIEWS_OUT[iid]["fuIds"]
    fu_ids = []
    for j, fu in enumerate(iv["followups"]):
        fid = "%s-f%d" % (iid, j + 1)
        FOLLOWUPS_OUT[fid] = {"id": fid, "q": fu["q"], "a": fu["a"], "ivId": iid}
        fu_ids.append(fid)
    INTERVIEWS_OUT[iid] = {
        "id": iid, "q": iv["q"], "answer": iv["answer"],
        "keywords": iv["keywords"], "plain": iv["plain"], "example": iv["example"],
        "rubric": iv["rubric"], "fuIds": fu_ids,
    }
    return fu_ids


def iv_answers(iids):
    """面试题答案以引用形式给出，前端按 interviews 字典渲染完整答案（含追问与评分标准）。"""
    return [{"label": "面试题：" + D.INTERVIEWS[i]["q"], "ref": "iv", "id": i} for i in iids]


def unit_brief(u):
    UNITS_OUT[u["id"]] = {
        "id": u["id"], "title": u["title"], "phase": u["phase"], "mod": u["mod"],
        "chapter": u["chapter"], "bank": u["bank"], "objectives": u["objectives"],
        "points": u["points"], "project": u["project"], "remediation": u["remediation"],
        "dictation": u["dictation"], "quiz": u["quiz"],
    }


# ---------------------------------------------------------------- 教程章节配套面试题（复用已有完整答案）
def load_tutorial_extras():
    extras = {}
    if not os.path.exists(TUT_FILE):
        return extras
    raw = open(TUT_FILE, encoding="utf-8").read()
    i = raw.find("=")
    try:
        tut = json.loads(raw[i + 1:].strip().rstrip(";"))
    except Exception as e:
        ERRORS.append("data/tutorial.js 解析失败：%s" % e)
        return extras
    for cid, c in (tut.get("chapters") or {}).items():
        items = []
        for k, iv in enumerate(c.get("interviews") or []):
            items.append({
                "q": re_tag(iv.get("title", "")),
                "answerHtml": iv.get("answerHtml", ""),
                "keywordsHtml": iv.get("keywordsHtml", ""),
                "intentHtml": iv.get("intentHtml", ""),
            })
        extras[cid] = {
            "chapter": cid, "title": c.get("title", ""), "items": items,
            "knowledgeHtml": c.get("knowledgeHtml", ""), "mustHtml": c.get("mustHtml", ""),
            "codeHtml": c.get("codeHtml", ""),
        }
    return extras


def re_tag(s):
    import re
    return re.sub(r"<[^>]+>", "", s or "").strip()


# ---------------------------------------------------------------- 内容日
def make_unit_day(day_obj, u, tut_extras):
    phase = next((p for p in D.PHASES if p["id"] == u["phase"]), D.PHASES[0])
    day_obj.update({
        "title": u["title"], "objectives": u["objectives"], "kind": "unit",
        "unitId": u["id"], "phaseId": phase["id"], "phaseName": phase["name"],
        "deliverable": phase["deliverable"], "weeklyCheck": None,
    })
    unit_brief(u)
    points = [p["name"] + " —— 完成标准：" + p["criteria"] for p in u["points"]]
    crit = [p["criteria"] for p in u["points"]]
    iv = u["iv"][:3]
    for i in iv:
        interview_out(i, D.INTERVIEWS[i])
    day_obj["interview_questions"] = iv
    day_obj["follow_up_questions"] = sum([INTERVIEWS_OUT[i]["fuIds"] for i in iv], [])
    day_obj["assessment"] = [
        "能逐条复述今日 " + str(len(u["points"])) + " 个知识点并达到各自完成标准",
        "能独立写出代码练习并对照标准答案逐行核对",
        "能闭卷完成默写且达到验收标准",
        "检测题答对（答错自动进入补强任务）",
        "能不看答案口述 " + str(len(iv)) + " 道面试题的标准答案与全部追问",
        "完成项目实战任务并运行验证输出",
    ]
    day_obj["completion_rules"] = [
        "5 个学习时段任务的全部验收检查项逐项通过（不是点一个完成按钮）",
        "检测题必须答对，答错则任务状态为「未通过，需要补强」并自动安排补充讲解与追加练习",
        "面试题需先口述再展开对照，追问需全部有答案",
        "专项复习任务全部通过；未通过的复习自动安排补强",
        "以上全部达标，系统才判定当天任务完成并生成今日学习报告与明日安排",
    ]

    # 09:00–11:00 新知识学习
    detail = "阅读并掌握：" + "；".join(p["name"] for p in u["points"]) + "。"
    if u["chapter"]:
        detail += " 配套教程章节：" + u["chapter"] + "（七部分模板：讲解 / 必背 / 代码 / 练习 / 面试 / 追问 / 默写）。"
    if u["bank"]:
        detail += " 配套题库：" + u["bank"] + "。"
    read_answers = [{"label": "知识点与完成标准（逐条对照）",
                     "html": "<ul>" + "".join("<li><b>" + esc(p["name"]) + "</b> —— " + esc(p["criteria"]) + "</li>" for p in u["points"]) + "</ul>"},
                    {"label": "必背表述 / 补充讲解", "html": para(u["dictation"]["answer"])}]
    if u["chapter"] and u["chapter"] in tut_extras:
        ex = tut_extras[u["chapter"]]
        if ex.get("knowledgeHtml"):
            read_answers.append({"label": "教程章节知识点讲解（" + u["chapter"] + "）", "ref": "tut", "chapter": u["chapter"], "part": "knowledgeHtml"})
        if ex.get("mustHtml"):
            read_answers.append({"label": "教程章节必背知识（" + u["chapter"] + "）", "ref": "tut", "chapter": u["chapter"], "part": "mustHtml"})
    new_task(day_obj, D.SCHEDULE[0], "read", "知识点学习与必背：" + u["title"], detail,
             points, crit,
             ["已读完知识点讲解", "已读必背知识并能合上资料复述核心表述", "能逐条说出每个知识点的完成标准"],
             answers=read_answers, uid=u["id"], chapter=u["chapter"], bank=u["bank"], minutes=120,
             remediation=u["remediation"])

    # 11:00–12:00 代码示例与理解
    dr = u["drills"][0]
    ans = [
        {"label": "提示", "html": para(dr["hint"])},
        {"label": "标准答案（完整可运行）", "html": code_block(dr["answer"])},
        {"label": "逐行解析", "html": para(dr["analysis"])},
        {"label": "验收标准", "html": para(dr["criteria"])},
    ]
    if u["chapter"] and u["chapter"] in tut_extras:
        ans.append({"label": "教程配套面试题与标准答案（" + u["chapter"] + "）",
                    "ref": "tut-iv", "chapter": u["chapter"]})
    new_task(day_obj, D.SCHEDULE[1], "code", "代码练习：" + dr["q"],
             "先独立作答，再展开对照标准答案、逐行解析与验收标准。题目：" + dr["q"],
             [p["name"] for p in u["points"][:2]], [dr["criteria"]],
             ["已独立写出答案", "已对照标准答案与逐行解析", "已运行代码并核对输出"],
             answers=ans, uid=u["id"], chapter=u["chapter"], bank=u["bank"], minutes=60,
             remediation=u["remediation"])

    # 13:00–15:00 项目实战与编程练习
    pj = u["project"]
    new_task(day_obj, D.SCHEDULE[2], "project", "项目实战：" + u["title"],
             pj["task"] + " 项目：Inventory_Manager_test（商品库存管理与智能补货系统）。",
             [pj["task"]], [pj["criteria"]],
             ["已按步骤完成项目任务", "已运行代码并验证输出结果", "能解释用到的数据结构或技术选型理由"],
             answers=[{"label": "参考实现要点", "html": code_block(pj["impl"])},
                      {"label": "完成标准", "html": para(pj["criteria"])}],
             uid=u["id"], chapter=u["chapter"], bank=u["bank"], minutes=120,
             remediation=u["remediation"])

    # 15:00–16:00 面试题背诵与追问
    q_list = [D.INTERVIEWS[i]["q"] for i in iv]
    new_task(day_obj, D.SCHEDULE[3], "interview", "面试训练：" + str(len(iv)) + " 道核心面试题 + 追问",
             "先每题口述 30–60 秒，再展开对照标准答案、关键词、通俗解释、项目示例、追问及答案与评分标准。今日题目：" + "；".join(q_list),
             q_list, ["能不看答案完整口述 " + str(len(iv)) + " 道题", "能回答每道题的全部追问"],
             ["已合上答案口述每题 30–60 秒", "已对照标准答案与回答关键词", "已逐条回答全部追问并核对答案"],
             answers=iv_answers(iv), uid=u["id"], chapter=u["chapter"], bank=u["bank"], minutes=60,
             remediation=u["remediation"])

    # 16:00–17:00 当日检测与闭卷练习
    dc, qz = u["dictation"], u["quiz"]
    new_task(day_obj, D.SCHEDULE[4], "assess", "闭卷检测与默写",
             "先盖住答案闭卷完成，再展开对照参考答案、验收标准与常见遗漏；最后作答检测题（自动判分）。",
             [dc["q"]], [dc["criteria"]],
             ["已闭卷完成默写", "已对照参考答案、验收标准与常见遗漏", "检测题已答对"],
             answers=[{"label": "默写题目", "html": para(dc["q"])},
                      {"label": "参考答案", "html": code_block(dc["answer"])},
                      {"label": "验收标准", "html": para(dc["criteria"])},
                      {"label": "常见遗漏", "html": para(dc["omissions"])}],
             quiz={"q": qz["q"], "options": qz["options"], "answer": qz["answer"], "explain": qz["explain"]},
             uid=u["id"], chapter=u["chapter"], bank=u["bank"], minutes=60,
             remediation=u["remediation"])

    # 分类索引
    day_obj["new_knowledge"] = [day_obj["tasks"][0]]
    day_obj["practice"] = [day_obj["tasks"][1], day_obj["tasks"][4]]
    day_obj["project_tasks"] = [day_obj["tasks"][2]]
    day_obj["interview_tasks"] = [day_obj["tasks"][3]]
    day_obj["assess_tasks"] = [day_obj["tasks"][4]]
    return u


def make_sprint_day(day_obj, sp, idx, tut_extras):
    U = {u["id"]: u for u in D.UNITS}
    src = U[sp["quiz_from"]]
    phase = D.PHASES[-1]
    day_obj.update({
        "title": sp["title"] + "（第 " + str(idx + 1) + " 轮）", "objectives": [sp["focus"]] + sp["points"][:2],
        "kind": "sprint", "unitId": "", "phaseId": "P2-A", "phaseName": phase["name"],
        "deliverable": phase["deliverable"], "weeklyCheck": None,
    })
    iv = sp["iv"][:3]
    for i in iv:
        interview_out(i, D.INTERVIEWS[i])
    day_obj["interview_questions"] = iv
    day_obj["follow_up_questions"] = sum([INTERVIEWS_OUT[i]["fuIds"] for i in iv], [])
    day_obj["assessment"] = sp["points"] + ["检测题答对", "能口述 " + str(len(iv)) + " 道面试题及答案"]
    day_obj["completion_rules"] = [
        "5 个时段任务的全部验收检查项逐项通过",
        "检测题答对，答错自动进入补强任务",
        "专项复习任务全部通过，未通过自动安排补强",
        "全部达标后生成今日学习报告与明日安排",
    ]
    checks_common = ["已逐项完成并写出结果", "已对照标准表述或参考答案", "能说明每个要点背后的原因"]

    new_task(day_obj, D.SCHEDULE[0], "read", "综合复盘：" + sp["title"],
             sp["focus"] + "。逐项完成：" + "；".join(sp["points"]),
             sp["points"], sp["points"], checks_common,
             answers=[{"label": "逐项标准与验收要点",
                       "html": "<ul>" + "".join("<li>" + esc(x) + "</li>" for x in sp["points"]) + "</ul>"},
                      {"label": "必背表述（对照）", "html": para(src["dictation"]["answer"])}],
             minutes=120)
    new_task(day_obj, D.SCHEDULE[1], "code", "代码复现与逐行核对",
             "不看资料重写本阶段核心代码，再展开对照参考实现逐行核对。",
             sp["points"][:2], ["能独立写出并运行", "能逐行解释关键语句"],
             ["已独立写出代码", "已对照参考实现逐行核对", "已运行并说明输出"],
             answers=[{"label": "参考实现", "html": code_block(src["project"]["impl"])},
                      {"label": "逐行解析", "html": para(src["drills"][0]["analysis"])}],
             minutes=60)
    new_task(day_obj, D.SCHEDULE[2], "project", "项目任务：" + sp["project"],
             sp["project"], [sp["project"]], ["任务可演示、结果可核对"],
             ["已完成任务", "已核对输出结果", "已记录发现的问题"],
             answers=[{"label": "完成标准", "html": para("；".join(sp["points"]))}], minutes=120)
    new_task(day_obj, D.SCHEDULE[3], "interview", "面试训练：" + str(len(iv)) + " 道题 + 追问",
             "先口述再展开核对。今日题目：" + "；".join(D.INTERVIEWS[i]["q"] for i in iv),
             [D.INTERVIEWS[i]["q"] for i in iv], ["能完整口述标准答案与全部追问"],
             ["已合上答案口述", "已对照标准答案与关键词", "已回答全部追问"],
             answers=iv_answers(iv), minutes=60)
    qz = src["quiz"]
    new_task(day_obj, D.SCHEDULE[4], "assess", "闭卷检测与默写",
             "闭卷完成本周核心默写并作答检测题（自动判分）。",
             [src["dictation"]["q"]], [src["dictation"]["criteria"]],
             ["已闭卷默写", "已对照参考答案与常见遗漏", "检测题已答对"],
             answers=[{"label": "参考答案", "html": code_block(src["dictation"]["answer"])},
                      {"label": "验收标准", "html": para(src["dictation"]["criteria"])},
                      {"label": "常见遗漏", "html": para(src["dictation"]["omissions"])}],
             quiz={"q": qz["q"], "options": qz["options"], "answer": qz["answer"], "explain": qz["explain"]},
             minutes=60)
    day_obj["new_knowledge"] = [day_obj["tasks"][0]]
    day_obj["practice"] = [day_obj["tasks"][1], day_obj["tasks"][4]]
    day_obj["project_tasks"] = [day_obj["tasks"][2]]
    day_obj["interview_tasks"] = [day_obj["tasks"][3]]
    day_obj["assess_tasks"] = [day_obj["tasks"][4]]
    return None


def make_weekcheck_day(day_obj, week_sources, phase, tut_extras):
    """周检测日：内容全部来自本周实际学过的单元，不给空日历。"""
    U = {u["id"]: u for u in D.UNITS}
    units = [U[s[1]] for s in week_sources if s[0] == "unit" and s[1] in U]
    sprints = [s for s in week_sources if s[0] == "sprint"]
    titles = [u["title"] for u in units] + [s[2] for s in sprints]
    day_obj.update({
        "title": "周检测与阶段交付：" + "、".join(titles[:3]) + (" 等" if len(titles) > 3 else ""),
        "objectives": ["复述本周全部知识点与完成标准", "闭卷默写本周核心代码", "口述本周高频面试题与追问", "完成阶段项目交付检查"],
        "kind": "weekcheck", "unitId": "", "phaseId": phase["id"], "phaseName": phase["name"],
        "deliverable": phase["deliverable"], "weeklyCheck": phase["weeklyCheck"],
    })
    kp = []
    for u in units:
        kp.append(u["title"] + "：" + "；".join(p["name"] for p in u["points"][:2]))
    if sprints:
        kp.append("冲刺复盘：" + "；".join(s[2] for s in sprints))
    # 面试题：本周单元的前若干道，取 3 道
    iv = []
    for u in units:
        for i in u["iv"]:
            if i not in iv:
                iv.append(i)
    if len(iv) < 3:
        for s in week_sources:
            if s[0] == "sprint":
                sp = next((x for x in D.SPRINT_TEMPLATES if x["id"] == s[1]), None)
                if sp:
                    for i in sp["iv"]:
                        if i not in iv:
                            iv.append(i)
    if len(iv) < 3:
        for i in D.INTERVIEWS:
            if i not in iv:
                iv.append(i)
    iv = iv[:3]
    for i in iv:
        interview_out(i, D.INTERVIEWS[i])
    day_obj["interview_questions"] = iv
    day_obj["follow_up_questions"] = sum([INTERVIEWS_OUT[i]["fuIds"] for i in iv], [])
    day_obj["assessment"] = [
        "逐条复述本周 " + str(len(kp)) + " 组知识点并达到完成标准",
        "闭卷默写本周 3 段核心代码并对照参考答案",
        "口述 " + str(len(iv)) + " 道面试题标准答案与全部追问",
        "检测题答对；错题本重练不再出错",
        "阶段交付物：" + phase["deliverable"],
    ]
    day_obj["completion_rules"] = [
        "周检测 5 个时段任务全部验收检查项通过",
        "检测题答对，答错自动进入补强任务",
        "专项复习任务全部通过；未掌握知识不顺延为已掌握",
        "全部达标后生成周学习报告与下周安排",
    ]
    new_task(day_obj, D.SCHEDULE[0], "read", "周检测：知识点闭卷复述",
             "合上资料逐条复述本周知识点与完成标准：" + "；".join(kp),
             kp, ["每组知识点都能复述并通过完成标准", "能说出各知识点之间的衔接关系"],
             ["已逐组闭卷复述", "已对照完成标准自查", "已标出仍不熟的知识点"],
             answers=[{"label": "本周知识点与完成标准（逐条对照）",
                       "html": "<ul>" + "".join("<li>" + esc(x) + "</li>" for x in kp) + "</ul>"},
                      {"label": "周检测要求", "html": para(phase["weeklyCheck"])}],
             minutes=120)
    dc_answers = []
    for u in units[:3]:
        dc_answers.append({"label": "默写：" + u["title"], "html": para(u["dictation"]["q"]) + code_block(u["dictation"]["answer"]) + para("验收标准：" + u["dictation"]["criteria"])})
    new_task(day_obj, D.SCHEDULE[1], "code", "周检测：核心代码默写与逐行核对",
             "不看资料默写本周 3 段核心代码，再展开逐行对照参考答案。",
             [u["title"] for u in units[:3]] or titles[:3], ["能默写且运行正确", "能逐行解释关键语句"],
             ["已闭卷默写 3 段代码", "已逐行对照参考答案", "已运行验证输出"],
             answers=dc_answers or [{"label": "参考实现", "html": code_block("# 本周无新增单元，重做错题本中的代码题")}],
             minutes=60)
    new_task(day_obj, D.SCHEDULE[2], "project", "阶段项目交付检查：" + phase["deliverable"],
             "对照阶段交付物逐项检查并演示一次完整流程，记录缺项。",
             [phase["deliverable"], phase["weeklyCheck"]],
             ["交付物清单无缺项", "能演示完整流程并讲清每层职责"],
             ["已逐项检查交付物", "已演示完整流程", "已记录缺项与补强安排"],
             answers=[{"label": "周检测要求", "html": para(phase["weeklyCheck"])}], minutes=120)
    new_task(day_obj, D.SCHEDULE[3], "interview", "周检测：高频面试题口述与追问",
             "先口述再展开核对。本周题目：" + "；".join(D.INTERVIEWS[i]["q"] for i in iv),
             [D.INTERVIEWS[i]["q"] for i in iv], ["能完整口述标准答案与全部追问"],
             ["已合上答案口述", "已对照标准答案与关键词", "已回答全部追问"],
             answers=iv_answers(iv), minutes=60)
    src = units[-1] if units else next(iter(U.values()))
    qz = src["quiz"]
    new_task(day_obj, D.SCHEDULE[4], "assess", "周检测：综合检测与错题重练",
             "闭卷完成检测题与错题重练；错题仍错自动进入补强任务。",
             [phase["weeklyCheck"]], ["检测题答对", "错题本重练不再出错"],
             ["已闭卷完成检测题", "已重做本周错题并写出错因", "检测题已答对"],
             answers=[{"label": "复盘清单", "html": para("；".join(day_obj["assessment"]))}],
             quiz={"q": qz["q"], "options": qz["options"], "answer": qz["answer"], "explain": qz["explain"]},
             minutes=60)
    day_obj["new_knowledge"] = [day_obj["tasks"][0]]
    day_obj["practice"] = [day_obj["tasks"][1], day_obj["tasks"][4]]
    day_obj["project_tasks"] = [day_obj["tasks"][2]]
    day_obj["interview_tasks"] = [day_obj["tasks"][3]]
    day_obj["assess_tasks"] = [day_obj["tasks"][4]]
    return None


# ---------------------------------------------------------------- 复习调度
def schedule_reviews(day_list, learned):
    """learned: [(day_no, unit_id)]；按 [0,1,3,7,14,30] 生成复习任务。"""
    U = {u["id"]: u for u in D.UNITS}
    by_day = {d["no"]: d for d in day_list}
    slot = D.SCHEDULE[5]
    for du, uid in learned:
        u = U.get(uid)
        if not u:
            continue
        unit_brief(u)
        for gap in D.REVIEW_INTERVALS:
            d = by_day.get(du + gap)
            if not d:
                continue
            pts = [p["name"] + "（" + p["criteria"] + "）" for p in u["points"][:3]]
            iv = D.INTERVIEWS[u["iv"][0]]
            label = {0: "当天复习", 1: "1 天后复习", 3: "3 天后复习", 7: "7 天后复习",
                     14: "14 天后复习", 30: "30 天后复习"}[gap]
            detail = ("复习「" + u["title"] + "」：" + label + "。"
                      "① 复述知识点：" + "；".join(pts) + "。"
                      "② 重新默写：" + u["dictation"]["q"] + "。"
                      "③ 重背面试题：" + iv["q"] + "。"
                      "④ 重做错题：" + (u["bank"] or "综合") + " 对应题库中答错的题。")
            checks = ["已闭卷复述 " + str(len(pts)) + " 个知识点并通过完成标准",
                      "已重新默写代码并对照参考答案",
                      "已口述面试题并答出全部追问",
                      "已重做错题且不再出错"]
            t = new_task(d, slot, "review", "复习：" + u["title"] + "（" + label + "）",
                         detail, pts,
                         ["能闭卷复述知识点", "能默写核心代码", "能口述面试题答案与关键词", "错题重做全对"],
                         checks,
                         answers=[{"label": "默写参考答案", "ref": "dictation", "unit": u["id"]},
                                  {"label": "面试题标准答案与追问", "ref": "iv", "id": u["iv"][0]},
                                  {"label": "复习通过标准", "html": para("；".join(checks))}],
                         uid=u["id"], chapter=u["chapter"], bank=u["bank"], minutes=30,
                         remediation=u["remediation"], review_for=u["id"], interval=gap)
            if "review_tasks" not in d:
                d["review_tasks"] = []
            d["review_tasks"].append(t["id"])


# ---------------------------------------------------------------- 主流程
def build():
    start = datetime.date.fromisoformat(D.META["startDate"])
    end = datetime.date.fromisoformat(D.META["deadline"])
    total = (end - start).days + 1
    if total <= 0:
        ERRORS.append("起止日期不合法")
        return None

    tut_extras = load_tutorial_extras()
    # 内容源序列：52 个单元 + 冲刺模板循环
    sources = [("unit", u["id"], u["title"], u["phase"]) for u in D.UNITS]
    si = 0
    # 周检测日 = 每 7 天的第 7 天
    weekcheck_nos = set(range(7, total + 1, 7))
    content_slots = [i for i in range(1, total + 1) if i not in weekcheck_nos]
    while len(sources) < len(content_slots):
        sp = D.SPRINT_TEMPLATES[si % len(D.SPRINT_TEMPLATES)]
        sources.append(("sprint", sp["id"], sp["title"], "P2-A"))
        si += 1
    sources = sources[:len(content_slots)]

    learned = []   # (day_no, unit_id)
    src_iter = iter(sources)
    week_sources = []
    day_list = []

    for no in range(1, total + 1):
        date = start + datetime.timedelta(days=no - 1)
        d = {
            "day": "D%02d" % no, "no": no, "date": fmt_date(date),
            "weekday": WEEKDAY[date.weekday()],
            "estimated_duration": {"new": D.META["newHours"], "review": D.META["reviewHours"],
                                   "total": D.META["dailyHours"], "schedule": D.SCHEDULE},
            "tasks": [], "review_tasks": [], "interview_questions": [],
            "follow_up_questions": [], "assessment": [], "completion_rules": [],
        }
        if no in weekcheck_nos:
            phase = next((p for p in D.PHASES if p["id"] == (week_sources[-1][3] if week_sources else "P0-A")), D.PHASES[0])
            make_weekcheck_day(d, week_sources, phase, tut_extras)
            week_sources = []
        else:
            src = next(src_iter)
            week_sources.append(src)
            if src[0] == "unit":
                u = next(u for u in D.UNITS if u["id"] == src[1])
                make_unit_day(d, u, tut_extras)
                learned.append((no, u["id"]))
            else:
                sp = next(s for s in D.SPRINT_TEMPLATES if s["id"] == src[1])
                make_sprint_day(d, sp, si, tut_extras)
                si += 1
        day_list.append(d)

    schedule_reviews(day_list, learned)

    payload = {
        "version": 1,
        "meta": D.META,
        "schedule": D.SCHEDULE,
        "reviewIntervals": D.REVIEW_INTERVALS,
        "phases": D.PHASES,
        "days": day_list,
        "tasks": TASKS,
        "interviews": INTERVIEWS_OUT,
        "followups": FOLLOWUPS_OUT,
        "units": UNITS_OUT,
        "tutorialExtras": tut_extras,
    }
    return payload


def validate(p):
    e = []
    days, tasks, ivs, fus = p["days"], p["tasks"], p["interviews"], p["followups"]
    required = ["title", "objectives", "new_knowledge", "practice", "project_tasks",
                "review_tasks", "interview_questions", "follow_up_questions",
                "assessment", "completion_rules", "tasks"]
    if len(days) != (datetime.date.fromisoformat(p["meta"]["deadline"]) - datetime.date.fromisoformat(p["meta"]["startDate"])).days + 1:
        e.append("天数与起止日期不一致")
    seen_tid = set()
    for i, d in enumerate(days):
        tag = d["day"]
        for k in required:
            if not d.get(k):
                e.append("%s 缺少或为空：%s" % (tag, k))
        if i > 0 and (datetime.date.fromisoformat(d["date"]) - datetime.date.fromisoformat(days[i - 1]["date"])).days != 1:
            e.append("%s 日期不连续" % tag)
        if d["estimated_duration"] != {"new": 6, "review": 2, "total": 8, "schedule": p["schedule"]}:
            e.append("%s 时长口径不是 6+2=8 小时" % tag)
        slots = set()
        for tid in d["tasks"]:
            if tid in seen_tid:
                e.append("任务 id 重复：" + tid)
            seen_tid.add(tid)
            t = tasks.get(tid)
            if not t:
                e.append("%s 引用了不存在的任务 %s" % (tag, tid))
                continue
            slots.add(t["slotKey"])
            if t["day"] != tag or t["date"] != d["date"]:
                e.append("%s 任务归属错误：%s" % (tag, tid))
            if len(t["checks"]) < 2 or not t["criteria"] or not t["detail"]:
                e.append("%s 验收条件不足：%s" % (tag, tid))
            if t["quiz"]:
                q = t["quiz"]
                if q["answer"] not in "ABCDE"[:len(q["options"])] or not q["explain"]:
                    e.append("%s 检测题答案或解析不合法：%s" % (tag, tid))
            if t["kind"] == "review":
                if not t["reviewFor"] or t["interval"] is None or not t["answers"]:
                    e.append("%s 复习任务缺内容：%s" % (tag, tid))
                if not t["unitId"] or not p["units"].get(t["unitId"], {}).get("remediation"):
                    e.append("%s 复习任务缺补强方案：%s" % (tag, tid))
            else:
                if not t["answers"]:
                    e.append("%s 学习任务缺标准答案：%s" % (tag, tid))
            for a in t["answers"]:
                if a.get("ref") == "iv" and a["id"] not in ivs:
                    e.append("%s 答案引用了不存在的面试题：%s" % (tag, a["id"]))
                if a.get("ref") == "tut" and a["chapter"] not in p["tutorialExtras"]:
                    e.append("%s 答案引用了不存在的教程章节：%s" % (tag, a["chapter"]))
                if a.get("ref") == "dictation" and a["unit"] not in p["units"]:
                    e.append("%s 答案引用了不存在的单元：%s" % (tag, a["unit"]))
                if not a.get("html") and not a.get("ref"):
                    e.append("%s 答案为空：%s" % (tag, tid))
        for s in ["new", "code", "project", "interview", "assess", "review"]:
            if s not in slots:
                e.append("%s 缺少 %s 时段任务" % (tag, s))
        expect_fu = sum(len(ivs[i]["fuIds"]) for i in d["interview_questions"] if i in ivs)
        if expect_fu != len(d["follow_up_questions"]):
            e.append("%s 追问数量与面试题不匹配：%d vs %d" % (tag, expect_fu, len(d["follow_up_questions"])))
        for fid in d["follow_up_questions"]:
            if fid not in fus or not fus[fid]["a"]:
                e.append("%s 追问缺答案：%s" % (tag, fid))
        for iid in d["interview_questions"]:
            if iid not in ivs:
                e.append("%s 引用了不存在的面试题：%s" % (tag, iid))

    for iid, iv in ivs.items():
        for k in ["q", "answer", "keywords", "plain", "example", "rubric"]:
            if not iv.get(k):
                e.append("面试题 %s 缺字段 %s" % (iid, k))
        if len(iv["fuIds"]) < 2:
            e.append("面试题 %s 追问少于 2 条" % iid)
        for fid in iv["fuIds"]:
            if fid not in fus or not fus[fid]["a"]:
                e.append("面试题 %s 的追问 %s 缺答案" % (iid, fid))
    for tid, t in tasks.items():
        if tid not in seen_tid:
            e.append("孤立任务未被任何一天引用：" + tid)

    # 复习间隔覆盖检查
    learned = {}
    for d in days:
        if d.get("kind") == "unit" and d.get("unitId"):
            learned[d["unitId"]] = d["no"]
    rev = {}
    for t in tasks.values():
        if t["kind"] == "review" and t["reviewFor"]:
            rev.setdefault(t["reviewFor"], set()).add(t["interval"])
    for uid, no in learned.items():
        for gap in p["reviewIntervals"]:
            if no + gap <= len(days) and gap not in rev.get(uid, set()):
                e.append("单元 %s 缺 %d 天间隔复习" % (uid, gap))
    return e


def main():
    args = sys.argv[1:]
    p = build()
    if p is None:
        print("构建失败：", ERRORS)
        sys.exit(2)
    errs = ERRORS + validate(p)
    if errs:
        print("校验失败，共 %d 处问题：" % len(errs))
        for x in errs[:60]:
            print("  ✗ " + x)
        if len(errs) > 60:
            print("  ... 另有 %d 处" % (len(errs) - 60))
        sys.exit(2)
    js = ("/* 由 scripts/build_plan.py 依据 scripts/plan_data.py 生成，请勿手改；修改计划请改源数据后重新运行脚本 */\n"
          + "window.LEARNING_PLAN = "
          + json.dumps(p, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
          + ";\n")
    if "--check" not in args:
        with open(OUT_FILE, "w", encoding="utf-8") as f:
            f.write(js)
    total_tasks = len(p["tasks"])
    rev_tasks = sum(1 for t in p["tasks"].values() if t["kind"] == "review")
    quiz_tasks = sum(1 for t in p["tasks"].values() if t["quiz"])
    print("OK: %d 天 / %d 任务（其中复习 %d、检测 %d）/ %d 面试题 / %d 追问 / %d 单元%s -> %s (%.1f KB)" % (
        len(p["days"]), total_tasks, rev_tasks, quiz_tasks, len(p["interviews"]),
        len(p["followups"]), len(p["units"]), "" if "--check" not in args else "（--check 未写文件）",
        os.path.relpath(OUT_FILE, BASE), len(js.encode("utf-8")) / 1024.0))
    print("  首日：%s %s %s" % (p["days"][0]["day"], p["days"][0]["date"], p["days"][0]["title"]))
    print("  末日：%s %s %s" % (p["days"][-1]["day"], p["days"][-1]["date"], p["days"][-1]["title"]))
    print("  周检测日：%s" % ", ".join(d["day"] for d in p["days"] if d["kind"] == "weekcheck"))


if __name__ == "__main__":
    main()
