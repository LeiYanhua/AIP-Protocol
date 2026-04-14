# AIP 协议 (Agent Interoperability Protocol)

> **AI Agent 通信的通用语言** 🌐

[![版本](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/aip-protocol/aip-core/releases/tag/v1.0.0)
[![许可证](https://img.shields.io/badge/license-双许可-green.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D16.0.0-green.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-类型定义-blue.svg)](./src/index.d.ts)
[![测试](https://img.shields.io/badge/tests-538%2B-brightgreen.svg)](tests/)

📧 **联系作者**: [381288868@qq.com](mailto:381288868@qq.com) | 💬 技术交流 & 问题反馈

> **⚠️ 源码项目**: 本仓库为源码发布，直接克隆使用即可，无需npm安装

---

## 什么是 AIP？

**AIP (Agent Interoperability Protocol)** 是一个开放的、行业标准协议，能够让**不同框架构建的 AI Agent 之间实现无缝通信**。

可以把它理解为 **"Agent 通信领域的 HTTP"** 或 **"Agent 互操作性的 USB-C"**。

### 痛点

```
没有 AIP 之前:
┌──────────┐   ┌──────────┐   ┌──────────┐
│ LangChain│   │  CrewAI  │   │ AutoGen  │
│          │   │          │   │          │
│ 各自语言  │   │ 各自语言  │   │ 各自语言  │
└────┬─────┘   └────┬─────┘   └────┬─────┘
     ❌ 无法互通！
```

### 解决方案

```
使用 AIP:
LangChain ←→ AIP ←→ CrewAI ←→ AIP ←→ AutoGen
    ✅ 全部可以互相理解！
```

## 核心特性

| 特性 | 描述 | 状态 |
|------|------|------|
| **26种意图类型** | 完整的 Agent 交互模式分类体系 | ✅ |
| **12种角色类型** | 标准化角色，含层级与能力定义 | ✅ |
| **5层安全架构** | 传输 + 认证 + 签名 + 端到端加密 + 权限控制 | ✅ |
| **原生流式传输** | SSE/WebSocket + 背压控制 | ✅ |
| **版本协商** | 自动向后兼容 | ✅ |
| **标准化错误码** | 9大类，61个错误代码 | ✅ |
| **网关系统** | 路由、指标、Agent 注册中心 | ✅ |
| **适配器接口** | 轻松集成各框架 (IAIPAdapter) | ✅ |
| **双 SDK** | JavaScript + Python 实现 | ✅ |
| **Protocol Buffers** | 高性能二进制格式 | ✅ |
| **形式化语法** | ABNF 规范 (RFC 5234) | ✅ |

## 快速开始

```bash
# 安装
npm install @aip-protocol/core

# 运行一致性测试
npm test
```

```javascript
const { createGateway, createMessage, IntentType } = require('@aip-protocol/core');

// 创建网关并注册适配器
const gateway = createGateway();
gateway.registerAdapter(new LangChainAdapter());
gateway.registerAdapter(new CrewAIAdapter());

// 发送跨框架消息！🚀
const response = await gateway.send(
  createMessage({
    intentType: IntentType.QUERY,
    content: '分析这份文档',
  }),
  {
    sourceFramework: 'langchain',
    to: { agentId: 'agent:writer', framework: 'crewai' },
  }
);

console.log(response.payload.content[0].body);
```

**就这么简单！** 两个不同框架通过 AIP 无缝通信。

## 文档

| 文档 | 描述 | 链接 |
|------|------|------|
| **完整规范** | v1.0 完整标准（2000+ 行） | [SPECIFICATION_V1.md](./docs/AIP_PROTOCOL_SPECIFICATION_V1.md) |
| **形式化语法 (ABNF)** | RFC 5234 兼容的语法定义 | [FORMAL_GRAMMAR_ABNF.md](./docs/FORMAL_GRAMMAR_ABNF.md) |
| **Protocol Buffers** | 二进制序列化格式 (.proto) | [aip_protocol.proto](./protos/aip_protocol.proto) |
| **快速开始指南** | 5分钟上手 | [QUICK_START_GUIDE.md](./docs/QUICK_START_GUIDE.md) |
| **安全指南** | 企业级安全最佳实践 | [SECURITY_GUIDE.md](./docs/SECURITY_GUIDE.md) |
| **常见问题** | FAQ | [FAQ.md](./docs/FAQ.md) / [FAQ中文版](./docs/FAQ_CN.md) |

> 📖 **English**: [README_EN.md](./README_EN.md)
> 📖 **中文文档**: 以下所有文档均有中文版本（文件名后缀 `_CN`）

## 项目结构

```
packages/aip-protocol/
├── src/                          # JavaScript SDK (参考实现)
│   ├── protocol/                 # 核心协议定义
│   ├── security/                 # 安全模块 (5层架构)
│   ├── streaming/                # 流式传输支持
│   ├── gateway/                  # 网关系统
│   └── adapters/                 # 适配器接口
├── sdk/
│   └── python/                   # Python SDK (独立实现)
├── protos/                       # Protocol Buffers 定义
├── tests/                        # 测试套件 (538+ 测试)
├── docs/                         # 文档
├── examples/                     # 使用示例
├── cli.cjs                       # 命令行工具
├── LICENSE                       # 双许可文件
└── README.md                     # 本文件（中文）
```

## 支持的框架

| 框架 | 适配器状态 | 维护者 |
|------|-----------|--------|
| **LangChain/LangGraph** | ✅ 完成 | 社区 |
| **CrewAI** | ✅ 完成 | 社区 |
| **AutoGen** | 🚧 开发中 | 社区 |
| **Semantic Kernel** | 📋 计划中 | 社区 |
| **Google ADK** | 📋 计划中 | 社区 |

*想添加你的框架？参见 [适配器开发指南](./docs/AIP_PROTOCOL_SPECIFICATION_V1.md#12-adapter-interface)*

## 许可证

AIP 采用**双许可模式**：

### 方案一：社区许可（免费）✨
**适用**: 个人开发者、开源项目、学术用途、非商业  
**条款**: MIT 许可证  
**限制**: 年收入 >$100万 的组织不得用于商业用途

### 方案二：商业许可 💼
**适用**: 公司、企业、SaaS、专有产品  

| 档次 | 年收入 | 价格 | 支持 |
|------|--------|------|------|
| 创业公司 | < $100万 | $999/年 | 邮件 |
| 成长企业 | $100万-$1000万 | $4,999/年 | 工作时间 |
| 企业版 | $1000万-$1亿 | $19,999/年 | 7×24 |
| 企业增强版 | > $1亿 | 定制 | 专属团队 |

详见 [LICENSE](./LICENSE) 文件。

## 📧 联系方式

| 用途 | 联系方式 | 说明 |
|------|----------|------|
| **技术咨询** | [381288868@qq.com](mailto:381288868@qq.com) | 协议使用、集成问题、Bug 反馈 |
| **商业授权** | [381288868@qq.com](mailto:381288868@qq.com) | 商业许可、企业部署、定制开发 |
| **安全漏洞** | [381288868@qq.com](mailto:381288868@qq.com) | 安全问题报告（请勿公开） |
| **GitHub Issues** | [Issues](https://github.com/aip-protocol/aip-core/issues) | Bug 报告、功能请求 |

> 📮 **邮箱**: `381288868@qq.com`  
> 💬 欢迎随时联系，我会尽快回复！

## 参与贡献

欢迎贡献！请参阅：

- [适配器开发指南](./docs/AIP_PROTOCOL_SPECIFICATION_V1.md#12-adapter-interface)
- [协议规范文档](./docs/AIP_PROTOCOL_SPECIFICATION_V1_CN.md)

### 如何贡献

```bash
# 克隆项目（源码发布，无需npm install）
git clone https://github.com/aip-protocol/aip-core.git
cd aip-core

# 进行修改
# 添加测试（一致性测试套件必须通过！）

# 运行测试
node cli.cjs validate <file>   # 验证AIP消息
node cli.cjs security-check    # 运行安全诊断
```

## 路线图

### v1.1 (2026 Q2)
- [ ] gRPC 传输支持
- [ ] Protocol Buffers 二进制格式（代码生成）
- [ ] Web Playground（调试器）
- [ ] VS Code 扩展 (LSP)

### v1.2 (2026 Q3)
- [ ] 联邦支持（跨组织）
- [ ] Schema Registry 服务
- [ ] 官方 Rust SDK
- [ ] 性能基准测试仪表板

### v2.0 (2026 Q4)
- [ ] 基于图的协议（多Agent拓扑）
- [ ] 联邦身份
- [ ] 边缘计算支持
- [ ] W3C/IETF 标准化提交

## 统计数据

```
📦 总文件数:         35+
📝 代码量:           10500+ 行 (JS + Python)
📄 文档量:           15000+ 行
✅ 测试用例:         538+ (JS: 388+, Python: 150+)
   ├─ 一致性测试:      420+
   └─ 集成测试:        32+
📚 示例:             2 个完整演示
🎯 错误码:           61 个 (9 大类)
🔒 安全层级:         5 层安全架构
📡 意图类型:         26 种
👥 角色类型:         12 种
🔄 实现数量:         2 个 (JavaScript + Python)
📋 形式化规范:       ABNF + Protocol Buffers
📊 互操作评分:       100% (全部测试通过)
```

---

**由 AIP Protocol Team 用 ❤️ 构建**

*开启 Agent 互操作的未来*

---

## 📬 联系我

🔹 **Email**: [381288868@qq.com](mailto:381288868@qq.com)  
🔹 **用途**: 技术咨询 | 商业合作 | Bug 反馈 | 安全报告  
🔹 **响应时间**: 通常 24 小时内回复

> 💡 有任何问题或建议？随时发邮件给我！
