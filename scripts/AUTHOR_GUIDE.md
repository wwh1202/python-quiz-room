# 题库出题规范（AUTHOR_GUIDE）

本项目是「Python 后端求职刷题作战室」：面向正在学 Python、做过库存管理系统项目
`Inventory_Manager_test`（main.py / data/products.json / data/orders.json /
managers/product_manager.py / managers/order_manager.py / utils/file_handler.py / tests/）
的求职者，目标是掌握 Python 基础 → Git → HTTP/REST/API，为后续 FastAPI、数据库、Agent、RAG 打基础。

完整样例见 `data/part-py-01.js`（先读它，照它的字段与风格写）。

## 1. 文件格式

每个分片是一个 UTF-8 的 `.js` 文件，内容为：

```js
/* 分片：Python 02 / Day03-Day04 / ID: PY0051-PY0100
   主题：条件判断、for/while 循环、range */
window.BANK_PARTS = window.BANK_PARTS || [];
window.BANK_PARTS.push([
{...第1题...},
{...第50题...}
]);
```

- `push([ ... ])` 里必须是**严格 JSON 数组**：只能双引号、不能有注释、不能有尾逗号、不能有单引号字符串。
- 代码片段里尽量用 Python 单引号（`print('hi')`），避免在 JSON 里大量转义双引号。
- 代码中的换行写成 `\n`（两层：JSON 字符串里的 `\n`）。
- 写完后运行：`python scripts/lint_part.py data/part-xxx.js`，必须输出 `[PASS] 本分片通过` 才算完成；报错要逐条修掉（WARN 中的「题干偏短」也请改成具体题干）。

## 2. 每题字段

| 字段 | 说明 |
|---|---|
| id | 分片分配好的连续编号，顺序不可乱 |
| mod | 模块：`Python` / `Git` / `HTTP` |
| topic | 知识点（用分配给你的主题名称，如 `条件判断`、`dict`、`Git 分支`、`HTTP 状态码`） |
| type | `single` `multi` `judge` `blank` `read` `code` `scenario` `oral` |
| level | `基础` / `进阶` / `挑战`（约 5:3.5:1.5） |
| stem | 题干，必须具体、自包含；禁止所有题共用「下面代码的输出是什么？」这种无信息量题干 |
| options | 见各题型规则；`judge` 不写 options |
| answer | 见各题型规则 |
| explain | 详细解析：为什么对、为什么错、关键坑；40~120 字为宜，绝不能只写「答案是 A」 |
| goal | 考查目标（10~20 字） |
| scene | 实际应用场景（15~30 字，结合库存管理系统或真实后端开发） |
| code | 参考代码/作答要点；`read` 必填（代码片段），`code` 必填（完整参考实现），其它可给简短示例（可省略或空串） |
| interview | 2 条相关面试追问（字符串数组） |
| day | 分片分配的 Dxx |
| spec | `code` / `oral` 必填，其余不写 |

## 3. 各题型 answer / options 规则

- **single**：`options` 4 个互不相同的选项（A~D），`answer` 为 `"A"`~`"D"`。答案位置要自然分散，不要全是 A。
- **read**（代码阅读）：`code` 放 3~12 行可独立阅读的 Python 片段，`options` 4 个输出结果/行为，`answer` A~D。题干要写清具体代码在做什么（如「阅读下面计算库存总价值的代码，输出是什么？」），不能多题重复。
- **scenario**（场景分析）：给一个真实项目/接口设计中的问题，`options` 4 个「做法/判断」，`answer` A~D。
- **multi**（多选）：`options` 4 或 5 个，`answer` 为按字母升序的数组，如 `["A","C","D"]`；至少 2 项、不能全选。
- **judge**：不写 `options`，`answer` 为 `"正确"` 或 `"错误"`；题干是完整陈述句。
- **blank**（填空）：题干用 `____` 标出空位，`answer` 为字符串数组（一个空一项，答案唯一、简短，如 `["int"]`、`["False"]`）；多空题按顺序给。
- **code**（编程题）：
  - `stem`：清晰的编程任务描述（结合库存/订单/文件读写等场景）；
  - `answer`：思路与要点摘要（字符串）；
  - `code`：完整可运行的参考实现；
  - `spec`：`{"input":"输入格式","output":"输出格式","constraints":"数据范围/约束","examples":["示例输入 -> 示例输出", ...],"tests":[["输入","期望输出"],["输入","期望输出"]],"criteria":"验收标准","hints":["思路提示1","思路提示2"]}`；`tests` 至少 2 组、每组 `[输入字符串, 期望输出字符串]`，`hints` 至少 2 条。
  - 编程题不要依赖第三方库，纯标准库、可用 `input()` 交互式或函数形式，但输入输出必须在 spec 里说清楚；难度控制在初学者可完成。
- **oral**（面试口述）：`stem` 为面试官提问（如「面试官问：……」），`answer` 为 2~4 句回答摘要，`spec`：`{"structure":["回答结构1","回答结构2","回答结构3"],"points":["关键得分点1","关键得分点2","关键得分点3"]}`（各至少 3 条）；可选 `code` 辅助说明。

## 4. 内容质量红线（重要）

1. **禁止凑数**：不允许同一道题换变量名/数字/选项顺序重复出现；不允许模板化批量套写。50 道题应覆盖该分片的所有指定知识点，同一知识点内的题也要角度不同（概念、读代码、找错、写代码、场景取舍）。
2. **禁止无信息量的题干**：每题题干必须能独立看懂，读代码题必须说明这段代码在干什么。
3. **答案与解析必须自洽**：写完核对 answer 与 options 下标、代码输出是否正确（自己推演一遍）；解析要讲清干扰项错在哪。
4. **选项不要泄题**：不要出现「以上都对」「A 和 B 都对」这类取巧选项；正确选项不要明显比其它选项长一截。
5. **结合项目**：至少 40% 的题把场景落到 `Inventory_Manager_test`（商品新增/查询/搜索/校验/库存修改、订单、JSON 读写、模块拆分、自定义异常、pytest）或真实后端接口开发上；但知识点本身要讲准确、通用。
6. **难度梯度**：每个分片内从基础概念过渡到综合应用；编程题由易到难。
7. **语言**：简体中文；术语保留英文原文（如 `dict`、`KeyError`、`git rebase`、`409 Conflict`）。
8. 题目涉及版本时用现代主流版本（Python 3.10+、Git 2.x、HTTP/1.1 与 HTTP/2、requests 2.x）。

## 5. 完成标准

- 题量、ID 连续、题型配额与分片分配完全一致；
- `python scripts/lint_part.py data/part-xxx.js` 输出 `[PASS] 本分片通过`；
- 自检：随机抽 6 道题独立做一遍，确认答案、解析、代码输出无误。
