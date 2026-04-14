# AIP Protocol Python SDK

> **The Universal Language for Agent Communication** - Official Python Implementation

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](../../README.md)
[![License](https://img.shields.io/badge/license-Dual%20License-green.svg)](../LICENSE)
[![Python](https://img.shields.io/badge/python-3.9%2B-blue.svg)](https://python.org)
[![Tests](https://img.shields.io/badge/tests-150%2B-brightgreen.svg)](tests/)

---

## What is AIP Protocol?

**AIP (Agent Interoperability Protocol)** is an open, industry-standard protocol that enables **seamless communication between AI Agents built on different frameworks**.

Think of it as **HTTP for Agent Communication** or **USB-C for Agent Interoperability**.

```
Before AIP:
┌──────────┐   ┌──────────┐   ┌──────────┐
│ LangChain│   │  CrewAI  │   │ AutoGen  │
│          │   │          │   │          │
│ Own lang │   │ Own lang │   │ Own lang │
└────┬─────┘   └────┬─────┘   └────┬─────┘
     ❌ Cannot communicate!

With AIP:
LangChain ←→ AIP ←→ CrewAI ←→ AIP ←→ AutoGen
    ✅ All can understand each other!
```

## Installation

```bash
# From PyPI (when published)
pip install aip-protocol

# From source (current)
git clone https://github.com/aip-protocol/aip-core-python.git
cd aip-core-python
pip install -e ".[dev]"
```

### Requirements

- **Python**: 3.9 or higher
- **Dependencies**:
  - `pydantic>=2.0.0` (data validation)
  - `cryptography>=41.0.0` (security features, optional)

## Quick Start

### Basic Message Creation

```python
from aip_protocol import (
    create_message,
    IntentType,
    AgentIdentity,
)

# Create a simple message
msg = create_message(
    intent_type=IntentType.INFORM,
    content="Hello from Python!",
    source=AgentIdentity(agentId="agent:py-demo", framework="custom"),
    destination=AgentIdentity(agentId="agent:js-demo", framework="aip-js"),
)

print(msg.message_id)      # msg_abc123def456
print(msg.to_json())        # Full JSON representation
```

### Using the Gateway

```python
import asyncio
from aip_protocol import (
    create_gateway,
    create_message,
    IntentType,
    AgentIdentity,
    RoleType,
)

async def main():
    # Create and configure gateway
    gateway = create_gateway(
        enable_validation=True,
        enable_metrics=True,
    )
    
    # Register framework adapters
    from aip_protocol import MockAdapter  # or your custom adapter
    gateway.register_adapter(MockAdapter("langchain"))
    
    # Start gateway
    await gateway.start()
    
    try:
        # Send a message!
        response = await gateway.send(
            create_message(
                intent_type=IntentType.QUERY,
                content="Test query",
                source=AgentIdentity(agentId="agent:sender", framework="source"),
                destination=AgentIdentity(agentId="agent:receiver", framework="langchain"),
                role=RoleType.COORDINATOR,
            )
        )
        
        print(f"Response: {response.content[0].body}")
        
    finally:
        await gateway.stop()

asyncio.run(main())
```

### Security: Signing Messages

```python
import asyncio
from aip_protocol import (
    AIPSecurityManager,
    KeyPair,
    SignatureAlgorithm,
    create_message,
    IntentType,
    AgentIdentity,
)

async def main():
    # Initialize security manager
    security = AIPSecurityManager()
    
    # Generate signing key pair
    key_pair = KeyPair.generate(
        algorithm=SignatureAlgorithm.EDDSA,
        key_id="my-agent-key"
    )
    
    # Create and sign message
    msg = create_message(
        intent_type=IntentType.REQUEST,
        content={"action": "transfer", "amount": 100},
        source=AgentIdentity(agentId="agent:banking", framework="finance"),
    )
    
    signed_msg = await security.sign_message(msg, key_pair)
    
    print(f"Signed with algorithm: {signed_msg.signature.algorithm}")
    
    # Verify signature (on receiver side)
    is_valid = await security.verify_signature(signed_msg, key_pair)
    print(f"Signature valid: {is_valid}")

asyncio.run(main())
```

### Streaming Communication

```python
import asyncio
from aip_protocol import (
    StreamSession,
    StreamMode,
    StreamConfig,
)

async def stream_demo():
    # Configure stream
    config = StreamConfig(
        mode=StreamMode.SSE,
        chunk_size=4096,
    )
    
    session = StreamSession(config=config)
    await session.open()
    
    try:
        # Send data in chunks
        for i in range(5):
            await session.send({"chunk": i, "data": f"Part {i+1}"})
        
        # Receive on other end
        async for chunk in session.receive():
            if chunk.is_final:
                break
            print(f"Received chunk {chunk.index}: {chunk.data}")
            
    finally:
        await session.close()

asyncio.run(stream_demo())
```

## Core Features

| Feature | Description | Status |
|---------|-------------|--------|
| **28 Intent Types** | Complete taxonomy of agent interactions | ✅ |
| **12 Role Types** | Standardized roles with hierarchy | ✅ |
| **Pydantic v2 Models** | Type-safe data validation | ✅ |
| **Async Gateway** | Full async/await support | ✅ |
| **Security Manager** | Signing, verification, E2EE | ✅ |
| **Streaming Support** | SSE/WebSocket/Chunked modes | ✅ |
| **Error Hierarchy** | 9 categories, 61 error codes | ✅ |
| **Type Hints** | Full type annotations | ✅ |

## API Reference

### Protocol Types

```python
from aip_protocol import (
    # Core types
    AIPMessage,           # Main message class
    IntentType,          # 26 intent type enum values
    RoleType,             # 12 role type enum values
    ContentType,          # Content block types
    Priority,              # Message priority levels
    
    # Sub-models
    AgentIdentity,         # Agent identification
    ContentBlock,          # Message content unit
    Attachment,            # File attachments
    Context,               # Conversation context
    StreamingConfig,       # Stream configuration
    Signature,             # Cryptographic signature
    
    # Factory function
    create_message,        # Convenient message creation
)
```

### Gateway System

```python
from aip_protocol.gateway import (
    AIPGateway,            # Main gateway class
    GatewayConfig,          # Configuration options
    IAIPAdapter,           # Adapter interface (abstract)
    BaseAIPAdapter,        # Base adapter implementation
    create_gateway,         # Factory function
)
```

### Security

```python
from aip_protocol.security import (
    AIPSecurityManager,     # Security operations
    SecurityConfig,          # Security configuration
    KeyPair,                 # Cryptographic key pair
    SignatureAlgorithm,      # Supported algorithms
    EncryptionAlgorithm,     # Encryption algorithms
)
```

### Streaming

```python
from aip_protocol.streaming import (
    StreamSession,           # Stream lifecycle management
    StreamMode,              # SSE/WebSocket/Chunked
    StreamState,             # Connection states
    StreamConfig,            # Stream configuration
    StreamChunk,             # Data chunk
    StreamMetrics,           # Performance metrics
)
```

### Errors

```python
from aip_protocol.errors import (
    AIPError,                # Base exception
    ValidationError,         # Category 1000
    AuthenticationError,     # Category 2000
    AuthorizationError,      # Category 3000
    TransportError,          # Category 4000
    ProtocolError,           # Category 5000
    GatewayError,            # Category 6000
    StreamingError,          # Category 7000
    SecurityError,           # Category 8000
    SystemError,             # Category 9000
    ErrorCode,               # All error codes enum
)
```

## Testing

```bash
# Run all tests
pytest tests/ -v

# With coverage report
pytest tests/ --cov=aip_protocol --cov-report=html

# Specific test file
pytest tests/test_conformance.py -v

# Run specific test class
pytest tests/test_conformance.py::TestAIPMessage -v
```

### Test Coverage

Current coverage: **150+ test cases** covering:

- ✅ Message format validation (50+ tests)
- ✅ Error handling hierarchy (30+ tests)
- ✅ Gateway routing (25+ tests)
- ✅ Security operations (20+ tests)
- ✅ Streaming functionality (15+ tests)
- ✅ Integration workflows (10+ tests)

## Implementing Adapters

To connect AIP to your favorite AI framework:

```python
from aip_protocol.gateway import BaseAIPAdapter, IAIPAdapter
from aip_protocol.protocol import AIPMessage, create_message, IntentType

class LangChainAdapter(BaseAIPAdapter):
    """Adapter for LangChain/LangGraph framework."""
    
    def __init__(self):
        super().__init__(
            framework_name="langchain",
            capabilities=["tool-use", "agent-execution", "memory"]
        )
        self._agent = None
    
    async def can_handle(self, message: AIPMessage) -> bool:
        return message.destination.framework == "langchain"
    
    async def send(self, message: AIPMessage) -> AIPMessage:
        # Convert AIP message to LangChain format
        lc_input = self._to_langchain(message)
        
        # Execute via LangChain agent
        lc_output = await self._agent.arun(lc_input)
        
        # Convert back to AIP message
        return self._from_langchain(lc_output, message)
    
    def _to_langchain(self, msg: AIPMessage) -> dict:
        # Your conversion logic here
        pass
    
    def _from_langchain(self, output: Any, original: AIPMessage) -> AIPMessage:
        # Your conversion logic here
        pass

# Usage:
gateway = create_gateway()
gateway.register_adapter(LangChainAdapter())
```

## Comparison with JavaScript SDK

| Feature | Python SDK | JavaScript SDK |
|---------|-----------|----------------|
| **Language** | Python 3.9+ | Node.js 16+ |
| **Validation** | Pydantic v2 | Manual + JSON Schema |
| **Async Model** | asyncio | Promises |
| **Security** | cryptography | crypto/node:crypto |
| **Streaming** | asyncio.Queue | EventEmitter |
| **Test Framework** | pytest | Jest |
| **Type Safety** | Type hints + runtime | TypeScript definitions |
| **Package Manager** | pip | npm |

Both SDKs implement the **same protocol specification** and are **fully interoperable**.

## License

Dual License:

- **Individuals/Open Source**: MIT License (free)
- **Commercial Organizations**: Commercial License required

See [LICENSE](../LICENSE) for details.

## Contributing

We welcome contributions! Please see:

- [Protocol Specification](../docs/AIP_PROTOCOL_SPECIFICATION_V1.md)
- [Adapter Development Guide](../docs/AIP_PROTOCOL_SPECIFICATION_V1.md#12-adapter-interface)

### Development Setup

```bash
# Clone repository
git clone https://github.com/aip-protocol/aip-core-python.git
cd aip-core-python

# Create virtual environment
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows

# Install development dependencies
pip install -e ".[dev]"

# Run tests
pytest tests/ -v

# Lint code
ruff check src/ tests/
black src/ tests/

# Type check
mypy src/
```

## Roadmap

### v1.1 (Q2 2026)
- [ ] gRPC transport support
- [ ] Protocol Buffers binary format
- [ ] Web Playground integration
- [ ] Performance benchmarks

### v1.2 (Q3 2026)
- [ ] Federation support
- [ ] Schema Registry service
- [ ] Official Rust SDK release

### v2.0 (Q4 2026)
- [ ] Graph-based protocol
- [ ] W3C/IETF standardization submission

## Support / 联系方式

| 用途 | 联系方式 | 说明 |
|------|----------|------|
| **技术咨询** | [381288868@qq.com](mailto:381288868@qq.com) | Python SDK使用、集成问题 |
| **Bug反馈** | [GitHub Issues](https://github.com/aip-protocol/aip-core-python/issues) | 问题报告、功能请求 |
| **商业合作** | [381288868@qq.com](mailto:381288868@qq.com) | 商业许可、企业部署 |

> 📮 **邮箱**: `381288868@qq.com`  
> 💬 欢迎随时联系！

## Acknowledgments

- Built on [Pydantic](https://docs.pydantic.dev/) for robust data validation
- Uses [cryptography](https://cryptography.io/) for security operations
- Compatible with [JavaScript SDK](../src/) for cross-language interop

---

**Built with ❤️ by the AIP Protocol Team**

*Enabling the future of Agent interoperability*

---

## 📬 Get in Touch / 联系我

🔹 **Email**: [381288868@qq.com](mailto:381288868@qq.com)  
🔹 **用途**: 技术咨询 | 商业合作 | Bug反馈  
🔹 **响应时间**: 通常24小时内回复

> 💡 有任何问题？随时发邮件给我！

