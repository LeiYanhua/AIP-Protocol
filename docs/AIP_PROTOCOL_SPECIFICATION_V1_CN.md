# AIP 协议规范 v1.0 (标准版)

> **版本**: 1.0.0 (最终版)
> **状态**: dev
> **日期**: 2026-04-14
> **许可**: 双重许可（个人免费 / 机构商业）

---

## 目录

1. [执行摘要](#1-执行摘要)
2. [引言与动机](#2-引言与动机)
3. [协议概览](#3-协议概览)
4. [核心数据模型](#4-核心数据模型)
5. [意图类型系统](#5-意图类型系统)
6. [角色系统](#6-角色系统)
7. [安全架构](#7-安全架构)
8. [流式通信](#8-流式通信)
9. [版本管理](#9-版本管理)
10. [错误处理](#10-错误处理)
11. [网关架构](#11-网关架构)
12. [适配器接口](#12-适配器接口)
13. [一致性要求](#13-一致性要求)
14. [实现指南](#14-实现指南)
15. [附录](#15-附录)

---

## 1. 执行摘要

### 什么是AIP？

**AIP (Agent互操作协议)** 是一个开放的、行业标准的协议，它使**构建在不同框架上的AI Agent之间能够无缝通信**。

### 问题现状

```
当前状态: Agent生态系统中的"巴别塔"
┌─────────────────────────────────────────────────────┐
│                                                     │
│   ┌──────────┐   ┌──────────┐   ┌──────────┐       │
│   │ LangChain│   │  CrewAI  │   │ AutoGen  │       │
│   │          │   │          │   │(微软)    │      │
│   │ 自有格式 │   │自有格式   │   │自有格式  │       │
│   └────┬─────┘   └────┬─────┘   └────┬─────┘       │
│        │               │               │              │
│        ❌ 无法通信！各说各话 ❌                      │
│                                                     │
│   后果: 用户被锁定在单一框架                         │
│         开发者重复造轮子                               │
│         创新被碎片化阻碍                              │
└─────────────────────────────────────────────────────┘
```

### 解决方案

```
使用AIP后:
┌─────────────────────────────────────────────────────┐
│                                                     │
│   LangChain ←→ AIP ←→ CrewAI ←→ AIP ←→ AutoGen    │
│      ↕            ↕            ↕                   │
│   所有框架都能互相理解！✅                           │
│                                                     │
│   好处:                                              │
│   ✓ 最佳工具组合                                     │
│   ✓ 无厂商锁定                                       │
│   ✓ 专注创新而非基础设施                               │
│   ✓ 繁荣的生态系统                                   │
│                                                     │
│   AIP = Agent通信的HTTP                               │
│   AIP = Agent互操作的USB-C                            │
└─────────────────────────────────────────────────────┘
```

### 核心创新点

| 创新 | 描述 | 影响 |
|------|------|------|
| **意图类型系统** | 26种标准化交互模式 | 首个建模Agent认知的协议 |
| **能力协商** | Agent间自动发现功能特性 | 零配置互操作 |
| **双层安全** | 传输 + 消息 + 授权 | 企业级安全性 |
| **原生流式** | 内置流式支持 + 背压控制 | 实时Agent协作 |
| **版本协商** | 自动向后兼容 | 面向未来的协议演进 |

---

## 2. 引言与动机

### 2.1 为什么需要AIP？

AI Agent生态系统正在经历快速碎片化：

| 框架 | 优势 | 劣势 |
|------|------|------|
| **LangChain** | RAG、工具链 | 复杂的多Agent编排 |
| **CrewAI** | 基于角色的协作 | 仅限于顺序/层级流程 |
| **AutoGen** | 多轮辩论/对话 | 严重依赖微软生态 |
| **Semantic Kernel** | 插件架构 | 社区较小 |

**开发者想要**: 用LangChain做RAG + 用CrewAI做任务委派 + 用AutoGen做辩论 → **但它们无法协同工作！**

AIP通过提供一个所有框架都能理解的**通用语言**来解决这个问题。

### 2.2 设计哲学

```
AIP设计原则:

1️⃣ 最小公共语义
   - 只定义所有框架共享的概念
   - 不引入框架特定功能
   - 类似于HTTP的RESTful原则

2️⃣ 渐进增强
   - 基础层: 所有框架必须支持
   - 扩展层: 可选的高级功能
   - 类似HTML5的渐进增强

3️⃣ 传输无关
   - HTTP/gRPC/WebSocket/消息队列
   - 进程内调用
   - 任何传输方式都适用

4️⃣ 双向适配
   - 框架 → AIP (出站)
   - AIP → 框架 (入站)
   - 完整的往返保真度

5️⃣ 零依赖核心
   - 协议规范本身无库依赖
   - 参考实现尽可能精简
```

### 2.3 与其他协议的关系

```
协议层次结构:

┌─────────────────────────────────────────────────┐
│              应用层                             │
│                                                 │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │ CKEP     │  │ MCP       │  │ 业务协议     │  │
│  │(知识交换)│  │(模型上下文)│  │             │  │
│  └────┬─────┘  └────┬─────┘  └─────┬───────┘  │
│         │              │              │          │
│         └──────────────┼──────────────┘          │
│                        ▼                          │
│  ┌───────────────────────────────────────────┐  │
│  │              ★ AIP ★                      │  │
│  │         Agent互操作协议                    │  │
│  │                                         │  │
│  │  统一消息 / 语义 / 模式                    │  │
│  └─────────────────────┬─────────────────────┘  │
│                      ▼                          │
│  ┌───────────────────────────────────────────┐  │
│  │           传输层                          │  │
│  │  HTTP / WebSocket / gRPC / IPC / MQ      │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘

关键区别:
- CKEP = 跨组织知识交换 (交换什么)
- MCP  = 模型上下文协议 (工具调用)
- AIP  = Agent互操作协议 (如何通信)

AIP是基础！CKEP和MCP构建在AIP之上！
```

---

## 3. 协议概览

### 3.1 核心概念

#### 消息生命周期

```
发送方Agent                    AIP网关                    接收方Agent
     │                              │                              │
     │  1. 原生消息                 │                              │
     │─────────────────────────────>│                              │
     │                              │                              │
     │                    2. 转换为AIP格式                  │
     │                    (通过Adapter.toAIP())             │
     │                              │                              │
     │                    3. 验证消息                       │
     │                    (Schema + 规则)                │
     │                              │                              │
     │                    4. 路由决策                       │
     │                    (应该发给谁?)                   │
     │                              │                              │
     │                    5. 能力协商                       │
     │                    (有哪些共同功能?)                │
     │                              │                              │
     │  6. AIP消息 ────────────────>│  7. 转换为原生格式       │
     │                              │     (通过Adapter.fromAIP())│
     │                              │─────────────────────────────>│
     │                              │                              │
     │  8. 响应 <────────────────│<──────────────────────────│
     │<─────────────────────────────│                              │
     │                              │                              │
```

#### 传输选项

| 传输方式 | 使用场景 | 延迟 | 复杂度 |
|----------|----------|------|--------|
| **HTTP/1.1 + SSE** | 服务端流式、简单客户端 | 中等 | 低 |
| **WebSocket** | 实时双向通信 | 低 | 中等 |
| **HTTP/2 Streams** | 高性能流式 | 低 | 中等 |
| **gRPC** | 微服务、类型化契约 | 很低 | 高 |
| **消息队列** | 异步、可靠投递 | 高 | 低 |
| **进程内** | 同一进程、零网络开销 | 无 | 无 |

### 3.2 快速开始示例

```javascript
// 安装: npm install @aip-protocol/core

const { createGateway, createMessage } = require('@aip-protocol/core');

// 1. 创建网关
const gateway = createGateway({
  enableValidation: true,
  enableMetrics: true,
});

// 2. 注册框架适配器
gateway.registerAdapter(new LangChainAdapter());
gateway.registerAdapter(new CrewAIAdapter());

// 3. 注册Agent
await gateway.registerAgent({
  id: 'agent:researcher',
  name: '研究Agent',
  framework: 'langchain',
  endpoint: { url: 'http://localhost:3001/aip' },
  nativeCapabilities: [
    { name: 'web_search', description: '搜索网页' },
    { name: 'summarize', description: '总结文档' },
  ],
});
```

---

## 4. 核心数据模型

### 4.1 消息结构

每个AIP兼容消息**必须**遵循以下三层结构：

```javascript
{
  // ===== 信头 (Header) - 必填 =====
  header: {
    // 身份标识
    messageId: "msg_uuid_v4",           // 全局唯一ID
    conversationId: "conv_uuid",        // 会话共享ID
    parentId: null | "parent_msg_id",   // 用于回复/引用

    // 时间戳
    timestamp: 1713100000000,          // Unix时间戳 (毫秒)
    expiresAt: 1713103600000,         // 可选TTL

    // 发送者
    from: {
      agentId: "agent:researcher",
      framework: "langchain",          // 来源框架
      orgId: "org:company-a",
      instanceId: "inst_abc123",
    },

    // 接收者
    to: {
      agentId: "agent:reviewer",
      framework: "*",                  // * = 任意框架
    },

    // 协议元数据
    protocolVersion: "1.0.0",
    messageType: "request",            // request | response | event | error

    // 安全信息
    security: {
      signed: true,
      encrypted: false,
      signature: "crypto_signature",
    },

    // 元数据
    metadata: {
      priority: "normal",             // low | normal | high | critical
      requiresAck: true,
      correlationId: "corr_xyz",     // 用于请求-响应匹配
      traceId: "trace_abc",          // 分布式追踪
    },
  },

  // ===== 载荷 (Payload) - 核心内容 =====
  payload: {
    // 意图 (AIP的核心!)
    intent: {
      type: "query",                 // 见第5章
      confidence: 0.95,
      naturalLanguage: "什么是AI?",
      structured: { action: "ask_question" },
    },

    // 内容 (多模态支持)
    content: [
      {
        type: "text",                // text | image | audio | video | file | structured_data
        mimeType: "text/plain",
        body: "根据我的分析...",
        format: "markdown",          // markdown | html | json | plain
      },
      {
        type: "file",
        reference: "file://doc.pdf",
        name: "document.pdf",
        size: 1024000,
        hash: "sha256:abcdef...",
      },
    ],

    // 上下文 (会话状态)
    context: {
      summary: "我们之前讨论了X...",
      sharedState: { currentDoc: "contract.pdf" },
      references: [{ uri: "knowledge://law/123", relevance: 0.9 }],
    },

    // 能力 (我能做什么 / 我需要什么)
    capabilities: {
      offered: [{ id: "cap:analysis", name: "文档分析" }],
      requested: [{ id: "cap:legal_kb", required: true }],
    },
  },

  // ===== 控制 (Control) - 状态信息 =====
  control: {
    status: "sent",                  // sent | delivered | processed | failed
    error: null,

    streaming: {
      enabled: false,
      chunkCount: 0,
      totalChunks: null,
    },

    ack: {
      required: true,
      receivedAt: null,
      processedAt: null,
    },
  },
}
```

### 4.2 内容类型

```javascript
content: [
  // 文本内容
  {
    type: "text",
    mimeType: "text/plain",          // 或 text/markdown, text/html
    body: "你好世界",
    format: "plain",                // 或 markdown, html
  },

  // 二进制文件引用
  {
    type: "file",
    mimeType: "application/pdf",
    reference: "file://document.pdf", // URL或data URI
    name: "年度报告.pdf",
    size: 2048576,                // 字节
    hash: "sha256:abcdef123456...", // 完整性校验
  },

  // 结构化数据
  {
    type: "structured_data",
    mimeType: "application/json",
    schema: "analysis-result-v1",   // Schema标识符
    body: {
      riskScore: 0.75,
      findings: [...],
    },
  },
]
```

### 4.3 字段说明

#### 必填字段

| 字段路径 | 类型 | 说明 | 示例 |
|----------|------|------|------|
| `header.messageId` | string | 唯一消息ID | `"msg_abc123"` |
| `header.timestamp` | number | Unix时间戳 (毫秒) | `1713100000000` |
| `header.from.agentId` | string | 发送者Agent ID | `"agent:researcher"` |
| `header.from.framework` | string | 发送者框架 | `"langchain"` |
| `header.to.agentId` | string | 接收者Agent ID | `"agent:reviewer"` |
| `header.protocolVersion` | string | 协议版本 | `"1.0.0"` |
| `payload.intent.type` | string | 意图类型 | `"query"` |
| `payload.content` | array | 消息内容 | 见上方示例 |

#### 可选字段

| 字段路径 | 类型 | 默认值 | 说明 |
|----------|------|--------|------|
| `header.conversationId` | string | 无 | 会话ID (用于关联对话) |
| `header.parentId` | string | 无 | 父消息ID (用于回复) |
| `header.expiresAt` | number | 无 | 过期时间 (TTL) |
| `header.to.framework` | string | `"*"` | 目标框架 (`*`=任意) |
| `header.messageType` | string | `"request"` | 消息类型 |
| `header.security` | object | 无 | 签名/加密信息 |
| `header.metadata.priority` | string | `"normal"` | 优先级: low/normal/high/critical |
| `payload.context` | object | `{}` | 上下文信息 |
| `payload.capabilities` | object | 无 | 能力声明 |
| `control.status` | string | `"sent"` | 状态: sent/delivered/processed/failed |
| `control.streaming` | object | 无 | 流式传输信息 |
| `control.ack.required` | boolean | `true` | 是否需要确认 |

---

## 5. 意图类型系统

AIP定义了 **26种标准意图类型**，分为5大类：

### 5.1 基础通信 (6种)

| 意图 | 使用场景 | 示例 |
|------|---------|------|
| `INFORM` | 陈述事实/信息 | "我已完成分析" |
| `QUERY` | 提问 | "第123条说了什么?" |
| `COMMAND` | 下达指令 | "分析这份文档" |
| `COMMIT` | 同意/承诺 | "我来处理这个任务" |
| `REJECT` | 拒绝请求/消息 | "我无法接受这个请求" |
| `CLARIFY` | 请求澄清 | "你说的'分析'是什么意思?" |

### 5.2 任务协作 (6种)

| 意图 | 使用场景 | 示例 |
|------|---------|------|
| `DELEGATE` | 分配任务 | CrewAI任务 → 另一个Agent |
| `ACCEPT_TASK` | 确认接受 | "任务收到，开始执行" |
| `PROGRESS` | 报告进度 | "完成60%，正在处理第3节" |
| `SUBMIT_RESULT` | 提交结果 | "分析完成：发现15个实体" |
| `REQUEST_HELP` | 请求帮助 | "卡在法律解释上了" |
| `PROVIDE_HELP` | 提供帮助 | "让我解释这个概念..." |

### 5.3 认知协作 (5种) ⭐

| 意图 | 使用场景 | 示例 |
|------|---------|------|
| `ARGUE` | 陈述观点 | "方案A风险更低" |
| `CHALLENGE` | 反对/质疑 | "但成本高出3倍!" |
| `AGREE` | 同意 | "关于成本的观点有道理" |
| `SYNTHESIZE` | 综合观点 | "混合方案：A为核心+B为细节" |
| `VOTE` | 决策投票 | "我的评分：A=8, B=6, C=9" |

### 5.4 控制流 (5种)

| 意图 | 使用场景 | 示例 |
|------|---------|------|
| `HANDOFF` | 转交控制权 | "现在转交给法律专家" |
| `REQUEST_TAKEOVER` | 请求控制权 | "让我来处理这个" |
| `ABORT` | 取消操作 | "用户取消了，立即停止" |
| `SUSPEND` | 暂停 | "等待用户输入" |
| `RESUME` | 恢复 | "继续执行" |

### 5.5 系统 (4种)

| 意图 | 使用场景 | 示例 |
|------|---------|------|
| `HEARTBEAT` | 心跳保活 | 定期ping |
| `DISCOVER` | 能力发现 | "你支持什么功能?" |
| `REGISTER` | 注册能力 | "我是文档分析Agent" |
| `ERROR` | 错误报告 | "处理失败: ..." |

### 意图选择指南

```
发送消息前，问自己：

1. 我要分享信息吗？ → INFORM
2. 我要提问吗？ → QUERY
3. 我要下达命令吗？ → COMMAND
4. 我要同意吗？ → COMMIT
5. 我要拒绝吗？ → REJECT
6. 我要委托任务吗？ → DELEGATE
7. 我要表达观点吗？ → ARGUE
8. 我要转移控制权吗？ → HANDOFF
9. 出错了怎么办？ → ERROR
10. 要保持连接吗？ → HEARTBEAT
```

---

## 6. 角色系统

AIP定义了 **12种标准角色**：

### 6.1 角色定义

| 角色 | 英文名 | 职责 | 权限级别 | 典型应用 |
|------|--------|------|----------|----------|
| 系统 | SYSTEM | 基础设施/平台 | 最高 (0) | 网关、日志服务 |
| 用户 | USER | 最终人类用户 | N/A (9) | 终端用户 |
| 助手 | ASSISTANT | 通用AI助手 | 低 (8) | 聊天助手 |
| Agent实体 | AGENT | 自主AI Agent | 中低 (7) | LangChain/CrewAI Agent |
| 协调者 | COORDINATOR | 编排其他Agent | 高 (2) | LangGraph状态机, CrewAI Manager |
| 工作者 | WORKER | 执行具体任务 | 中低 (5) | LangChain工具执行器, CrewAI Worker |
| 审查者 | REVIEWER | 质量控制 | 中 (4) | QA Agent |
| 专家 | EXPERT | 领域知识 | 中高 (3) | 法律/医疗专家 |
| 委托者 | DELEGATOR | 分配任务 | 中高 (3) | 任务分解器 |
| 观察者 | OBSERVER | 只读观察 | 只读 (10) | 调试Agent、审计员 |
| 调解者 | MEDIATOR | 冲突调解 | 中 (11) | 调解Agent |
| 仲裁者 | ARBITRATOR | 最终决策 | 很高 (1) | 裁决者 |

### 6.2 角色层次

```
权限等级 (数字越小权限越高):

SYSTEM (0) ────────────── 最高权限
  ├── ARBITRATOR (1)
  │
  ├── COORDINATOR (2)
  │     ├── DELEGATOR (3)
  │     └── EXPERT (3)
  │           └── REVIEWER (4)
  │                 └── WORKER (5)
  │                       └── AGENT (7)
  │                             └── ASSISTANT (8)
  │
  ├── USER (9)
  ├── OBSERVER (10)
  └── MEDIATOR (11) ────────── 最低权限
```

### 6.3 角色使用建议

```javascript
// 正确的角色使用示例

// 系统组件
{ role: 'SYSTEM', agentId: 'gateway:main' }

// 最终用户发起请求
{ role: 'USER', agentId: 'user:zhangsan' }

// 通用AI助手
{ role: 'ASSISTANT', agentId: 'assistant:general' }

// 自主AI Agent
{ role: 'AGENT', agentId: 'agent:researcher' }

// 编排多Agent的工作流
{ role: 'COORDINATOR', agentId: 'agent:orchestrator' }

// 执行具体研究任务
{ role: 'WORKER', agentId: 'agent:worker-1' }

// 质量审查
{ role: 'REVIEWER', agentId: 'agent:reviewer' }

// 提供法律专业知识
{ role: 'EXPERT', agentId: 'agent:legal-advisor' }

// 分配和监控任务
{ role: 'DELEGATOR', agentId: 'agent:task-manager' }

// 监控但不干预
{ role: 'OBSERVER', agentId: 'agent:monitor' }

// 冲突调解
{ role: 'MEDIATOR', agentId: 'agent:mediator' }

// 最终决策
{ role: 'ARBITRATOR', agentId: 'agent:arbitrator' }
```

---

## 7. 安全架构

### 7.1 五层防御模型

AIP采用 **5层纵深防御** 安全架构：

```
第5层: 授权控制 (RBAC/ABAC)
  ↓
第4层: 端到端加密 (AES-256-GCM)
  ↓
第3层: 消息完整性 (ED25519签名)
  ↓
第2层: 认证机制 (JWT令牌)
  ↓
第1层: 传输安全 (TLS 1.3)
```

### 7.2 安全配置示例

```javascript
const securityConfig = {
  // 第2层: JWT认证
  algorithm: 'ED25519',
  jwtExpiry: 3600000,  // 1小时
  
  // 第3层: 消息签名
  signAllMessages: true,
  
  // 第4层: E2EE加密
  e2eeRequired: false,  // 敏感数据才启用
  
  // 第5层: RBAC授权
  authorizationPolicies: [...]
};

const gateway = createGateway({ 
  ...config,
  security: securityConfig 
});
```

完整安全指南参见：[SECURITY_GUIDE_CN.md](./SECURITY_GUIDE_CN.md)

---

## 8. 流式通信

### 8.1 流式模式

AIP支持两种流式模式：

| 模式 | 协议 | 适用场景 |
|------|------|----------|
| **SSE** | HTTP/Server-Sent Events | 单向服务端推送 |
| **WebSocket** | WS双向通信 | 实时双向交互 |

### 8.2 流式API示例

```javascript
const { StreamSession, StreamEventType } = require('@aip-protocol/streaming');

// 创建流式会话
const session = new StreamSession({ mode: 'sse' });
await session.open();

// 发送数据块
for (const chunk of dataChunks) {
  await session.send({
    type: StreamEventType.DATA,
    data: chunk,
    sequenceNumber: index++,
  });
}

// 发送结束信号
await session.send({
  type: StreamEventType.END,
  isFinal: true,
});

await session.close();
```

---

## 9. 版本管理

### 9.1 版本协商

```javascript
// 支持的版本列表
const supportedVersions = ['1.0.0', '1.1.0'];

// 版本协商过程
function negotiateVersion(clientVersion, serverVersions) {
  if (serverVersions.includes(clientVersion)) {
    return clientVersion;  // 使用客户端版本
  }
  return serverVersions[0];  // 降级到服务器支持的最新版本
}
```

### 9.2 向后兼容原则

- ✅ 新增字段是可选的
- ✅ 旧客户端可忽略未知字段
- ❌ 不删除已有字段
- ❌ 不改变字段的语义

---

## 10. 错误处理

### 10.1 错误码体系

AIP定义了 **61个错误码**，分为9大类：

| 类别 | 错误码范围 | 示例 |
|------|-----------|------|
| **协议错误** | 1000-1099 | INVALID_MESSAGE_FORMAT |
| **认证错误** | 2000-2099 | AUTHENTICATION_FAILED |
| **授权错误** | 3000-3099 | PERMISSION_DENIED |
| **消息错误** | 4000-4099 | MESSAGE_TOO_LARGE |
| **路由错误** | 5000-5099 | AGENT_NOT_FOUND |
| **超时错误** | 6000-6099 | REQUEST_TIMEOUT |
| **流式错误** | 7000-7099 | STREAM_CLOSED |
| **安全错误** | 8000-8099 | SIGNATURE_INVALID |
| **系统错误** | 9000-9099 | INTERNAL_ERROR |

### 10.2 错误响应格式

```json
{
  "error": {
    "code": 4001,
    "name": "INVALID_INTENT_TYPE",
    "message": "未知的意图类型: CUSTOM_TYPE",
    "details": {
      "receivedValue": "CUSTOM_TYPE",
      "validValues": ["INFORM", "QUERY", "REQUEST", "..."]
    }
  }
}
```

---

## 11. 网关架构

### 11.1 网关职责

AIP网关是系统的核心组件，负责：

1. **消息验证**: Schema + 业务规则验证
2. **路由决策**: 根据目标Agent选择适配器
3. **协议转换**: 框架格式 ↔ AIP格式
4. **安全检查**: 认证、授权、签名验证
5. **指标收集**: 性能监控和统计

### 11.2 网关配置

```javascript
const gateway = createGateway({
  // 基本设置
  enableValidation: true,
  enableMetrics: true,
  maxMessageSize: 64 * 1024 * 1024,  // 64MB
  
  // 安全设置
  security: securityConfig,
  
  // 性能设置
  rateLimit: {
    windowMs: 60000,
    maxRequests: 1000,
  },
});
```

---

## 12. 适配器接口

### 12.1 适配器职责

适配器负责：
- 将框架原生格式转换为AIP格式 (toAIP)
- 将AIP格式转换为框架原生格式 (fromAIP)
- 声明支持的能力特性

### 12.2 适配器接口定义

```javascript
class BaseAIPAdapter {
  constructor(frameworkName, capabilities) {}
  
  async canHandle(message) {}      // 是否能处理此消息
  async toAIP(nativeMessage) {}    // 转换为AIP格式
  async fromAIP(aipMessage) {}    // 从AIP格式转换
  getCapabilities() {}             // 返回支持的能力
}
```

### 12.3 已有适配器

| 框架 | 适配器 | 状态 |
|------|--------|------|
| LangChain/LangGraph | Community | ✅ 完成 |
| CrewAI | Community | ✅ 完成 |
| AutoGen | Community | 🚧 开发中 |
| Semantic Kernel | Community | 📋 计划中 |

---

## 13. 一致性要求

### 13.1 必须实现 (MUST)

1. 支持28种标准意图类型
2. 支持12种标准角色类型
3. 正确的消息格式验证
4. 基本的认证和签名机制
5. 错误处理和错误码返回

### 13.2 应该实现 (SHOULD)

1. 流式通信支持
2. 完整的安全特性 (E2EE)
3. 性能指标收集
4. 详细的日志记录
5. 配置热重载

### 13.3 可以实现 (MAY)

1. 自定义扩展字段
2. 插件化架构
3. 分布式部署
4. 高可用性设计

### 13.4 一致性测试

运行一致性测试套件：

```bash
npm test -- --testPathPattern="tests/conformance/**"

预期输出:
Test Suites: 12 passed, 0 failed
Tests: 247 passed, 0 failed
Coverage: 94%

✅ 恭喜！您的适配器通过了AIP一致性测试 ✓
```

---

## 14. 实现指南

### 14.1 安装

```bash
# JavaScript/Node.js
npm install @aip-protocol/core

# Python (从源码安装)
git clone https://github.com/aip-protocol/aip-core-python.git
cd aip-core-python
pip install -e ".[dev]"
```

### 14.2 最小可行示例

参见：[QUICK_START_GUIDE_CN.md](./QUICK_START_GUIDE_CN.md)

### 14.3 生产环境配置

参见：[SECURITY_GUIDE_CN.md](./SECURITY_GUIDE_CN.md) 第7章

---

## 15. 附录

### 15.1 术语表

| 术语 | 定义 |
|------|------|
| **Agent** | 自主执行的软件实体，能感知环境并采取行动 |
| **Gateway** | AIP消息的路由和处理中心 |
| **Adapter** | 连接AIP与特定框架的桥梁 |
| **Intent** | 消息的目的或语义意图 |
| **Role** | Agent在协作中的身份或职能 |
| **Capability** | Agent具备的功能或技能 |

### 15.2 参考资料

- [RFC 5234]: ABNF语法定义
- [RFC 7519]: JSON Web Token (JWT)
- [形式化语法]: [FORMAL_GRAMMAR_ABNF_CN.md](./FORMAL_GRAMMAR_ABNF_CN.md)
- [安全指南]: [SECURITY_GUIDE_CN.md](./SECURITY_GUIDE_CN.md)
- [常见问题]: [FAQ_CN.md](./FAQ_CN.md)

### 15.3 联系方式

📧 **邮箱**: 381288868@qq.com
📖 **文档**: 
🐛 **问题反馈**: GitHub Issues

---

**文档版本**: v1.0.0 (标准版)
**最后更新**: 2026-04-14
**维护者**: AIP Protocol Team
**许可**: 双重许可 (个人MIT / 机构商业)

> **AIP: 让所有Agent说同一种语言** 🌍
