# HTTP 学习文档（12 月修订版：报文、API、状态码与安全基础）

# 第一章 HTTP 是什么

## 1.1 定义与通信流程

**【必背】**HTTP 是应用层协议，规定客户端与服务器如何通过请求和响应交换数据。

流程：客户端构造请求 → 网络传输 → 服务器解析请求并执行业务 → 服务器返回响应 → 客户端根据状态码和响应内容处理结果。

HTTPS 是 HTTP 通信结合 TLS，提供传输加密、身份验证和完整性保护。

## 1.2 HTTP 与传输层

- HTTP/1.1 和 HTTP/2 通常运行在 TCP 之上。
- HTTP/3 使用 QUIC，QUIC 基于 UDP。
- 不要背成“所有 HTTP 版本都基于 TCP”。

# 第二章 URL 结构

示例：`https://api.example.com:443/products/12?include=stock&page=1#detail`

- scheme：`https`
- host：`api.example.com`
- port：`443`
- path：`/products/12`
- query：`include=stock&page=1`
- fragment：`#detail`，通常由客户端处理，不作为 HTTP 请求目标发送给服务器。

# 第三章 HTTP 请求报文

**【必背】**请求报文通常包括：请求行、请求头、空行、可选请求体。

```http
POST /products HTTP/1.1
Host: api.example.com
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>

{"name": "无线鼠标", "price": 59, "stock": 5}
```

- 请求行：方法、请求目标、HTTP 版本。
- 请求头：描述主机、内容格式、认证、客户端偏好等。
- 空行：分隔请求头和请求体。
- 请求体：可选，常用于提交业务数据。

常见请求头：
- `Host`：目标主机。
- `Accept`：客户端希望接收的媒体类型。
- `Content-Type`：当前请求体的媒体类型。
- `Authorization`：认证凭证。
- `User-Agent`：客户端标识。
- `Cookie`：客户端发送的 Cookie。

# 第四章 HTTP 响应报文

**【必背】**响应报文通常包括：状态行、响应头、空行、可选响应体。

```http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /products/12

{"id": 12, "name": "无线鼠标"}
```

- 状态行：HTTP 版本、状态码、原因短语。
- 响应头：描述响应元信息。
- 空行：分隔响应头和响应体。
- 响应体：服务器返回的资源或结果，可为空。

# 第五章 HTTP 方法、安全性与幂等性

| 方法 | 常见用途 | 语义 |
|---|---|---|
| GET | 查询资源 | 安全，幂等 |
| POST | 创建资源或执行操作 | 通常不保证幂等 |
| PUT | 整体替换资源 | 幂等 |
| PATCH | 局部更新资源 | 是否幂等取决于具体操作设计 |
| DELETE | 删除资源 | 幂等语义，重复删除后资源仍不存在 |
| HEAD | 只获取响应头 | 安全，幂等 |
| OPTIONS | 查询通信选项 | 安全，幂等 |

**【必背】**
- 安全方法：按协议语义不应改变服务器资源状态。
- 幂等：相同请求执行一次或多次，预期最终效果相同。
- POST 通常不保证幂等；订单创建需要考虑重复提交。

# 第六章 状态码

## 6.1 2xx 成功
- 200 OK：请求成功。
- 201 Created：资源创建成功；常配合 `Location` 指向新资源。
- 202 Accepted：已接受处理，处理可能尚未完成。
- 204 No Content：成功，但没有响应体。

## 6.2 3xx 重定向/缓存
- 301 Moved Permanently：永久重定向。
- 302 Found：临时重定向。
- 304 Not Modified：资源未修改，可使用缓存副本。

## 6.3 4xx 客户端问题
- 400 Bad Request：请求格式或参数错误。
- 401 Unauthorized：缺少有效身份认证或认证失败。
- 403 Forbidden：服务器理解请求，但拒绝授权访问。
- 404 Not Found：资源不存在。
- 405 Method Not Allowed：方法不允许。
- 409 Conflict：与当前资源状态冲突。
- 422 Unprocessable Content：请求内容可解析，但语义/校验不通过。
- 429 Too Many Requests：请求过多。

## 6.4 5xx 服务端问题
- 500 Internal Server Error：服务器内部错误。
- 502 Bad Gateway：网关从上游收到无效响应。
- 503 Service Unavailable：服务暂时不可用。
- 504 Gateway Timeout：网关等待上游超时。

# 第七章 请求体格式与参数位置

## 7.1 常见媒体类型
- `application/json`：JSON。
- `application/x-www-form-urlencoded`：表单键值。
- `multipart/form-data`：表单和文件上传。
- `text/plain`：纯文本。
- `text/html`：HTML。

## 7.2 三种参数位置

- 路径参数：`GET /products/12`，定位具体资源。
- 查询参数：`GET /products?keyword=鼠标&page=1`，筛选、搜索、分页。
- 请求体：`POST /products` 中提交 JSON 等结构化数据。

# 第八章 REST API 设计

**【必背】**REST 是以资源为中心组织 Web API 的设计风格。常用名词表示资源，用 HTTP 方法表达操作。

| 业务 | 方法和路径 |
|---|---|
| 商品列表 | `GET /products` |
| 商品详情 | `GET /products/{product_id}` |
| 新增商品 | `POST /products` |
| 修改商品 | `PATCH /products/{product_id}` |
| 删除商品 | `DELETE /products/{product_id}` |
| 创建订单 | `POST /orders` |
| 订单详情 | `GET /orders/{order_id}` |

REST 不只是 URL 使用名词；还要考虑状态码、资源语义、无状态和一致性。

# 第九章 常见响应头与缓存

## 9.1 Location

- 常用于 `201 Created`，指出新创建资源的位置。
- 也用于 3xx 响应，指出重定向目标。

## 9.2 ETag 与 If-None-Match

- `ETag`：服务器给资源表示生成的验证标签。
- `If-None-Match`：客户端下次请求时带上之前的 ETag。
- 若资源未变化，服务器可返回 `304 Not Modified`，客户端使用缓存内容。
- 304 通常没有响应体。

## 9.3 Set-Cookie

- `Set-Cookie`：服务器通过响应头要求客户端保存 Cookie。
- 后续请求满足 Cookie 作用域和策略时，客户端通过 `Cookie` 请求头发送。
- Cookie 安全属性常见：`HttpOnly`、`Secure`、`SameSite`。

# 第十章 Cookie、Session、Token 与 JWT

- Cookie：浏览器保存并按规则随请求发送的数据。
- Session：服务端保存的会话状态，通常通过 Cookie 中的会话标识关联。
- Token：客户端持有并发送的凭证，是一类统称。
- JWT：一种包含声明并由签名保护的 Token 格式。

**【必背】JWT 签名不等于加密。**JWT payload 通常可被 Base64URL 解码读取，不要放入密码等敏感信息。签名用于验证完整性和签发者，不负责隐藏内容。

# 第十一章 CORS 跨域

**【必背】**浏览器同源策略限制网页脚本读取不同源响应；CORS 是服务器通过响应头声明允许哪些跨源访问。

- CORS 不是认证机制。
- CORS 主要是浏览器执行的跨源访问控制，不是服务器之间调用 API 的通用限制。
- 生产环境不要无条件开放所有来源、方法和请求头。
- 某些跨域请求会先发送 OPTIONS 预检请求。

# 第十二章 requests 与 HTTP 对照

| HTTP 概念 | requests 参数或属性 |
|---|---|
| 查询参数 | `params={...}` |
| 请求头 | `headers={...}` |
| JSON 请求体 | `json={...}` |
| 表单数据 | `data={...}` |
| 超时 | `timeout=10` |
| 状态码 | `response.status_code` |
| 响应头 | `response.headers` |
| 响应文本 | `response.text` |
| JSON 响应 | `response.json()` |

### 本篇刷题

1. 画出客户端请求到服务器响应的流程。
2. 写出请求报文的四个组成部分。
3. 设计商品列表、详情、新增、修改、删除 API。
4. 为新增商品选择合适状态码，并说明 Location 的作用。
5. 区分 401、403、404、409、422。
6. 解释订单重复提交为什么需要幂等设计。
7. 解释 ETag、If-None-Match 和 304 的关系。
8. 解释 Set-Cookie 和 Cookie 的方向。
9. 解释 CORS 和同源策略。
10. 解释 JWT 签名为什么不等于加密。

### 本篇面试题

1. HTTP 请求和响应分别由哪些部分组成？
2. GET、POST、PUT、PATCH、DELETE 有什么区别？
3. 什么是安全方法和幂等方法？
4. 200、201、202、204 有什么区别？
5. 401 和 403 有什么区别？
6. Content-Type 和 Accept 有什么区别？
7. 路径参数、查询参数和请求体分别适合放什么？
8. REST API 是什么？如何设计商品 CRUD？
9. Location 响应头有什么作用？
10. ETag、If-None-Match、304 如何配合？
11. Cookie、Session、Token、JWT 有什么区别？
12. JWT 签名是否加密了 payload？
13. CORS 解决什么问题？是否是认证机制？
14. HTTP/1.1、HTTP/2 和 HTTP/3 的传输层基础有什么区别？
