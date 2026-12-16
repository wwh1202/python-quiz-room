# Python 学习文档（12 月修订版：基础、工程、数据处理与测试）

> **本篇学习目标：**能独立写函数、处理商品数据、读写 JSON/CSV、调用 HTTP API、写基础 pytest 测试。
>
> **标记说明：**
> - **【必背】**需要闭卷说出定义或语法。
> - **【必写】**需要从空白文件写出来并运行。
> - **【理解】**先会复述，再通过例子理解执行过程。
> - **【面试】**与本节知识直接关联的面试题。
> - **【刷题】**完成本节末尾练习，不看答案先做。

# 第一章 Python 程序基础

## 1.1 变量、赋值和对象

**【必背】**变量是绑定到对象的名称；`=` 是赋值，不是数学等号。

```python
# 把字符串对象绑定给变量 name
name = "机械键盘"

# 把整数对象绑定给变量 stock
stock = 50

# 同时给两个变量赋值
price, quantity = 299, 2

# 交换两个变量当前绑定的值
price, quantity = quantity, price
```

**【理解】**执行 `name = "机械键盘"` 后，后续代码可以通过 `name` 访问这个字符串对象。变量名不是装着数据的盒子，而是对象的引用名称。

## 1.2 基本数据类型

**【必背】**

| 类型 | 示例 | 常见用途 |
|---|---|---|
| `int` | `10` | 整数、数量 |
| `float` | `3.14` | 一般近似小数 |
| `str` | `"鼠标"` | 文本 |
| `bool` | `True` | 条件判断 |
| `NoneType` | `None` | 暂无结果 |
| `list` | `[1, 2]` | 有序、可变 |
| `tuple` | `(1, 2)` | 有序、不可变 |
| `dict` | `{"name": "鼠标"}` | 键值映射 |
| `set` | `{1, 2}` | 不重复元素 |

```python
# 定义不同类型的数据
product_name = "无线鼠标"
stock = 5
price = 59.0
is_active = True
found_product = None

# 查看变量的数据类型
print(type(product_name))
print(type(stock))
```

**注意：**金额不建议用 `float` 做精确计算。项目中可用整数分或 `Decimal`。

```python
# 从 decimal 模块导入 Decimal，避免用二进制浮点数表示金额
from decimal import Decimal

# 使用字符串构造 Decimal，表示精确的十进制金额
price = Decimal("59.00")

# 计算两件商品的总价
total = price * 2

# 输出计算结果
print(total)
```

## 1.3 类型转换与输入输出

**【必背】**`input()` 的返回值始终是字符串；需要整数时用 `int()` 转换，并处理 `ValueError`。

```python
# 接收用户输入的购买数量，结果类型是 str
raw_quantity = input("请输入购买数量：")

try:
    # 把字符串转换为整数
    quantity = int(raw_quantity)
except ValueError:
    # 输入内容无法转换为整数时执行
    print("请输入有效整数")
else:
    # 转换成功时执行
    print("购买数量：", quantity)
```

## 1.4 运算符

**【必背】**
- 算术：`+ - * / // % **`
- 比较：`== != > < >= <=`
- 逻辑：`and or not`
- 成员：`in`、`not in`
- 身份：`is`、`is not`
- 赋值：`+=`、`-=` 等。

`==` 比较值是否相等；`is` 判断是否为同一个对象。判断空值通常写 `value is None`。

### 本章刷题

1. 创建商品名称、价格、库存三个变量，打印它们的类型。
2. 用 `input()` 接收数量，转换为整数；输入非法时提示用户。
3. 使用 `Decimal` 计算单价 `19.90` 的 3 件商品总价。

### 本章面试题

1. Python 中变量是什么？`=` 和 `==` 有什么区别？
2. `==` 和 `is` 有什么区别？为什么判断 `None` 常用 `is None`？

# 第二章 条件判断与循环

## 2.1 条件判断

**【必背】**`if/elif/else` 从上往下判断，命中一个分支后跳过其余分支。

```python
# 设置当前库存和最低库存阈值
stock = 5
min_stock = 10

# 先判断库存是否为零
if stock == 0:
    print("商品缺货")
# 再判断是否达到低库存阈值
elif stock <= min_stock:
    print("库存预警")
# 以上条件都不满足时执行
else:
    print("库存正常")
```

## 2.2 for、while 与 range

**【必背】**
- `for`：遍历可迭代对象。
- `while`：条件为真时重复执行。
- `break`：结束当前循环。
- `continue`：跳过本轮剩余语句。
- `range(start, stop, step)`：不包含 `stop`。

```python
# 创建商品名称列表
products = ["键盘", "鼠标", "显示器"]

# 逐个遍历商品名称
for product in products:
    print(product)

# 从 0 遍历到 4，不包含 5
for number in range(5):
    print(number)

# 创建一个库存变量用于演示 while
stock = 3

# 只要库存大于 0 就持续扣减
while stock > 0:
    stock -= 1
    print("剩余库存：", stock)
```

## 2.3 遍历字典和列表

```python
# 创建包含两个商品字典的列表
products = [
    {"name": "键盘", "stock": 50},
    {"name": "鼠标", "stock": 5}
]

# 逐个获取商品字典
for product in products:
    # 读取当前商品的名称和库存
    print(product["name"], product["stock"])
```

### 本章刷题

1. 遍历商品列表，只打印库存小于等于最低库存的商品。
2. 使用 `range()` 打印 1 到 10 的偶数。
3. 使用 `while` 模拟库存从 3 扣减到 0，不能扣成负数。

### 本章面试题

1. `for` 和 `while` 的适用场景有什么不同？
2. `break` 和 `continue` 的区别是什么？

# 第三章 字符串与文本清洗

## 3.1 字符串索引、切片与不可变性

**【必背】**字符串是不可变对象；`replace()`、`strip()` 等方法返回新字符串，不会原地修改原字符串。

```python
# 创建包含前后空格的原始商品名称
raw_name = "  无线鼠标  "

# 去掉字符串两端的空白，生成新字符串
clean_name = raw_name.strip()

# 输出清洗前后的内容
print(raw_name)
print(clean_name)

# 读取第一个字符
first_char = clean_name[0]

# 获取从索引 0 到 2 的切片，不包含索引 2
short_name = clean_name[:2]
```

## 3.2 常用方法

**【必背】**`strip`、`lower`、`upper`、`replace`、`split`、`join`、`find`、`startswith`、`endswith`、`isdigit`。

```python
# 准备一段逗号分隔的原始文本
raw_text = " 键盘, 鼠标, 显示器 "

# 去掉整体文本两端空白
raw_text = raw_text.strip()

# 按逗号切分成列表
items = raw_text.split(",")

# 逐个清洗列表中的商品名称
clean_items = []
for item in items:
    clean_items.append(item.strip())

# 用顿号把清洗后的名称重新连接
result = "、".join(clean_items)

# 输出清洗结果
print(result)
```

### 本章刷题

1. 清洗 `"  罗技 鼠标  "`，去掉两端空格。
2. 将 `"键盘, 鼠标, 显示器"` 切分成列表，并清洗每个元素。
3. 判断用户输入的商品编号是否只包含数字。

### 本章面试题

1. 为什么说字符串不可变？`replace()` 是否会直接修改原字符串？
2. `split()` 和 `join()` 分别做什么？

# 第四章 list、tuple、dict、set

## 4.1 四种容器的区别

**【必背】**

| 容器 | 是否有序 | 是否可变 | 是否允许重复 | 主要用途 |
|---|---|---|---|---|
| list | 有序 | 可变 | 允许 | 商品列表 |
| tuple | 有序 | 不可变 | 允许 | 固定结构数据 |
| dict | 保持插入顺序 | 可变 | 键唯一 | 商品字段映射 |
| set | 不承诺业务排序 | 可变 | 不允许 | 去重、集合运算 |

## 4.2 列表 list

```python
# 创建商品列表
products = ["键盘", "鼠标"]

# 在列表末尾添加一个商品
products.append("显示器")

# 在索引 0 的位置插入一个商品
products.insert(0, "耳机")

# 按值删除鼠标
products.remove("鼠标")

# 删除并返回最后一个元素
last_product = products.pop()
```

## 4.3 字典 dict

```python
# 创建一个商品字典
product = {"name": "键盘", "price": 299, "stock": 50}

# 读取商品名称
name = product["name"]

# 安全读取库存，键不存在时返回 0
stock = product.get("stock", 0)

# 修改商品价格
product["price"] = 289

# 新增品牌字段
product["brand"] = "罗技"

# 删除品牌字段
del product["brand"]

# 遍历所有字段和值
for key, value in product.items():
    print(key, value)
```

## 4.4 嵌套数据

```python
# 创建 JSON 常见结构：外层字典，内部是商品列表
data = {
    "products": [
        {"id": 1, "name": "键盘", "stock": 50},
        {"id": 2, "name": "鼠标", "stock": 5}
    ]
}

# 访问第一个商品的名称
first_name = data["products"][0]["name"]

# 输出商品名称
print(first_name)
```

## 4.5 浅拷贝与深拷贝

**【必背】**浅拷贝只复制外层容器，内部嵌套对象仍可能共享；深拷贝递归复制嵌套对象。

```python
# 导入 copy 模块
import copy

# 创建带嵌套列表的原始字典
original = {"name": "键盘", "tags": ["办公", "数码"]}

# 创建浅拷贝
shallow = copy.copy(original)

# 创建深拷贝
deep = copy.deepcopy(original)

# 修改原始对象内部的嵌套列表
original["tags"].append("配件")

# 浅拷贝的嵌套列表也会看到变化
print(shallow["tags"])

# 深拷贝中的嵌套列表保持原样
print(deep["tags"])
```

### 本章刷题

1. 从商品字典中安全读取 `min_stock`，不存在时默认 0。
2. 遍历商品列表，找出名称包含“鼠标”的商品。
3. 使用 set 对 `["键盘", "鼠标", "键盘"]` 去重。
4. 解释并运行浅拷贝与深拷贝示例。

### 本章面试题

1. list、tuple、dict、set 有什么区别？
2. `append()` 和 `extend()` 有什么区别？
3. 浅拷贝和深拷贝有什么区别？

# 第五章 函数、参数、返回值与类型注解

## 5.1 函数模板

**【必背】【必写】**

```python
# 定义一个计算商品总价的函数，接收单价和数量
def calculate_total(price, quantity):
    # 计算商品总金额
    total = price * quantity

    # 把计算结果返回给调用方
    return total

# 调用函数并接收返回值
result = calculate_total(59, 2)

# 打印函数返回的结果
print(result)
```

**必须背清：**形参是定义函数时的参数名；实参是调用函数时传入的值；`return` 把结果交还给调用方；`print` 只负责输出。

## 5.2 参数类型

**【必背】**
- 位置参数：按位置传入。
- 关键字参数：按参数名传入。
- 默认参数：调用时可省略。
- `*args`：接收额外位置参数，形成 tuple。
- `**kwargs`：接收额外关键字参数，形成 dict。
- 仅限关键字参数：写在 `*` 后。

```python
# 定义商品展示函数，detail 是仅限关键字参数
def show_product(name, price=0, *, detail=False):
    # 根据 detail 决定是否展示详细信息
    if detail:
        print(name, price)
    else:
        print(name)

# 使用位置参数和关键字参数调用
show_product("鼠标", price=59, detail=True)
```

**不要这样写：**`def add_item(items=[])`。可变默认值会在多次调用之间共享。

```python
# 定义安全的列表收集函数，默认值使用 None
def add_item(item, items=None):
    # 如果调用方没有传入列表，就创建一个新列表
    if items is None:
        items = []

    # 把当前元素添加到列表
    items.append(item)

    # 返回更新后的列表
    return items
```

## 5.3 类型注解

**【必背】**类型注解用于说明参数和返回值的预期类型；它本身通常不负责运行时自动校验。FastAPI 会利用类型注解和 Pydantic 完成请求数据解析与校验。

```python
# 定义函数：name 预期为字符串，price 预期为浮点数，返回字典
def create_product(name: str, price: float) -> dict:
    # 创建商品字典
    product = {"name": name, "price": price}

    # 返回商品字典
    return product

# 调用函数并传入商品信息
result = create_product("鼠标", 59.0)
```

```python
# 定义一个商品字典的类型示意，键是字符串，值是字符串或整数
product: dict[str, str | int] = {"name": "鼠标", "stock": 5}

# 输出商品数据
print(product)
```

> Python 3.9 支持 `dict[str, int]`；`str | int` 这种联合类型语法需要 Python 3.10+。如果项目仍使用 Python 3.9，使用 `Union[str, int]`。

## 5.4 作用域

**【必背】**局部变量在函数内部；全局变量在模块层级；优先通过参数传入数据、通过返回值交还结果，减少隐式全局状态。

### 本章刷题

1. 写 `is_low_stock(stock, min_stock)`，库存小于等于阈值返回 True。
2. 写 `get_product_by_id(products, product_id)`，找到返回商品字典，找不到返回 None。
3. 给函数添加参数和返回值类型注解。
4. 写一个使用 `*args` 求和的函数和一个使用 `**kwargs` 打印配置的函数。

### 本章面试题

1. `print` 和 `return` 有什么区别？
2. `*args` 和 `**kwargs` 分别接收什么？
3. 什么是可变默认参数问题？如何避免？
4. 类型注解有什么作用？它是否自动进行运行时校验？

# 第六章 模块、包、虚拟环境与依赖

## 6.1 模块和包

**【必背】**模块通常是一个 `.py` 文件；包通常是用于组织模块的目录，常见项目会放置 `__init__.py`。

```python
# 从标准库 json 模块导入 load 函数
from json import load

# 从项目工具模块导入 load_json 函数
from Inventory_Manager_test.utils.file_handler import load_json
```

## 6.2 程序入口

```python
# 定义程序主函数
def main():
    # 输出程序启动提示
    print("库存管理系统启动")

# 只有直接作为程序入口运行时才执行 main
if __name__ == "__main__":
    # 调用主函数
    main()
```

从项目工作区运行：

```powershell
# 切换到包含 Inventory_Manager_test 文件夹的工作区
cd D:\WWH\桌面\python-work

# 以模块方式启动项目
python -m Inventory_Manager_test.main
```

## 6.3 venv 与 requirements.txt

**【必背】**虚拟环境用于隔离不同项目的 Python 依赖；`requirements.txt` 用于记录项目依赖。

```powershell
# 在项目目录创建虚拟环境
python -m venv .venv

# Windows PowerShell 激活虚拟环境
.\.venv\Scripts\Activate.ps1

# 安装 requests 和 pytest
python -m pip install requests pytest

# 把当前环境依赖写入 requirements.txt
python -m pip freeze > requirements.txt

# 在另一台机器安装项目依赖
python -m pip install -r requirements.txt
```

`.gitignore` 至少加入：

```gitignore
# 忽略 Python 虚拟环境目录
.venv/

# 忽略 Python 字节码缓存目录
__pycache__/

# 忽略环境变量和密钥文件
.env

# 忽略 pytest 缓存目录
.pytest_cache/
```

### 本章刷题

1. 解释模块和包的区别。
2. 在项目中创建 `.venv`，激活并安装 requests。
3. 生成 `requirements.txt`，再尝试根据它安装依赖。
4. 写出从工作区用 `python -m` 启动项目的命令。

### 本章面试题

1. 为什么 Python 项目要使用虚拟环境？
2. `requirements.txt` 有什么作用？
3. `if __name__ == "__main__"` 是做什么的？

# 第七章 异常处理与自定义异常

## 7.1 try/except/else/finally

**【必背】**
- `try`：放可能发生异常的语句。
- `except`：捕获并处理指定异常。
- `else`：try 中没有异常时执行。
- `finally`：无论是否发生异常都会执行，常用于清理。
- `raise`：主动抛出异常。

```python
try:
    # 尝试把用户输入转换为整数
    quantity = int("abc")
except ValueError as error:
    # 捕获字符串无法转换为整数的异常
    print("数量格式错误：", error)
else:
    # try 中没有异常时执行
    print("转换成功：", quantity)
finally:
    # 无论是否异常都会执行
    print("本次转换结束")
```

## 7.2 自定义异常与继承

**【必背】**自定义异常通常继承 `Exception`，业务代码通过 `raise` 抛出。

```python
# 定义商品不存在异常，继承 Python 内置 Exception
class ProductNotFoundError(Exception):
    # 当前不需要额外逻辑，使用 pass 保留类定义
    pass

# 定义查询商品的函数
def find_product(product_id):
    # 模拟没有找到商品
    if product_id != 1:
        # 主动抛出自定义异常
        raise ProductNotFoundError("商品不存在")

    # 找到商品时返回商品数据
    return {"id": 1, "name": "键盘"}

try:
    # 尝试查询 ID 为 2 的商品
    product = find_product(2)
except ProductNotFoundError as error:
    # 只处理商品不存在这一业务异常
    print(error)
```

### 本章刷题

1. 捕获 `int("abc")` 的 ValueError。
2. 自定义 `InsufficientStockError`，库存不足时抛出。
3. 写一个函数，商品不存在时抛出 `ProductNotFoundError`。

### 本章面试题

1. `try/except/else/finally` 分别什么时候执行？
2. 为什么要自定义异常？自定义异常一般继承谁？
3. 为什么不能用一个宽泛的 `except Exception` 把所有错误都吞掉？

# 第八章 文件、路径、JSON 与时间

## 8.1 文件读写

**【必背】**使用 `with open(...)` 管理文件，代码块结束后文件会自动关闭。

常见模式：`r` 读取、`w` 覆盖写、`a` 追加写、`rb` 二进制读取、`wb` 二进制写入。**不存在单独的 `"b"` 文件模式。**

```python
# 以 UTF-8 编码打开文本文件进行读取
with open("notes.txt", "r", encoding="utf-8") as file:
    # 读取文件全部文本
    content = file.read()

# 输出读取到的文本
print(content)
```

## 8.2 pathlib 路径

```python
# 从 pathlib 导入 Path 类
from pathlib import Path

# 获取当前 Python 文件所在目录
project_dir = Path(__file__).resolve().parent

# 拼接数据文件路径
data_file = project_dir / "data" / "products.json"

# 检查目标文件是否存在
print(data_file.exists())
```

## 8.3 JSON 读写与异常处理

**【必背】**
- `json.load(file)`：从文件对象读取 JSON。
- `json.loads(text)`：从字符串解析 JSON。
- `json.dump(data, file)`：把 Python 数据写入文件对象。
- `json.dumps(data)`：把 Python 数据转换为 JSON 字符串。
- JSON 对象的键必须是字符串。Python 字典整数键写入 JSON 后，读回来会成为字符串键。

```python
# 导入 JSON 标准库
import json

# 定义 JSON 读取函数
def load_json(file_path):
    try:
        # 使用 UTF-8 编码打开 JSON 文件
        with open(file_path, "r", encoding="utf-8") as file:
            # 把 JSON 文本解析为 Python 数据
            data = json.load(file)

        # 返回解析后的数据
        return data
    except FileNotFoundError:
        # 文件不存在时返回空的商品数据结构
        return {"products": []}
    except json.JSONDecodeError as error:
        # JSON 内容格式错误时抛出明确异常
        raise ValueError("JSON 文件格式错误") from error

# 定义 JSON 保存函数
def save_json(file_path, data):
    # 以 UTF-8 编码和覆盖写模式打开文件
    with open(file_path, "w", encoding="utf-8") as file:
        # 将 Python 数据写入 JSON，保留中文并缩进
        json.dump(data, file, ensure_ascii=False, indent=4)
```

**【理解】**`load_json` 把磁盘文件读到内存；修改 `data` 只改变内存对象；调用 `save_json` 才把新数据写回磁盘。并发写同一个 JSON 文件可能发生丢失更新，真实服务应使用数据库事务和并发控制。

## 8.4 原子写入概念

生产代码可以先写入临时文件，成功后再替换目标文件，降低写到一半程序中断造成文件损坏的风险。但原子替换不等于解决多进程并发更新；并发仍需锁或数据库。

## 8.5 datetime

```python
# 从 datetime 模块导入 datetime 类
from datetime import datetime, timezone

# 获取当前 UTC 时间
created_at = datetime.now(timezone.utc)

# 把时间转换成 ISO 8601 字符串
created_at_text = created_at.isoformat()

# 输出订单创建时间
print(created_at_text)
```

### 本章刷题

1. 写出 JSON 文件读取和保存函数。
2. 分别处理文件不存在和 JSON 格式错误。
3. 说明修改字典后为什么还要调用 `save_json()`。
4. 给订单添加 UTC 创建时间，并保存为 ISO 8601 字符串。
5. 解释为什么多个请求同时写 JSON 文件可能丢失数据。

### 本章面试题

1. `json.load` 和 `json.loads` 有什么区别？
2. `json.dump` 和 `json.dumps` 有什么区别？
3. `"w"` 和 `"a"` 有什么区别？为什么不能用 `"b"`？
4. 为什么并发写 JSON 文件不适合正式业务？
5. 如何处理 JSON 文件不存在或格式损坏？

# 第九章 面向对象 OOP

## 9.1 类、对象、self、__init__

**【必背】**类是对象的模板；对象是类创建出来的实例；`self` 指向当前实例；`__init__` 在实例创建后初始化实例属性。

```python
# 定义商品类
class Product:
    # 定义初始化方法，接收商品名称和价格
    def __init__(self, name, price):
        # 把传入的名称保存到当前对象的实例属性
        self.name = name

        # 把传入的价格保存到当前对象的实例属性
        self.price = price

    # 定义商品展示方法
    def show(self):
        # 输出当前对象的商品名称和价格
        print(self.name, self.price)

# 创建一个 Product 实例
product = Product("机械键盘", 299)

# 调用实例方法
product.show()
```

## 9.2 类属性与实例属性

```python
# 定义商品类
class Product:
    # 类属性：所有实例默认共享该类别名称
    category = "电脑配件"

    # 初始化每个商品实例
    def __init__(self, name):
        # 实例属性：每个对象可以有不同名称
        self.name = name

# 创建两个不同商品实例
keyboard = Product("键盘")
mouse = Product("鼠标")

# 输出类属性和实例属性
print(keyboard.category, keyboard.name)
print(mouse.category, mouse.name)
```

## 9.3 property、继承与 __str__

```python
# 定义基础商品类
class Product:
    # 初始化商品名称
    def __init__(self, name):
        # 使用下划线表示内部存储属性
        self._name = name

    # 通过 property 把方法包装成属性读取
    @property
    def name(self):
        # 返回内部保存的名称
        return self._name

    # 定义属性赋值时执行的 setter
    @name.setter
    def name(self, new_name):
        # 检查新名称不能为空
        if not new_name:
            raise ValueError("商品名称不能为空")

        # 保存合法的新名称
        self._name = new_name

    # 定义对象转字符串时的展示内容
    def __str__(self):
        # 返回商品对象的可读描述
        return f"商品名称：{self._name}"

# 定义子类，继承 Product
class DigitalProduct(Product):
    # 初始化子类特有的保修月数
    def __init__(self, name, warranty_months):
        # 调用父类初始化方法，复用名称初始化
        super().__init__(name)

        # 保存子类自己的实例属性
        self.warranty_months = warranty_months

# 创建子类对象
product = DigitalProduct("无线鼠标", 12)

# 读取 property 属性
print(product.name)

# 通过 setter 修改属性
product.name = "蓝牙鼠标"

# 输出 __str__ 返回的字符串
print(product)
```

### 本章刷题

1. 写 `Product` 类，包含 name、price、stock 三个实例属性。
2. 增加 `show()` 方法，展示商品信息。
3. 增加 `@property` 和 setter，禁止商品名称为空。
4. 写 `DigitalProduct(Product)`，增加保修期字段。
5. 实现 `__str__()`。

### 本章面试题

1. 类和对象有什么区别？`self` 是什么？
2. `__init__` 是什么时候调用的？
3. 类属性和实例属性有什么区别？
4. `property` 相比直接写 get/set 有什么好处？
5. 继承解决什么问题？`super()` 做什么？
6. `__str__` 有什么作用？

# 第十章 数据清洗、CSV 与 pandas 基础

## 10.1 数据清洗流程

**【必背】**原始数据 → 去空白 → 处理缺失值 → 类型转换 → 去重 → 业务规则校验 → 保存清洗结果。

```python
# 定义原始商品数据
raw_product = {"name": " 鼠标 ", "price": "59.00", "stock": "5"}

# 清洗商品名称两端的空白
name = raw_product["name"].strip()

# 把价格文本转换为 Decimal，保证金额精度
price = Decimal(raw_product["price"])

# 把库存文本转换为整数
stock = int(raw_product["stock"])

# 检查商品名称不能为空
if not name:
    raise ValueError("商品名称不能为空")

# 检查价格不能为负数
if price < 0:
    raise ValueError("价格不能为负数")

# 检查库存不能为负数
if stock < 0:
    raise ValueError("库存不能为负数")

# 输出清洗后的商品数据
clean_product = {"name": name, "price": str(price), "stock": stock}
print(clean_product)
```

## 10.2 CSV 标准库

```python
# 导入 csv 模块
import csv

# 以 UTF-8 编码打开 CSV 文件并创建字典读取器
with open("products.csv", "r", encoding="utf-8-sig", newline="") as file:
    # 将每一行转换成以列名为键的字典
    reader = csv.DictReader(file)

    # 遍历每一行商品数据
    for row in reader:
        # 输出当前行的商品名称
        print(row["name"])
```

## 10.3 pandas 必会五个操作

**【必背】**`read_csv`、`to_numeric`、`dropna`、`drop_duplicates`、`to_csv`。本月只要求基础清洗，不把 pandas 学成主线。

```python
# 导入 pandas 库
import pandas as pd

# 读取 CSV 文件
df = pd.read_csv("products.csv")

# 把 price 列转换成数值，无法转换的内容变成缺失值
df["price"] = pd.to_numeric(df["price"], errors="coerce")

# 删除关键字段缺失的行
df = df.dropna(subset=["name", "price"])

# 按商品名称去重，保留第一条
df = df.drop_duplicates(subset=["name"], keep="first")

# 将清洗后的数据保存到新 CSV 文件，不保存 DataFrame 索引
df.to_csv("products_clean.csv", index=False, encoding="utf-8-sig")
```

**注意：**`errors="coerce"` 会把无法转换的值变成缺失值，必须继续检查并处理，不能直接当作正常数据。

### 本章刷题

1. 清洗带空格的商品名称。
2. 把价格字符串转成 Decimal，把库存字符串转成 int。
3. 设计规则：名称不能为空、价格和库存不能为负数。
4. 使用 CSV 标准库读取商品文件。
5. 使用 pandas 完成五个必会操作。

### 本章面试题

1. 数据清洗通常有哪些步骤？
2. 缺失值、重复值和异常值分别怎么处理？
3. `errors="coerce"` 有什么作用？使用后要注意什么？
4. CSV 文件读取后，为什么数字列可能仍然是字符串？

# 第十一章 requests：调用 HTTP API

## 11.1 GET 请求

**【必背】**`params` 放 URL 查询参数；`headers` 放请求头；`timeout` 设置超时；`raise_for_status()` 对 4xx/5xx 响应抛出 HTTPError；`.json()` 解析 JSON 响应。

```python
# 导入 requests 库
import requests

# 定义 API 地址
url = "https://httpbin.org/get"

# 定义要发送的查询参数
params = {"keyword": "鼠标", "page": 1}

try:
    # 发送 GET 请求，并设置查询参数和超时时间
    response = requests.get(url, params=params, timeout=10)

    # 如果响应状态码是 4xx 或 5xx，则抛出 HTTPError
    response.raise_for_status()

    # 将 JSON 响应解析为 Python 字典
    data = response.json()

    # 输出服务器返回的数据
    print(data)
except requests.Timeout:
    # 请求超过设定时间时执行
    print("请求超时")
except requests.HTTPError as error:
    # 服务器返回错误状态码时执行
    print("HTTP 状态错误：", error)
except requests.ConnectionError:
    # 网络连接失败时执行
    print("网络连接失败")
except requests.RequestException as error:
    # 处理其他 requests 请求异常，父类放在最后
    print("请求发生其他错误：", error)
```

## 11.2 POST JSON 请求

```python
# 导入 requests 库
import requests

# 定义创建商品的 API 地址
url = "https://httpbin.org/post"

# 准备需要发送的商品数据
product = {"name": "无线鼠标", "price": 59, "stock": 5}

# 设置请求头，声明发送 JSON 数据
headers = {"Accept": "application/json"}

try:
    # 发送 POST 请求，json 参数会把字典序列化为 JSON 请求体
    response = requests.post(url, json=product, headers=headers, timeout=10)

    # 检查 HTTP 状态码
    response.raise_for_status()

    # 解析服务器返回的 JSON 数据
    result = response.json()

    # 输出请求结果
    print(result)
except requests.RequestException as error:
    # 捕获 requests 请求相关异常
    print("接口调用失败：", error)
```

## 11.3 json 与 data 的区别

- `json=字典`：按 JSON 格式编码请求体，通常自动设置 `Content-Type: application/json`。
- `data=字典`：通常用于表单编码；具体行为取决于传入数据类型和请求头。

## 11.4 Session、文件下载与上传

```python
# 导入 requests 库
import requests

# 创建 Session 对象以复用连接和会话配置
session = requests.Session()

# 设置整个 Session 的默认请求头
session.headers.update({"User-Agent": "Inventory-Client/1.0"})

try:
    # 使用 Session 发送 GET 请求
    response = session.get("https://httpbin.org/get", timeout=10)

    # 检查响应状态
    response.raise_for_status()

    # 输出响应状态码
    print(response.status_code)
except requests.RequestException as error:
    # 处理会话请求异常
    print(error)
finally:
    # 关闭 Session，释放连接资源
    session.close()
```

### 本章刷题

1. 写 GET 请求，传入 `keyword` 和 `page`，设置 timeout。
2. 写 POST 请求，分别尝试 `json=` 和 `data=`。
3. 使用 `raise_for_status()` 检查状态码。
4. 按正确顺序捕获 Timeout、HTTPError、ConnectionError、RequestException。
5. 用 Session 连续调用两个接口。

### 本章面试题

1. 为什么 requests 请求应该设置 timeout？
2. `params`、`json`、`data`、`headers` 分别做什么？
3. `response.text` 和 `response.json()` 有什么区别？
4. `raise_for_status()` 做什么？
5. 为什么异常捕获时要把 RequestException 放在最后？

# 第十二章 pytest 自动化测试入门

## 12.1 测试是什么

**【必背】**测试用例用确定的输入验证程序是否产生预期结果。pytest 默认识别名称以 `test_` 开头的测试文件和函数。

## 12.2 最小测试示例

假设业务函数在 `product_manager.py` 中：

```python
# 定义商品价格校验函数
def validate_price(price):
    # 价格小于零时抛出异常
    if price < 0:
        raise ValueError("价格不能为负数")

    # 合法价格返回 True
    return True
```

测试文件：

```python
# 从 pytest 导入 pytest 模块，用于异常断言
import pytest

# 导入待测试的业务函数
from product_manager import validate_price

# 测试合法价格应当通过
def test_valid_price():
    # 断言函数返回 True
    assert validate_price(59) is True

# 测试负价格应当抛出 ValueError
def test_negative_price():
    # 声明执行代码时预期发生 ValueError
    with pytest.raises(ValueError):
        # 调用待测试函数
        validate_price(-1)
```

运行：

```powershell
# 运行当前目录下可发现的 pytest 测试
python -m pytest -q
```

### 本章刷题

1. 给商品新增逻辑写正常新增测试。
2. 给空名称写异常测试。
3. 给负价格写异常测试。
4. 给重复商品写异常测试。
5. 给库存不足下单写异常测试。

### 本章面试题

1. pytest 是什么？如何运行测试？
2. `assert` 的作用是什么？
3. 如何测试一个函数应该抛出异常？
4. 为什么新增商品不仅要测试正常情况，还要测试非法输入？

# 第十三章 本月综合项目练习

## 13.1 商品新增流程

**【必背流程】**读取数据 → 检查必填字段 → 校验类型和范围 → 检查重复 → 生成 ID → 加入列表 → 保存文件 → 返回结果。

```python
# 定义新增商品函数，接收新商品字典
def add_product(new_product):
    # 读取当前 JSON 数据
    data = load_json("Inventory_Manager_test/data/products.json")

    # 定义商品必须包含的字段
    required_fields = ["name", "price", "stock", "category", "brand", "min_stock"]

    # 默认认为字段完整
    is_valid = True

    # 逐个检查必填字段
    for key in required_fields:
        # 如果缺少任意一个字段
        if key not in new_product:
            # 标记校验失败
            is_valid = False
            # 不再继续检查
            break

    # 字段不完整时抛出异常
    if not is_valid:
        raise ValueError("商品信息不完整")

    # 检查商品名称是否为空
    if not new_product["name"].strip():
        raise ValueError("商品名称不能为空")

    # 检查价格是否为负数
    if Decimal(str(new_product["price"])) < 0:
        raise ValueError("价格不能为负数")

    # 检查库存是否为负数
    if int(new_product["stock"]) < 0:
        raise ValueError("库存不能为负数")

    # 遍历现有商品
    for product in data["products"]:
        # 商品名称相同时拒绝重复新增
        if product["name"] == new_product["name"]:
            raise ValueError("商品名称已经存在")

    # 收集现有商品 ID
    existing_ids = []
    for product in data["products"]:
        existing_ids.append(product["id"])

    # 有商品时使用最大 ID 加一，否则从 1 开始
    if existing_ids:
        new_product["id"] = max(existing_ids) + 1
    else:
        new_product["id"] = 1

    # 把新商品添加到内存中的商品列表
    data["products"].append(new_product)

    # 把修改后的数据写回 JSON 文件
    save_json("Inventory_Manager_test/data/products.json", data)

    # 把新增商品返回给调用方
    return new_product
```

> 以上示例用于讲清楚执行顺序。真实项目还需要处理路径配置、数据类型规范化、重复 ID、写入失败、并发写入、订单关联和事务一致性。不要不经验证直接覆盖项目文件。

## 13.2 本月综合刷题

1. 实现 `search_products(keyword)`，按商品名称关键字搜索。
2. 实现 `get_product_by_id(product_id)`，找不到返回 None 或抛自定义异常，并保持项目风格一致。
3. 实现库存调整，禁止库存小于 0。
4. 实现低库存查询，规则 `stock <= min_stock`。
5. 实现订单创建：记录商品 ID、商品名称快照、成交单价快照、数量、下单时间。
6. 库存不足时拒绝订单，库存扣减成功后才保存订单。
7. 有历史订单的商品不能物理删除。
8. 为以上功能分别写正常和异常测试。

## 13.3 本章面试题

1. 讲解新增商品函数从调用到保存文件的完整执行流程。
2. 为什么修改内存中的字典后还要保存 JSON？
3. 为什么订单需要保存商品名称和价格快照？
4. 为什么低库存判断是 `stock <= min_stock`？
5. 为什么有历史订单的商品不应该直接物理删除？
6. JSON 文件并发写入可能有什么问题？为什么正式系统要使用数据库？
