# AIP 协议快速入门指南

> **5分钟快速上手！** 🚀

---

## 前置条件

- Node.js >= 16.0.0
- npm 或 yarn
- 对Agent框架有基本了解（LangChain、CrewAI等）

## 安装

AIP Protocol 以源码形式分发。克隆仓库并直接使用：

```bash
# 克隆仓库
git clone https://github.com/yourusername/aip-protocol.git
cd aip-protocol

# 安装依赖
npm install

# 本地开发链接（可选）
npm link
```

## Hello World 示例

创建 `index.js`：

```javascript
const AIP = require('./src/index.cjs');

async function main() {
  console.log('🚀 启动 AIP 网关...\n');

  // 第1步：创建网关实例
  const gateway = AIP.createGateway({
    enableValidation: true,
    enableMetrics: true,
  });

  console.log('✅ 网关已创建');

  // 第2步：创建一条简单的AIP消息
  const message = AIP.createMessage({
    intentType: AIP.IntentType.INFORM,  // 使用标准意图类型
    content: '来自 AIP Protocol 的问候！',
    fromAgentId: 'agent:my-first-agent',
    toAgentId: 'agent:*',           // 广播给所有Agent
  });

  console.log('\n📨 消息已创建:');
  console.log(`   ID: ${message.header.messageId}`);
  console.log(`   意图: ${message.payload.intent.type}`);
  console.log(`   内容: ${message.payload.content[0].body}`);

  // 第3步：验证消息
  const validation = AIP.AIPMessage.validate(message);
  
  if (validation.valid) {
    console.log('\n✅ 消息验证通过！');
  } else {
    console.log('\n❌ 验证错误:', validation.errors);
  }

  // 第4步：获取网关统计信息
  const stats = gateway.getStats();
  console.log('\n📊 网关统计:');
  console.log(`   消息处理数: ${stats.messagesAttempted || 0}`);
  console.log(`   已注册适配器: ${stats.registeredAdapters || 0}`);

  console.log('\n🎉 Hello World 完成！\n');
}

main().catch(console.error);
```

运行：

```bash
node index.js
```

**预期输出：**

```
🚀 启动 AIP 网关...

✅ 网关已创建

📨 消息已创建:
   ID: msg_20260414_abc123
   意图: INFORM
   内容: 来自 AIP Protocol 的问候！

✅ 消息验证通过！

📊 网关统计:
   消息处理数: 0
   已注册适配器: 0

🎉 Hello World 完成！
```

---

## 核心概念

### 1️⃣ 消息 (Message)

AIP消息是Agent之间通信的基本单位：

```javascript
const message = createMessage({
  intentType: IntentType.INFORM,        // 意图类型
  content: '消息内容',                    // 消息体
  fromAgentId: 'agent:sender',          // 发送者ID
  toAgentId: 'agent:receiver',          // 接收者ID
  context: {                             // 可选上下文
    conversationId: 'conv_123',
    parentId: 'msg_prev',
  },
});
```

**关键字段：**
- `header.messageId`: 唯一消息标识符
- `header.timestamp`: 消息时间戳
- `payload.intent.type`: 意图类型（26种标准类型）
- `payload.content`: 消息内容数组
- `metadata`: 扩展元数据

### 2️⃣ 意图类型 (Intent Types)

AIP定义了 **28种标准意图类型**，覆盖Agent交互的所有场景：

| 类别 | 意图类型 | 说明 |
|------|---------|------|
| **基础通信** | `INFORM` | 信息通知 |
| | `REQUEST` | 请求信息/操作 |
| | `RESPONSE` | 响应请求 |
| | `ACKNOWLEDGE` | 确认收到 |
| **协作** | `DELEGATE` | 委派任务 |
| | `COORDINATE` | 协调行动 |
| | `NEGOTIATE` | 协商决策 |
| | `VOTE` | 投票表决 |
| **认知** | `QUERY` | 查询知识 |
| | `ANALYZE` | 分析问题 |
| | `SYNTHESIZE` | 综合观点 |
| | `DEBATE` | 辩论讨论 |

**完整列表参见**: [协议规范 - 第5章](./AIP_PROTOCOL_SPECIFICATION_V1.md#5-intent-type-system)

### 3️⃣ 角色系统 (Role System)

AIP定义了 **12种标准角色**：

| 角色 | 职责 | 典型应用 |
|------|------|----------|
| `SYSTEM` | 基础设施/平台 | 网关、日志服务 |
| `USER` | 最终人类用户 | N/A |
| `ASSISTANT` | 通用助手 | 聊天类接口 |
| `AGENT` | 自主实体 | 任何Agent实例 |
| `COORDINATOR` | 编排其他Agent | LangGraph状态机、CrewAI管理者 |
| `WORKER` | 执行任务 | LangChain工具执行器、CrewAI工作者 |
| `REVIEWER` | 质量控制 | 定制QA Agent |
| `EXPERT` | 领域知识 | 法律/医疗专家 |
| `OBSERVER` | 只读观察 | 监控Agent |
| `MEDIATOR` | 冲突调解 | 调解Agent |
| `ARBITRATOR` | 最终裁决 | 仲裁Agent |
| `SUPERVISOR` | 监督管理 | 监督Agent |

**完整说明参见**: [协议规范 - 第6章](./AIP_PROTOCOL_SPECIFICATION_V1.md#6-role-system)

### 4️⃣ 网关 (Gateway)

网关是AIP系统的核心组件，负责：
- 消息路由和分发
- 适配器管理
- 协议转换
- 安全验证

```javascript
// 创建网关
const gateway = createGateway({
  enableValidation: true,    // 启用消息验证
  enableMetrics: true,       // 启用指标收集
  maxMessageSize: 1024 * 1024, // 最大消息大小 (1MB)
});

// 注册适配器
gateway.registerAdapter(new LangChainAdapter());
gateway.registerAdapter(new CrewAIAdapter());

// 发送消息
await gateway.send(message);

// 订阅消息
gateway.on('message', (msg) => {
  console.log('收到消息:', msg);
});
```

---

## 进阶示例

### 示例1：多Agent协作

```javascript
const { createGateway, createMessage, IntentType } = require('@aip-protocol/core');

async function multiAgentDemo() {
  const gateway = createGateway();

  // 定义三个Agent
  const agents = [
    { id: 'agent:researcher', name: '研究员' },
    { id: 'agent:writer', name: '写手' },
    { id: 'agent:reviewer', name: '审核员' },
  ];

  // Step 1: 研究员查询信息
  const queryMsg = createMessage({
    intentType: IntentType.QUERY,
    content: '请调研2026年AI Agent协议的最新发展',
    fromAgentId: 'user:alice',
    toAgentId: 'agent:researcher',
  });
  
  console.log('📤 用户 → 研究员: 发起查询');
  
  // Step 2: 研究员委派任务给写手
  const delegateMsg = createMessage({
    intentType: IntentType.DELEGATE,
    content: '根据研究结果撰写报告',
    fromAgentId: 'agent:researcher',
    toAgentId: 'agent:writer',
    context: {
      parentId: queryMsg.header.messageId,
    },
  });
  
  console.log('📤 研究员 → 写手: 委派写作任务');
  
  // Step 3: 写手提交草稿供审核
  const submitMsg = createMessage({
    intentType: IntentType.SUBMIT,
    content: '报告草稿已完成，请审核',
    fromAgentId: 'agent:writer',
    toAgentId: 'agent:reviewer',
  });
  
  console.log('📤 写手 → 审核员: 提交草稿');
  
  // Step 4: 审核员反馈意见
  const reviewMsg = createMessage({
    intentType: IntentType.REVIEW,
    content: '草稿质量良好，建议补充案例分析',
    fromAgentId: 'agent:reviewer',
    toAgentId: 'agent:writer',
  });
  
  console.log('📤 审核员 → 写手: 审核反馈');
  
  console.log('\n✅ 多Agent协作流程演示完成！');
}

multiAgentDemo();
```

### 示例2：流式通信

```javascript
const { createGateway, createStreamMessage, StreamEventType } = require('@aip-protocol/core');

async function streamingDemo() {
  const gateway = createGateway();

  // 创建流式消息
  const streamMsg = createStreamMessage({
    intentType: IntentType.INFORM,
    content: '',  // 初始为空
    fromAgentId: 'agent:stream-source',
    toAgentId: 'agent:*',
  });

  console.log('🔄 开始流式传输...\n');

  // 模拟流式发送数据块
  const chunks = [
    '正在分析',
    ' 数据...',
    ' 发现',
    ' 3个',
    ' 关键',
    ' 模式。',
  ];

  for (const chunk of chunks) {
    // 发送数据块
    gateway.sendStreamChunk(streamMsg, {
      type: StreamEventType.DATA,
      data: chunk,
    });
    
    process.stdout.write(chunk);  // 实时输出
    await new Promise(r => setTimeout(r, 200));  // 模拟延迟
  }

  // 流结束
  gateway.sendStreamEnd(streamMsg);
  
  console.log('\n\n✅ 流式传输完成！');
}

streamingDemo();
```

### 示例3：安全通信

```javascript
const { 
  createGateway, 
  createSecurityManager,
  createMessage,
  IntentType 
} = require('@aip-protocol/core');

async function secureDemo() {
  // 初始化安全管理器
  const security = createSecurityManager({
    algorithm: 'ED25519',  // 推荐算法
  });

  // 生成身份密钥对
  const identityKeys = security.generateKeyPair('org:mycompany:v1');
  
  console.log('🔐 身份密钥已生成');
  console.log(`   公钥: ${identityKeys.publicKey.substring(0, 20)}...`);

  // 创建带签名的消息
  const message = createMessage({
    intentType: IntentType.REQUEST,
    content: '敏感数据请求',
    fromAgentId: 'agent:secure-client',
    toAgentId: 'agent:secure-server',
  });

  // 签名消息
  const signedMessage = security.signMessage(message, identityKeys.privateKey);
  
  console.log('\n📝 消息已签名');
  console.log(`   签名: ${signedMessage.signature.substring(0, 20)}...`);

  // 验证签名（在接收端）
  const isValid = security.verifySignature(
    signedMessage, 
    identityKeys.publicKey
  );
  
  console.log('\n✅ 签名验证结果:', isValid ? '有效' : '无效');
}

secureDemo();
```

---

## 下一步

### 📚 学习资源

| 文档 | 说明 | 链接 |
|------|------|------|
| **完整协议规范** | v1.0 完整标准（2000+行） | [SPECIFICATION_V1.md](./AIP_PROTOCOL_SPECIFICATION_V1.md) |
| **形式化语法** | RFC 5234 兼容的语法定义 | [FORMAL_GRAMMAR_ABNF.md](./FORMAL_GRAMMAR_ABNF.md) |
| **安全指南** | 企业级安全最佳实践 | [SECURITY_GUIDE.md](./SECURITY_GUIDE.md) |
| **常见问题** | FAQ | [FAQ.md](./FAQ.md) |

### 🛠️ 实战项目建议

1. **初级**: 构建一个简单的问答Agent系统
2. **中级**: 实现多Agent协作的研究助手
3. **高级**: 开发一个支持流式响应的实时对话系统

### 💡 最佳实践

- ✅ **始终验证消息**: 使用 `enableValidation: true`
- ✅ **使用标准意图类型**: 不要自定义意图类型
- ✅ **设置合理的超时时间**: 避免无限等待
- ✅ **实现错误处理**: 捕获并优雅处理异常
- ✅ **启用指标收集**: 监控系统性能

### ⚠️ 常见陷阱

- ❌ 不要在消息中传递敏感信息（明文）
- ❌ 不要忽略验证错误
- ❌ 不要阻塞事件循环（使用异步操作）
- ❌ 不要硬编码Agent ID（使用配置）

---

## 获取帮助

- 📧 **邮箱**: 381288868@qq.com
- 📖 **文档**: [docs/](./)
- 🐛 **问题反馈**: GitHub Issues

---

**祝您使用愉快！** 🎉

> **版本**: 1.0.0 | **最后更新**: 2026-04-14 | **维护者**: AIP Protocol Team
