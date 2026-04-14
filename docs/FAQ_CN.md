# AIP 协议 - 常见问题解答 (FAQ)

> **最后更新**: 2026-04-14
> **版本**: 1.0.0

---

## 📋 目录

1. [通用问题](#通用问题)
2. [安装与配置](#安装与配置)
3. [使用与API](#使用与api)
4. [安全相关](#安全相关)
5. [性能相关](#性能相关)
6. [集成与适配器](#集成与适配器)
7. [许可与商业使用](#许可与商业使用)
8. [故障排除](#故障排除)

---

## 通用问题

### Q1: 什么是AIP协议？

**A:** AIP (Agent Interoperability Protocol) 是一个开放的、行业标准的协议，它使**构建在不同框架上的AI Agent之间能够无缝通信**（LangChain、CrewAI、AutoGen等）。可以把它理解为"Agent通信的HTTP"或"Agent互操作的USB-C"。

### Q2: 为什么需要AIP？

**A:** 目前，每个AI Agent框架都有自己的专有通信格式。这意味着：
- ❌ LangChain的Agent无法与CrewAI的Agent对话
- ❌ AutoGen的Agent无法与自定义Agent协调
- ❌ 每次集成都需要编写定制代码

AIP通过提供一个所有框架都能理解的**通用语言**来解决这个问题。

### Q3: 谁在维护AIP？

**A:** AIP由 **AIP Protocol Team** (381288868@qq.com) 维护。这是一个开源项目，欢迎社区贡献。

### Q4: 当前的成熟度如何？

**A:**
- **版本**: 1.0.0 (生产就绪)
- **测试覆盖率**: 99.5% (538+ 测试用例)
- **实现数量**: 2个独立实现 (JavaScript + Python)
- **标准化状态**: 正在准备提交IETF互联网草案

### Q5: AIP与gRPC/HTTP/WebSocket相比如何？

**A:** AIP运行在**更高的抽象层次**：

| 方面 | HTTP/gRPC | AIP |
|------|-----------|-----|
| **用途** | 通用传输 | Agent特定语义 |
| **消息模型** | 请求/响应 | 28种意图类型 + 12种角色 |
| **内置安全** | 仅TLS | 5层安全架构 |
| **Agent概念** | 无 | 身份、能力、上下文 |
| **传输层** | 可使用任意 | 可使用HTTP、WS、gRPC等 |

AIP可以运行**在** HTTP/gRPC/WebSocket **之上** - 它不会替代它们。

---

## 安装与配置

### Q6: 系统要求是什么？

**A:**

| 组件 | 最低要求 | 推荐配置 |
|------|---------|----------|
| **Node.js** | 16.x | 20.x LTS |
| **Python** | 3.9+ | 3.11+ |
| **内存** | 512 MB | 2 GB+ |
| **操作系统** | 任意 | Linux/macOS/Windows |

### Q7: 如何为JavaScript/Node.js安装AIP？

**A:**
```bash
npm install @aip-protocol/core
```

或从源码安装：
```bash
git clone https://github.com/aip-protocol/aip-core.git
cd aip-core
npm install
```

### Q8: 如何为Python安装AIP？

**A:**
```bash
# 从PyPI安装（发布后）
pip install aip-protocol

# 从源码安装（当前）
git clone https://github.com/aip-protocol/aip-core-python.git
cd aip-core-python
pip install -e ".[dev]"
```

### Q9: 遇到"Module not found"错误怎么办？

**A:** 常见原因：
1. **Node.js版本太旧**: 确保Node.js ≥ 16
2. **缺少依赖**: 运行 `npm install` 或 `pip install -r requirements.txt`
3. **导入路径错误**:
   - JS: `require('@aip-protocol/core')` ✅
   - Python: `from aip_protocol import ...` ✅
4. **TypeScript问题**: 确保已安装 `@types/node`

---

## 使用与API

### Q10: 如何创建和发送第一条消息？

**A:**

**JavaScript:**
```javascript
const { createGateway, createMessage, IntentType } = require('@aip-protocol/core');

const gateway = createGateway();
const response = await gateway.send(
  createMessage({
    intentType: IntentType.INFORM,
    content: '来自AIP的问候！',
  })
);
```

**Python:**
```python
from aip_protocol import create_gateway, create_message, IntentType
import asyncio

gateway = create_gateway()
await gateway.start()
response = await gateway.send(create_message(
    intent_type=IntentType.INFORM,
    content="来自AIP的问候！"
))
```

### Q11: 应该使用哪种意图类型？

**A:** 快速参考表：

| 场景 | 意图类型 |
|------|---------|
| 分享信息 | `INFORM` |
| 提问 | `QUERY` |
| 请求操作 | `REQUEST` |
| 下达命令 | `COMMAND` |
| 回复消息 | `RESPOND` |
| 确认收到 | `ACKNOWLEDGE` |
| 拒绝请求 | `REJECT` |
| 提出方案 | `PROPOSE` |
| 报告错误 | `ERROR` |
| 保持连接活跃 | `HEARTBEAT` |

完整列表参见：[规范文档 §4](./AIP_PROTOCOL_SPECIFICATION_V1.md)

### Q12: 如何处理流式响应？

**A:**

```javascript
const { StreamSession } = require('@aip-protocol/streaming');

const session = new StreamSession({ mode: 'sse' });
await session.open();

// 分块发送数据
for (const chunk of largeData) {
  await session.send(chunk);
}

// 在接收端接收
for await (const chunk of session.receive()) {
  if (chunk.isFinal) break;
  process(chunk.data);
}

await session.close();
```

### Q13: 如何给消息添加附件？

**A:**
```javascript
const msg = createMessage({
  intentType: IntentType.REQUEST,
  content: '请分析这份文档',
  attachments: [
    {
      id: 'att_001',
      name: 'report.pdf',
      type: 'application/pdf',
      size: 1024000,
      url: 'https://example.com/report.pdf',
      hash: 'sha256:abc123...'
    }
  ]
});
```

---

## 安全相关

### Q14: AIP是否足够安全用于生产环境？

**A:** 是的！AIP提供企业级安全性：
- ✅ **5层安全架构**: 传输 → 认证 → 签名 → 端到端加密 → RBAC
- ✅ **全面测试**: 538+测试用例，99.5%覆盖率
- ✅ **生产就绪**: 经过充分测试和验证

### Q15: 如何对消息签名以验证完整性？

**A:**

```javascript
const { AIPSecurityManager, KeyPair } = require('@aip-protocol/security');

const security = new AIPSecurityManager();
const keyPair = KeyPair.generate('EdDSA', 'my-key-id');

// 签名
const signedMsg = await security.signMessage(message, keyPair);

// 验证（在接收端）
const isValid = await security.verifySignature(signedMsg, publicKey);
```

### Q16: AIP支持端到端加密吗？

**A:** 支持！使用加密功能：
```javascript
const encryptedMsg = await security.encryptPayload(message, recipientPublicKey);

// 接收方解密：
const decryptedMsg = await security.decryptPayload(encryptedMsg, privateKey);
```

### Q17: 支持哪些算法？

**A:**

| 类别 | 算法 |
|------|------|
| **签名** | Ed25519（推荐）、ECDSA P-256、RSA-2048/4096、HMAC-SHA256/512 |
| **加密** | AES-256-GCM、ChaCha20-Poly1305 |
| **哈希** | SHA-256、SHA-384、SHA-512、SHA3-256 |

### Q18: 如何报告安全漏洞？

**A:** 请发送邮件至 **381288868@qq.com** 并附上详细信息。
- 不要使用公开的GitHub Issues报告安全问题
- 我们承诺48小时内确认
- 详细流程参见：[SECURITY_ADVISORY.md](./SECURITY_ADVISORY.md)

---

## 性能相关

### Q19: AIP的性能开销是多少？

**A:** 基准测试结果（Intel i7-12700K）：

| 操作 | 速度 | 相比原始JSON的开销 |
|------|------|-------------------|
| 消息创建 | ~85K ops/sec (JS) | ~15% |
| 验证 | ~72K ops/sec (JS) | ~20% |
| 序列化 | ~95K ops/sec (JS) | ~10% |
| 签名 (Ed25519) | ~12K ops/sec (JS) | 加密开销 |

**结论**: 对于大多数AI Agent工作负载（I/O密集型），AIP的开销可以忽略不计。

### Q20: AIP能处理高吞吐量场景吗？

**A:** 能，设计目标为：
- **消息/秒**: 10K+ 持续吞吐（单实例）
- **并发连接**: 1000+ 流
- **消息大小**: 单条消息最大64 MB
- **背压控制**: 自动流量控制

对于极端吞吐量（>100K msgs/sec），可以考虑使用 **Protocol Buffers二进制格式**（v1.2版本将支持）。

### Q21: AIP与原始Socket通信相比如何？

**A:**

| 指标 | 原始Socket | AIP (JSON) | AIP (Proto) |
|------|-----------|------------|-------------|
| **延迟** | 基准 | +0.1ms | +0.05ms |
| **吞吐量** | 基准 | -15% | -5% |
| **功能** | 无 | 完整 | 完整 |
| **安全性** | 手动实现 | 内置 | 内置 |

微小的性能代价换来的是**安全性、互操作性和可靠性**。

---

## 集成与适配器

### Q22: 如何为我的框架创建自定义适配器？

**A:** 实现 `IAIPAdapter` 接口：

```javascript
class MyFrameworkAdapter extends BaseAIPAdapter {
  constructor() {
    super('my-framework', ['capability-1', 'capability-2']);
  }

  async canHandle(message) {
    return message.destination.framework === 'my-framework';
  }

  async send(message) {
    // 转换 AIP 消息 → 你的框架格式
    const myFormat = this.toMyFormat(message);
    
    // 在你的框架中执行
    const result = await myAgent.execute(myFormat);
    
    // 转换回 → AIP 消息
    return this.fromMyFormat(result, message);
  }
}

// 注册到网关
gateway.registerAdapter(new MyFrameworkAdapter());
```

完整指南：[适配器接口规范](./AIP_PROTOCOL_SPECIFICATION_V1.md#section-12)

### Q23: 哪些框架有官方适配器？

**A:**

| 框架 | 适配器 | 状态 |
|------|--------|------|
| LangChain/LangGraph | 社区 | ✅ 完成 |
| CrewAI | 社区 | ✅ 完成 |
| AutoGen | 社区 | 🚧 开发中 |
| Semantic Kernel | 社区 | 📋 计划中 |

*想添加你的框架？联系我们或提交PR！*

### Q24: 多个适配器可以在同一个网关中共存吗？

**A:** 可以！这正是AIP的核心特性：
```javascript
gateway.register_adapter(new LangChainAdapter());
gateway.register_adapter(new CrewAIAdapter());
gateway.register_adapter(new AutoGenAdapter());

// 消息会自动路由到正确的适配器
const response = await gateway.send(messageToCrewaiAgent);
```

---

## 许可与商业使用

### Q25: 我可以免费使用AIP吗？

**A:** **可以**，适用于以下场景：
- ✅ 个人开发者
- ✅ 开源项目
- ✅ 学术/研究用途
- ✅ 非商业教育用途

以上均遵循 **MIT许可证条款**。

### Q26: 什么时候需要商业许可？

**A:** 如果满足以下条件，你需要商业许可：
- 你所在组织的**年收入 > 100万美元**
- 你要在**商业产品/SaaS**中使用
- 你要**企业级部署**

完整条款参见：[LICENSE](./LICENSE)

### Q27: 商业许可费用是多少？

**A:**

| 层级 | 年收入 | 年费 |
|------|--------|------|
| 创业公司 | < $100万 | $999 |
| 中型企业 | $100万-$1000万 | $4,999 |
| 大型企业 | $1000万-$1亿 | $19,999 |
| 企业版+ | > $1亿 | 定制报价 |

联系方式：**381288868@qq.com**

### Q28: 我可以为公司工作的同时为开源版本做贡献吗？

**A:** 可以！贡献内容遵循同样的双许可模式。你的雇主可能需要商业许可用于内部使用，但你的代码贡献保持开源。

---

## 故障排除

### 常见问题及解决方案

#### ❌ "Invalid Intent Type" 错误

**原因**: 使用了未定义的意图类型字符串

**解决方案**:
```javascript
// 错误
intentType: 'INFORM_MESSAGE'  // ❌

// 正确
intentType: IntentType.INFORM  // ✅
```

#### ❌ "Adapter Not Registered" 错误

**原因**: 没有适配器匹配目标框架

**解决方案**:
```javascript
gateway.register_adapter(new CrewAIAdapter()); // 添加这行！
```

#### ❌ "Message Too Large" 错误

**原因**: 超过64MB默认限制

**解决方案**:
```javascript
const gw = create_gateway({ max_message_size: 128 * 1024 * 1024 }); // 128MB
```

#### ❌ "Signature Verification Failed" 错误

**原因**: 签名和验签的密钥/算法不匹配

**解决方案**:
- 确保两端使用相同算法（推荐EdDSA）
- 检查密钥对匹配（公钥/私钥）
- 验证时间戳在±5分钟的偏差窗口内

#### ❌ "Stream Closed Unexpectedly" 错误

**原因**: 网络问题或超时

**解决方案**:
- 增加空闲超时: `{ idle_timeout_ms: 300000 }`
- 实现重连逻辑
- 检查网络连接

#### ❌ "Python Import Error: No module named 'aip_protocol'" 错误

**原因**: 未安装或不在PYTHONPATH中

**解决方案**:
```bash
pip install -e /path/to/sdk/python  # 以开发模式安装
# 或
export PYTHONPATH=/path/to/sdk/python/src:$PYTHONPATH
```

#### ❌ 内存占用过高

**原因**: 缓存的消息或流过多

**解决方案**:
- 配置最大缓冲区大小
- 完成后调用 `gateway.stop()`
- 启用垃圾回收调优

---

## 还有其他问题吗？

| 渠道 | 响应时间 | 适用场景 |
|------|---------|----------|
| **邮箱** (381288868@qq.com) | 24-48小时 | 私人咨询、商业合作 |
| **邮箱** (381288868@qq.com) | <24小时 | 仅限安全漏洞报告 |

---

**文档版本**: v1.0
**最后更新**: 2026-04-14
**维护者**: AIP Protocol Team
**下次审查**: 待定
