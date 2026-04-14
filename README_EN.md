# AIP Protocol (Agent Interoperability Protocol)

> **The Universal Language for AI Agent Communication** 🌐

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/aip-protocol/aip-core/releases/tag/v1.0.0)
[![License](https://img.shields.io/badge/license-Dual%20License-green.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D16.0.0-green.svg)](https://nodejs.org)
[![Python](https://img.shields.io/badge/python-3.9%2B-blue.svg)](https://python.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Definitions-blue.svg)](./src/index.d.ts)
[![Tests](https://img.shields.io/badge/tests-538%2B-brightgreen.svg)](tests/)
[![Spec](https://img.shields.io/badge/spec-ABNF%20%2B%20Proto-orange.svg)](docs/FORMAL_GRAMMAR_ABNF.md)

📧 **Contact**: [381288868@qq.com](mailto:381288868@qq.com) | For inquiries, feedback & collaboration

---

## What is AIP?

**AIP (Agent Interoperability Protocol)** is an open, industry-standard protocol that enables **seamless communication between AI Agents built on different frameworks**.

Think of it as **HTTP for Agent Communication** or **USB-C for Agent Interoperability**.

### The Problem

```
Before AIP:
┌──────────┐   ┌──────────┐   ┌──────────┐
│ LangChain│   │  CrewAI  │   │ AutoGen  │
│          │   │          │   │          │
│ Own lang │   │ Own lang │   │ Own lang │
└────┬─────┘   └────┬─────┘   └────┬─────┘
     ❌ Cannot communicate!
```

### The Solution

```
With AIP:
LangChain ←→ AIP ←→ CrewAI ←→ AIP ←→ AutoGen
    ✅ All can understand each other!
```

---

## Key Features

| Feature | Description | Status |
|---------|-------------|--------|
| **26 Intent Types** | Complete taxonomy of agent interaction patterns | ✅ |
| **12 Role Types** | Standardized roles with hierarchy & capabilities | ✅ |
| **5-Layer Security** | Transport + Auth + Signing + E2EE + RBAC | ✅ |
| **Native Streaming** | SSE/WebSocket with backpressure control | ✅ |
| **Version Negotiation** | Automatic backward compatibility | ✅ |
| **Standardized Errors** | 9 categories, 61 error codes | ✅ |
| **Gateway System** | Routing, metrics, agent registry | ✅ |
| **Adapter Interface** | Easy framework integration (IAIPAdapter) | ✅ |
| **Dual SDKs** | JavaScript (Node.js) + Python implementations | ✅ |
| **Protocol Buffers** | Binary format for high-performance scenarios | ✅ |
| **Formal Grammar** | ABNF specification (RFC 5234 compliant) | ✅ |

---

## Quick Start

### JavaScript / Node.js

```bash
# Install
npm install @aip-protocol/core

# Run conformance tests
npm test
```

```javascript
const { createGateway, createMessage, IntentType } = require('@aip-protocol/core');

// Create gateway & register adapters
const gateway = createGateway();
gateway.registerAdapter(new LangChainAdapter());
gateway.registerAdapter(new CrewAIAdapter());

// Send cross-framework message! 🚀
const response = await gateway.send(
  createMessage({
    intentType: IntentType.QUERY,
    content: 'Analyze this document',
  }),
  {
    sourceFramework: 'langchain',
    to: { agentId: 'agent:writer', framework: 'crewai' },
  }
);

console.log(response.payload.content[0].body);
```

### Python

```bash
# Install (from source - PyPI coming soon)
pip install -e sdk/python/[dev]

# Run tests
pytest sdk/python/tests/ -v
```

```python
from aip_protocol import (
    create_gateway,
    create_message,
    IntentType,
    AgentIdentity,
    RoleType,
)
import asyncio

async def main():
    # Create and configure gateway
    gateway = create_gateway(enable_validation=True)
    
    # Register adapters
    gateway.register_adapter(LangChainAdapter())
    
    # Start gateway
    await gateway.start()
    
    try:
        # Send message!
        response = await gateway.send(
            create_message(
                intent_type=IntentType.QUERY,
                content="Analyze this document",
                source=AgentIdentity(agentId="agent:analyzer", framework="langchain"),
                destination=AgentIdentity(agentId="agent:writer", framework="crewai"),
                role=RoleType.COORDINATOR,
            )
        )
        
        print(f"Response: {response.content[0].body}")
        
    finally:
        await gateway.stop()

asyncio.run(main())
```

**That's it!** Two different frameworks communicating seamlessly through AIP.

---

## Documentation

| Document | Description | Link |
|----------|-------------|------|
| **Full Specification** | Complete v1.0 standard (2000+ lines) | [SPECIFICATION_V1.md](./docs/AIP_PROTOCOL_SPECIFICATION_V1.md) |
| **Formal Grammar (ABNF)** | RFC 5234 compliant grammar definition | [FORMAL_GRAMMAR_ABNF.md](./docs/FORMAL_GRAMMAR_ABNF.md) |
| **Protocol Buffers** | Binary serialization format (.proto) | [aip_protocol.proto](./protos/aip_protocol.proto) |
| **Quick Start Guide** | Get running in 5 minutes | [QUICK_START_GUIDE.md](./docs/QUICK_START_GUIDE.md) |
| **Security Guide** | Enterprise-grade security best practices | [SECURITY_GUIDE.md](./docs/SECURITY_GUIDE.md) |
| **Security Advisory** | Vulnerability reporting process | [SECURITY_ADVISORY.md](./docs/SECURITY_ADVISORY.md) |
| **FAQ** | Frequently asked questions | [FAQ.md](./docs/FAQ.md) |

---

## Supported Frameworks

| Framework | Adapter Status | Maintainer |
|-----------|---------------|------------|
| **LangChain/LangGraph** | ✅ Complete | Community |
| **CrewAI** | ✅ Complete | Community |
| **AutoGen** | 🚧 In Progress | Community |
| **Semantic Kernel** | 📋 Planned | Community |
| **Google ADK** | 📋 Planned | Community |

*Want to add your framework? See [Adapter Implementation Guide](./docs/AIP_PROTOCOL_SPECIFICATION_V1.md#12-adapter-interface)*

---

## Dual Licensing Model

AIP uses a **Dual Licensing Model** to support both open-source innovation and sustainable commercial development:

### Option 1: Community License (FREE) ✨

**For:** Individuals, Open-source projects, Academic use, Non-commercial  
**Terms:** MIT License  
**Restrictions:** No commercial use by organizations with >$1M revenue

### Option 2: Commercial License 💼

**For:** Companies, Enterprise, SaaS, Proprietary products  

| Tier | Revenue | Price | Support |
|------|---------|-------|---------|
| Startup | < $1M | $999/yr | Email |
| Business | $1M-$10M | $4,999/yr | Business Hours |
| Enterprise | $10M-$100M | $19,999/yr | 24×7 |
| Enterprise+ | > $100M | Custom | Dedicated Team |

See full [LICENSE](./LICENSE) file for details.

## 📧 Contact

| Purpose | Contact | Description |
|---------|---------|-------------|
| **Technical Support** | [381288868@qq.com](mailto:381288868@qq.com) | Usage questions, integration help, bug reports |
| **Commercial Licensing** | [381288868@qq.com](mailto:381288868@qq.com) | Enterprise licensing, deployment, customization |
| **Security Issues** | [381288868@qq.com](mailto:381288868@qq.com) | Vulnerability reports (please do NOT disclose publicly) |
| **GitHub Issues** | [Issues](https://github.com/aip-protocol/aip-core/issues) | Bug reports, feature requests |

> 📮 **Email**: `381288868@qq.com`  
> 💬 Feel free to reach out! I'll respond as soon as possible.

---

## Project Structure

```
packages/aip-protocol/
├── src/                          # JavaScript SDK (Reference Implementation)
│   ├── protocol/                 # Core protocol definitions
│   ├── security/                 # Security module (5-layer architecture)
│   ├── streaming/                # Streaming support
│   ├── gateway/                  # Gateway system
│   └── adapters/                 # Adapter interface
├── sdk/
│   └── python/                   # Python SDK (Independent Implementation)
├── protos/                       # Protocol Buffers definitions
├── tests/                        # Test suites (538+ tests)
├── docs/                         # Documentation
├── examples/                     # Usage examples
├── cli.cjs                       # Command-line tool
├── LICENSE                       # Dual license file
└── README.md                     # This file
```

---

## Roadmap

### v1.1 (Q2 2026)
- [ ] gRPC transport support
- [ ] Protocol Buffers binary format (code generation)
- [ ] Web Playground (debugger)
- [ ] VS Code extension (LSP)

### v1.2 (Q3 2026)
- [ ] Federation support (cross-org)
- [ ] Schema Registry service
- [ ] Official Rust SDK
- [ ] Performance benchmarks dashboard

### v2.0 (Q4 2026)
- [ ] Graph-based protocol (multi-agent topologies)
- [ ] Federated identity
- [ ] Edge computing support
- [ ] W3C/IETF standardization submission

---

## Stats

```
📦 Total Files:      35+
📝 Code:             10500+ lines (JS + Python)
📄 Documentation:    15000+ lines
✅ Test Cases:        538+ (JS: 388+, Python: 150+)
   ├─ Conformance Tests: 420+
   └─ Integration Tests: 32+
📚 Examples:         2 complete demos
🎯 Error Codes:       61 (9 categories)
🔒 Security Layers:   5-Layer Architecture
📡 Intents:           26
👥 Roles:             12
🔄 Implementations:   2 (JavaScript + Python)
📋 Formal Specs:      ABNF + Protocol Buffers
📊 Interop Score:     100% (all tests passed)
```

---

## Contributing

We welcome contributions! Please see:

- [Adapter Development Guide](./docs/AIP_PROTOCOL_SPECIFICATION_V1.md#12-adapter-interface)
- [Protocol Specification](./docs/AIP_PROTOCOL_SPECIFICATION_V1.md)

### How to Contribute

```bash
# Clone project (source release, no npm install needed)
git clone https://github.com/aip-protocol/aip-core.git
cd aip-core

# Make changes
# Add tests (conformance suite must pass!)

# Run tests
node cli.cjs validate <file>   # Validate AIP messages
node cli.cjs security-check    # Run security diagnostics
```

---

## Acknowledgments

- Inspired by HTTP/2, gRPC, WebSocket standards
- Built on the shoulders of Node.js and Python ecosystems
- Enterprise-grade security with 5-layer architecture
- Community contributors worldwide

---

⭐ If this project helped you, please give it a star!

---

**Built with ❤️ by the AIP Protocol Team**

*Enabling the future of Agent interoperability*

---

## 📬 Get in Touch

🔹 **Email**: [381288868@qq.com](mailto:381288868@qq.com)  
🔹 **For**: Technical inquiries | Business collaboration | Bug reports | Security issues  
🔹 **Response time**: Usually within 24 hours

> 💡 Any questions or suggestions? Feel free to email me!

