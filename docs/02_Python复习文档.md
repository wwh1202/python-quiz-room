# Python 复习文档（12 月闭卷背诵、默写与刷题）

> 复习规则：**先闭卷写，再对照订正。**每个知识点必须达到“能说定义、能写模板、能解释执行流程、能做变式题”。

# 第一章 必背知识清单

## 1.1 基础语法
- 变量是绑定到对象的名称；`=` 赋值，`==` 比较值，`is` 判断对象身份。
- `input()` 返回字符串；数字输入需要转换并处理 `ValueError`。
- 判断 None 常写 `value is None`。
- `float` 是二进制浮点近似表示；金额优先整数分或 `Decimal`。

## 1.2 容器
- list：有序、可变、允许重复。
- tuple：有序、不可变、允许重复。
- dict：键值映射，键唯一。
- set：元素不重复，适合去重和成员判断。
- 浅拷贝复制外层；深拷贝递归复制嵌套对象。

## 1.3 函数
- 形参在函数定义中；实参在函数调用中。
- `return` 把结果交给调用者；`print` 只输出。
- `*args` 接收额外位置参数；`**kwargs` 接收额外关键字参数。
- 避免可变默认参数，使用 `None` 再创建新容器。
- 类型注解说明预期类型；不等于自动运行时校验。

## 1.4 工程基础
- 模块是 `.py` 文件；包用于组织模块。
- venv 隔离项目依赖；`requirements.txt` 记录依赖。
- `try/except/else/finally` 各有职责；自定义异常通常继承 `Exception`。
- `with open` 自动关闭文件。
- `json.load/loads` 读取文件对象/字符串；`dump/dumps` 写文件对象/返回 JSON 字符串。
- 修改内存不等于写盘；调用保存函数才持久化。

## 1.5 数据与接口
- 清洗流程：去空白、处理缺失、类型转换、去重、业务校验、保存。
- requests：`params` 查询参数、`json` JSON 请求体、`data` 表单数据、`headers` 请求头、`timeout` 超时。
- `raise_for_status()` 对 4xx/5xx 响应抛出 HTTPError。
- pytest 用 `assert` 验证预期；`pytest.raises` 验证异常。

# 第二章 必背代码模板

## 2.1 函数与类型注解

```python
# 定义商品查询函数，参数和返回值都添加类型注解
def get_product(product_id: int) -> dict | None:
    # 模拟查询结果为空
    product = None

    # 把查询结果返回给调用方
    return product
```

## 2.2 异常处理

```python
try:
    # 尝试执行可能出错的转换
    quantity = int("5")
except ValueError as error:
    # 转换失败时处理
    print(error)
else:
    # 转换成功时执行
    print(quantity)
finally:
    # 无论是否异常都会执行
    print("结束")
```

## 2.3 JSON 读写

```python
# 导入 JSON 标准库
import json

# 定义 JSON 读取函数
def load_json(file_path):
    # 以读取模式和 UTF-8 编码打开文件
    with open(file_path, "r", encoding="utf-8") as file:
        # 将 JSON 文本解析为 Python 数据
        data = json.load(file)

    # 返回 Python 数据
    return data

# 定义 JSON 保存函数
def save_json(file_path, data):
    # 以覆盖写模式打开文件
    with open(file_path, "w", encoding="utf-8") as file:
        # 将 Python 数据写入 JSON 文件
        json.dump(data, file, ensure_ascii=False, indent=4)
```

## 2.4 requests GET

```python
# 导入 requests 库
import requests

try:
    # 发送 GET 请求，附带查询参数并设置超时
    response = requests.get(url, params={"page": 1}, timeout=10)

    # 对错误状态码抛出异常
    response.raise_for_status()

    # 解析 JSON 响应
    data = response.json()
except requests.Timeout:
    # 处理超时
    print("timeout")
except requests.HTTPError as error:
    # 处理 HTTP 错误状态码
    print(error)
except requests.ConnectionError:
    # 处理连接错误
    print("connection error")
except requests.RequestException as error:
    # 最后处理其他请求异常
    print(error)
```

## 2.5 pytest

```python
# 导入 pytest
import pytest

# 导入待测试函数
from product_manager import validate_price

# 测试合法价格
def test_valid_price():
    # 断言合法价格返回 True
    assert validate_price(10) is True

# 测试负价格会抛出 ValueError
def test_negative_price():
    # 声明预期异常
    with pytest.raises(ValueError):
        # 调用待测函数
        validate_price(-1)
```

# 第三章 高频区别默写

| 对比 | 必须说清楚 |
|---|---|
| `=` / `==` | 赋值 / 比较值 |
| `==` / `is` | 值相等 / 对象身份 |
| `append` / `extend` | 添加一个对象 / 逐项扩展 |
| `remove` / `pop` | 按值删除 / 按索引删除并返回 |
| list / tuple | 可变 / 不可变 |
| `dict[key]` / `dict.get(key)` | 缺键通常抛 KeyError / 可提供默认值 |
| `print` / `return` | 输出 / 返回 |
| `load` / `loads` | 文件对象 / 字符串 |
| `dump` / `dumps` | 写文件对象 / 返回 JSON 字符串 |
| `w` / `a` | 覆盖 / 追加 |
| `rb` / `wb` | 二进制读取 / 二进制写入 |
| `params` / `json` | 查询参数 / JSON 请求体 |
| 浅拷贝 / 深拷贝 | 外层复制 / 递归复制嵌套对象 |

# 第四章 每日闭卷刷题

1. 写函数，传入商品列表和关键字，返回名称包含关键字的商品。
2. 写函数，检查商品必填字段是否齐全。
3. 写函数，库存不足时抛出自定义异常。
4. 写 JSON 读取函数，处理文件不存在和格式错误。
5. 写 JSON 保存函数，说明为什么 `"w"` 会覆盖文件。
6. 给订单生成 ISO 8601 时间戳。
7. 写数据清洗函数：名称去空白、价格转 Decimal、库存转 int。
8. 写 requests GET，包含 params、timeout、状态检查和异常处理。
9. 写 pytest 正常用例和异常用例。
10. 解释 JSON 并发写入的丢失更新风险。

# 第五章 Python 面试题（12 月范围）

## 基础与数据类型
1. Python 是动态类型语言是什么意思？
2. `=`、`==`、`is` 有什么区别？
3. list、tuple、dict、set 有什么区别？
4. 可变对象和不可变对象分别有哪些？
5. 为什么金额不推荐用 float？

## 函数与面向对象
6. 参数和返回值分别是什么？
7. `print` 和 `return` 有什么区别？
8. `*args` 和 `**kwargs` 有什么区别？
9. 什么是可变默认参数问题？
10. 类型注解有什么作用？
11. 类和对象有什么区别？`self` 是什么？
12. `__init__` 的作用是什么？
13. 类属性和实例属性有什么区别？
14. property 有什么作用？
15. 继承和 `super()` 有什么作用？
16. 浅拷贝和深拷贝有什么区别？

## 工程、文件与测试
17. 模块和包有什么区别？
18. 为什么使用虚拟环境？
19. `try/except/else/finally` 分别做什么？
20. `json.load` 和 `json.loads` 有什么区别？
21. 为什么修改内存数据后还要调用保存函数？
22. JSON 并发写入可能出现什么问题？
23. pytest 如何运行？如何测试异常？

## 数据处理与 requests
24. 数据清洗通常有哪些步骤？
25. `errors="coerce"` 有什么作用？
26. `params`、`json`、`data`、`headers` 有什么区别？
27. 为什么请求要设置 timeout？
28. `raise_for_status()` 做什么？
29. requests 的异常类为什么要按从具体到一般的顺序捕获？

# 第六章 自我验收标准

- [ ] 不看资料写出函数、循环、字典遍历。
- [ ] 不看资料写出类型注解和自定义异常。
- [ ] 不看资料写出 JSON 读写函数。
- [ ] 能解释 JSON 内存修改和磁盘保存的区别。
- [ ] 能写出 venv 创建、激活、依赖安装命令。
- [ ] 能完成 CSV 清洗五个基本操作。
- [ ] 能写 requests GET/POST 并处理错误。
- [ ] 能写 pytest 正常测试和异常测试。
- [ ] 能口头回答本篇 29 道面试题中的至少 24 道；答不出就加入错题本。
