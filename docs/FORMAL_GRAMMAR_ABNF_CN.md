# AIP 协议 - 形式化语法定义

> **文档类型**: ABNF 形式化定义
> **基于**: RFC 5234 (语法规范的扩展BNF)
> **协议版本**: AIP v1.0.0
> **状态**: dev

---

## 1. 引言

本文档提供 AIP (Agent互操作协议) 的 **形式化语法定义**，使用 **ABNF (扩展巴科斯-瑙尔范式)** 定义，基于 [RFC 5234](https://tools.ietf.org/html/rfc5234)。

本规范是 **规范性** 的——实现必须符合此语法才能被视为合规实现。

### 1.1 术语

本文档中的关键词 "**必须 (MUST)**"、"*不得 (MUST NOT)*"、"*需要 (REQUIRED)*"、"*应当 (SHALL)*"、"*不应 (SHALL NOT)*"、
"*应该 (SHOULD)**"、"*不建议 (SHOULD NOT)*"、"*推荐 (RECOMMENDED)*"、"*可以 (MAY)**" 和
"*可选 (OPTIONAL)**" 应按照 [RFC 2119](https://tools.ietf.org/html/rfc2119) 中的描述进行解释。

### 1.2 符号约定

- `rule = definition` : 规则定义
- `*element` : 零次或多次
- `n*m element` : n到m次出现
- `[element]` : 可选（零次或一次）
- `(elem1 / elem2)` : 选择（其中之一）
- `"literal"` : 字面字符串
- `%xHH` : 十六进制字节值
- `; comment` : 注释

---

## 2. 核心导入

```abnf
; 从 RFC 5234 附录B 导入核心规则
CR              = %x0D
LF              = %x0A
CRLF            = CR LF
DIGIT           = %x30-39
ALPHA           = %x41-5A / %x61-7A
HEXDIG          = DIGIT / "A" / "B" / "C" / "D" / "E" / "F"
WSP             = SP / HTAB
SP              = %x20
HTAB            = %x09
VCHAR           = %x21-7E
DQUOTE          = %x22
```

---

## 3. 消息格式 (基于JSON的文本表示)

### 3.1 顶层结构

```abnf
aip-message      = envelope payload [signature]

envelope        = "{" envelope-field *("," envelope-field) "}"
payload         = "{" payload-field *("," payload-field) "}"
signature       = "{" signature-field *("," signature-field) "}"
```

### 3.2 信封字段

```abnf
envelope-field  = version-field /
                  message-id-field /
                  timestamp-field /
                  source-field /
                  destination-field /
                  intent-type-field /
                  role-field /
                  metadata-field /
                  correlation-id-field /
                  reply-to-field /
                  ttl-field /
                  priority-field /
                  custom-envelope-field

version-field   = "\"version\"" ":" string-value
message-id-field = "\"messageId\"" ":" string-value
timestamp-field = "\"timestamp\"" ":" number-value
source-field    = "\"source\"" ":" agent-identity
destination-field = "\"destination\"" ":" agent-identity
intent-type-field = "\"intentType\"" ":" intent-type-value
role-field      = "\"role\"" ":" role-type-value
metadata-field  = "\"metadata\"" ":" object-value
correlation-id-field = "\"correlationId\"" ":" string-value
reply-to-field  = "\"replyTo\"" ":" string-value
ttl-field       = "\"ttl\"" ":" number-value
priority-field  = "\"priority\"" ":" priority-value
custom-envelope-field = string-value ":" value
```

### 3.3 Agent身份标识

```abnf
agent-identity  = "{"
                    "\"agentId\"" ":" string-value ","
                    "\"framework\"" ":" framework-name
                    ["," "\"capabilities\"":" "[" capability *("," capability) "]"]
                  "}"

framework-name  = string-value ; 例如: "langchain", "crewai", "autogen"
capability      = string-value ; 例如: "tool-use", "code-execution"
```

### 3.4 意图类型 (28种)

```abnf
intent-type-value = inform-intent /
                   query-intent /
                   request-intent /
                   command-intent /
                   respond-intent /
                   acknowledge-intent /
                   reject-intent /
                   negotiate-intent /
                   propose-intent /
                   commit-intent /
                   subscribe-intent /
                   unsubscribe-intent /
                   publish-intent /
                   notify-intent /
                   error-intent /
                   heartbeat-intent /
                   handshake-intent /
                   goodbye-intent /
                   redirect-intent /
                   delegate-intent /
                   escalate-intent /
                   approve-intent /
                   deny-intent /
                   cancel-intent /
                   complete-intent /
                   fail-intent /
                   progress-intent /
                   status-request-intent /
                   discovery-intent

inform-intent          = "\"INFORM\""
query-intent           = "\"QUERY\""
request-intent         = "\"REQUEST\""
command-intent         = "\"COMMAND\""
respond-intent         = "\"RESPOND\""
acknowledge-intent     = "\"ACKNOWLEDGE\""
reject-intent          = "\"REJECT\""
negotiate-intent       = "\"NEGOTIATE\""
propose-intent         = "\"PROPOSE\""
commit-intent          = "\"COMMIT\""
subscribe-intent       = "\"SUBSCRIBE\""
unsubscribe-intent     = "\"UNSUBSCRIBE\""
publish-intent         = "\"PUBLISH\""
notify-intent          = "\"NOTIFY\""
error-intent           = "\"ERROR\""
heartbeat-intent       = "\"HEARTBEAT\""
handshake-intent       = "\"HANDSHAKE\""
goodbye-intent         = "\"GOODBYE\""
redirect-intent        = "\"REDIRECT\""
delegate-intent        = "\"DELEGATE\""
escalate-intent        = "\"ESCALATE\""
approve-intent         = "\"APPROVE\""
deny-intent            = "\"DENY\""
cancel-intent          = "\"CANCEL\""
complete-intent        = "\"COMPLETE\""
fail-intent            = "\"FAIL\""
progress-intent        = "\"PROGRESS\""
status-request-intent  = "\"STATUS_REQUEST\""
discovery-intent       = "\"DISCOVERY\""
```

**意图类型分类：**

| 类别 | 意图类型 | 说明 |
|------|---------|------|
| **基础通信** | INFORM, REQUEST, RESPOND, ACKNOWLEDGE | 基本交互 |
| **控制流** | COMMAND, REJECT, APPROVE, DENY | 命令与决策 |
| **协作** | DELEGATE, ESCALATE, COORDINATE | 任务分配 |
| **信息交换** | QUERY, PUBLISH, SUBSCRIBE, NOTIFY | 数据共享 |
| **会话管理** | HANDSHAKE, GOODBYE, REDIRECT | 连接管理 |
| **错误处理** | ERROR, FAIL, CANCEL, COMPLETE | 异常处理 |
| **状态同步** | HEARTBEAT, PROGRESS, STATUS_REQUEST | 状态报告 |

### 3.5 角色类型 (12种)

```abnf
role-type-value = coordinator-role /
                 executor-role /
                 observer-role /
                 mediator-role /
                 expert-role /
                 learner-role /
                 supervisor-role /
                 worker-role /
                 client-role /
                 server-role /
                 peer-role /
                 system-role

coordinator-role = "\"COORDINATOR\""
executor-role    = "\"EXECUTOR\""
observer-role    = "\"OBSERVER\""
mediator-role    = "\"MEDIATOR\""
expert-role      = "\"EXPERT\""
learner-role     = "\"LEARNER\""
supervisor-role  = "\"SUPERVISOR\""
worker-role      = "\"WORKER\""
client-role      = "\"CLIENT\""
server-role      = "\"SERVER\""
peer-role        = "\"PEER\""
system-role      = "\"SYSTEM\""
```

**角色定义：**

| 角色 | 职责 | 权限级别 |
|------|------|----------|
| SYSTEM | 系统/基础设施 | 最高 |
| COORDINATOR | 协调者/编排器 | 高 |
| SUPERVISOR | 监督者 | 高 |
| MEDIATOR | 调解者 | 中高 |
| EXPERT | 专家 | 中 |
| EXECUTOR | 执行者 | 中 |
| WORKER | 工作者 | 中低 |
| LEARNER | 学习者 | 低 |
| OBSERVER | 观察者 | 只读 |
| CLIENT | 客户端 | 用户级 |
| SERVER | 服务端 | 服务级 |
| PEER | 对等节点 | 平级 |

### 3.6 优先级等级

```abnf
priority-value  = "\"low\"" / "\"normal\"" / "\"high\"" / "\"critical\""
```

| 优先级 | 数值 | 使用场景 |
|--------|------|----------|
| low | 0 | 批量任务、后台作业 |
| normal | 1 | 常规通信 (默认) |
| high | 2 | 紧急请求、用户交互 |
| critical | 3 | 系统关键操作、安全告警 |

---

## 4. 载荷结构

### 4.1 内容块

```abnf
payload-field   = content-field /
                  context-field /
                  attachments-field /
                  streaming-field /
                  custom-payload-field

content-field   = "\"content\"" ":" "[" content-block *("," content-block) "]"

content-block   = "{"
                    "\"type\"" ":" content-type ","
                    "\"body\"" ":" body-value
                    ["," "\"encoding\"" ":" encoding-value]
                    [,"\"language\"" ":" language-tag]
                    [," "\"format\"" ":" format-spec]
                    [," \"metadata\"" ":" object-value]
                  "}"
```

### 4.2 内容类型

```abnf
content-type    = text-content /
                  data-content /
                  structured-content /
                  media-content /
                  binary-content /
                  reference-content

text-content    = "\"text\""
data-content    = "\"data\""
structured-content = "\"structured\""
media-content   = "\"image\"" / "\"audio\"" / "\"video\"" / "\"file\""
binary-content  = "\"binary\""
reference-content = "\"reference\""
```

### 4.3 主体值

```abnf
body-value      = string-value / number-value / boolean-value /
                  null-value / array-value / object-value
```

### 4.4 上下文字段

```abnf
context-field   = "\"context\"" ":" "{"
                    [conversation-id-field]
                    [thread-id-field]
                    [parent-message-id-field]
                    [session-data-field]
                    [state-snapshot-field]
                  "}"

conversation-id-field = "\"conversationId\"" ":" string-value
thread-id-field      = "\"threadId\"" ":" string-value
parent-message-id-field = "\"parentMessageId\"" ":" string-value
session-data-field   = "\"sessionData\"" ":" object-value
state-snapshot-field = "\"stateSnapshot\"" ":" object-value
```

### 4.5 附件

```abnf
attachments-field = "\"attachments\"" ":" "[" attachment *("," attachment) "]"

attachment      = "{"
                    "\"id\"" ":" string-value ","
                    "\"name\"" ":" string-value ","
                    "\"type\"" ":" mime-type ","
                    "\"size\"" ":" number-value ","
                    "\"url\"" ":" uri-reference
                    [,"\"hash\"" ":" hash-value]
                    [,"\"metadata\"" ":" object-value]
                  "}"
```

### 4.6 流式元数据

```abnf
streaming-field = "\"streaming\"" ":" "{"
                    [session-id-field]
                    [sequence-number-field]
                    [total-chunks-field]
                    [is-final-field]
                  "}"

session-id-field      = "\"sessionId\"" ":" string-value
sequence-number-field = "\"sequenceNumber\"" ":" number-value
total-chunks-field    = "\"totalChunks\"" ":" number-value
is-final-field        = "\"isFinal\"" ":" boolean-value
```

---

## 5. 签名结构

### 5.1 签名字段

```abnf
signature-field = algorithm-field /
                   key-id-field /
                   signature-value-field /
                   signed-fields-field /
                   timestamp-field /
                   nonce-field /

algorithm-field        = "\"algorithm\"" ":" string-value
key-id-field           = "\"keyId\"" ":" string-value
signature-value-field  = "\"signature\"" ":" string-value
signed-fields-field    = "\"signedFields\"" ":" "[" string-value *("," string-value) "]"
nonce-field            = "\"nonce\"" ":" string-value
```

### 5.2 支持的签名算法

| 算法 | 标识符 | 密钥长度 | 推荐度 |
|------|--------|----------|--------|
| Ed25519 | "ED25519" | 256位 | ⭐⭐⭐ 推荐 |
| ECDSA P-256 | "ECDSA-P256" | 256位 | ⭐⭐ 备选 |
| RSA-2048 | "RSA2048" | 2048位 | ⭐ 兼容性 |
| HMAC-SHA256 | "HMAC-SHA256" | 256位 | ⭐ 对称场景 |

---

## 6. 安全约束

### 6.1 必须签名的字段

以下字段 **必须** 包含在签名中：

```abnf
mandatory-signed-fields = version-field /
                          message-id-field /
                          timestamp-field /
                          source-field /
                          destination-field /
                          intent-type-field /
                          role-field
```

### 6.2 时间戳验证

```abnf
; 消息时间戳必须在当前时间的 ±5分钟内
timestamp-validity-window = 300 ; 秒
max-clock-skew = 300 ; 允许的最大时钟偏差 (秒)
```

### 6.3 Nonce要求

```abnf
; Nonce必须是唯一的、不可预测的值
nonce-length = 16 ; 最小长度 (字节)
nonce-format = base64url ; 编码格式
```

---

## 7. 扩展机制

### 7.1 自定义信封字段

```abnf
; 自定义字段必须使用 x- 前缀
custom-envelope-field = "\"x-" name "\"" ":" value

name = 1*(ALPHA / DIGIT / "-" / "_")
value = string-value / number-value / boolean-value / null-value /
        array-value / object-value
```

### 7.2 自定义载荷字段

```abnf
custom-payload-field = "\"x-" name "\"" ":" value
```

### 7.3 扩展注册

自定义扩展 **应该** 在 IANA 注册以避免冲突。参见 [扩展注册表](./SECURITY_ADVISORY.md) 了解详情。

---

## 8. 二进制表示 (Protocol Buffers)

### 8.1 Proto文件位置

完整的 Protocol Buffers 定义位于：
```
protos/aip_protocol.proto
```

### 8.2 与JSON映射关系

| JSON类型 | Proto类型 | 备注 |
|---------|----------|------|
| string | string | UTF-8编码 |
| number | int32/int64/double | 根据上下文 |
| boolean | bool | - |
| object | message | 嵌套消息 |
| array | repeated | 重复字段 |
| null | Google.protobuf.NullValue | Protobuf特有 |

---

## 9. 一致性要求

### 9.1 发送方要求

实现 **必须**：
1. 生成符合此语法的有效消息
2. 对所有外发消息进行签名
3. 包含有效的 `version` 和 `messageId`
4. 设置合理的 `timestamp` (UTC时间)

### 9.2 接收方要求

实现 **必须**：
1. 能够解析符合此语法的消息
2. 验证所有必需字段的存在性
3. 验证签名 (如果存在)
4. 拒绝不符合语法的消息

### 9.3 向后兼容性

- 接收方 **应该** 忽略未知字段
- 发送方 **不应该** 依赖接收方对自定义字段的处理
- 版本升级 **必须** 保持向后兼容

---

## 10. 安全注意事项

### 10.1 输入验证

```javascript
// 所有输入必须经过严格验证
function validateMessage(message) {
  // 1. 检查必需字段
  if (!message.version || !message.messageId) {
    throw new Error('缺少必需字段');
  }

  // 2. 验证字段类型
  if (typeof message.timestamp !== 'number') {
    throw new Error('时间戳必须是数字');
  }

  // 3. 验证枚举值
  const validIntents = new Set(['INFORM', 'QUERY', 'REQUEST', /* ... */]);
  if (!validIntents.has(message.intentType)) {
    throw new Error(`无效的意图类型: ${message.intentType}`);
  }
}
```

### 10.2 注入防护

```javascript
// 防止JSON注入和原型污染
function sanitizeInput(input) {
  if (typeof input !== 'object' || input === null) {
    return input;
  }

  const sanitized = {};
  for (const key of Object.keys(input)) {
    // 拒绝 __proto__, constructor 等危险键
    if (key.startsWith('__') || key === 'constructor') {
      continue;
    }
    sanitized[key] = sanitizeInput(input[key]);
  }
  return sanitized;
}
```

### 10.3 资源限制

```javascript
// 防止拒绝服务攻击
const LIMITS = {
  maxMessageSize: 64 * 1024 * 1024,  // 64MB
  maxAttachments: 10,
  maxAttachmentSize: 10 * 1024 * 1024,  // 10MB per file
  maxContentBlocks: 100,
  maxNestedDepth: 10,
};
```

---

## 11. 测试向量

### 11.1 最小有效消息

```json
{
  "version": "1.0.0",
  "messageId": "msg_test_001",
  "timestamp": 1713100000000,
  "source": {
    "agentId": "agent:test",
    "framework": "test-framework"
  },
  "destination": {
    "agentId": "agent:*",
    "framework": "*"
  },
  "intentType": "INFORM",
  "role": "SYSTEM",
  "payload": {
    "content": [
      {
        "type": "text",
        "body": "Hello World"
      }
    ]
  }
}
```

### 11.2 带签名的完整消息示例

[完整示例请参考测试套件](../tests/conformance/)

---

## 12. IANA考虑事项

### 12.1 需要注册的项目

1. **意图类型注册表**: 新的意图类型需要注册
2. **角色类型注册表**: 新的角色类型需要注册
3. **内容类型注册表**: 新的内容类型需要注册
4. **自定义字段命名空间**: x- 前缀的使用策略

### 12.2 联系方式

电子邮箱：381288868@qq.com

---

## 参考文献

- [RFC 5234]: Augmented BNF for Syntax Specifications
- [RFC 2119]: Key words for use in RFCs to Indicate Requirement Levels
- [RFC 8259]: The JavaScript Object Notation (JSON) Data Interchange Format
- [RFC 7519]: JSON Web Token (JWT)
- [Protocol Buffers]: https://protobuf.dev/

---

**文档版本**: v1.0.0
**最后更新**: 2026-04-14
**维护者**: AIP Protocol Team
**下一步审查**: 待定