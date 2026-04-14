# AIP Protocol Specification v1.0 (Standard Edition)

> **Version**: 1.0.0 (Final)
> **Status**: dev
> **Date**: 2026-04-14
> **License**: Dual License (MIT for individuals / Commercial for organizations)

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Introduction & Motivation](#2-introduction--motivation)
3. [Protocol Overview](#3-protocol-overview)
4. [Core Data Model](#4-core-data-model)
5. [Intent Type System](#5-intent-type-system)
6. [Role System](#6-role-system)
7. [Security Architecture](#7-security-architecture)
8. [Streaming Communication](#8-streaming-communication)
9. [Version Management](#9-version-management)
10. [Error Handling](#10-error-handling)
11. [Gateway Architecture](#11-gateway-architecture)
12. [Adapter Interface](#12-adapter-interface)
13. [Conformance Requirements](#13-conformance-requirements)
14. [Implementation Guide](#14-implementation-guide)
15. [Appendices](#15-appendices)

---

## 1. Executive Summary

### What is AIP?

**AIP (Agent Interoperability Protocol)** is an open, industry-standard protocol that enables **seamless communication between AI Agents built on different frameworks**.

### The Problem

```
Current State: The "Tower of Babel" in Agent Ecosystem
┌─────────────────────────────────────────────────────┐
│                                                     │
│   ┌──────────┐   ┌──────────┐   ┌──────────┐       │
│   │ LangChain│   │  CrewAI  │   │ AutoGen  │       │
│   │          │   │          │   │(Microsoft)│      │
│   │ Own format│   │Own format│   │Own format│       │
│   └────┬─────┘   └────┬─────┘   └────┬─────┘       │
│        │               │               │              │
│        ❌ Cannot communicate! Each speaks its own language ❌│
│                                                     │
│   Result: Users locked into single framework         │
│           Developers reinventing the wheel             │
│           Innovation stifled by fragmentation          │
└─────────────────────────────────────────────────────┘
```

### The Solution

```
With AIP:
┌─────────────────────────────────────────────────────┐
│                                                     │
│   LangChain ←→ AIP ←→ CrewAI ←→ AIP ←→ AutoGen    │
│      ↕            ↕            ↕                   │
│   All can understand each other! ✅                  │
│                                                     │
│   Benefits:                                          │
│   ✓ Best tool combination                            │
│   ✓ No vendor lock-in                               │
│   ✓ Focus innovation, not infrastructure              │
│   ✓ Thriving ecosystem for all                       │
│                                                     │
│   AIP = HTTP for Agent Communication                 │
│   AIP = USB-C for Agent Interoperability             │
└─────────────────────────────────────────────────────┘
```

### Key Innovations

| Innovation | Description | Impact |
|------------|-------------|--------|
| **Intent Type System** | 26 standardized interaction patterns | First protocol to model agent cognition |
| **Capability Negotiation** | Automatic feature discovery between agents | Zero-configuration interop |
| **Dual-Layer Security** | Transport + Message + Authorization | Enterprise-grade security |
| **Native Streaming** | Built-in streaming with backpressure | Real-time agent collaboration |
| **Version Negotiation** | Automatic backward compatibility | Future-proof protocol evolution |

---

## 2. Introduction & Motivation

### 2.1 Why Do We Need AIP?

The AI Agent ecosystem is experiencing rapid fragmentation:

| Framework | Strength | Weakness |
|-----------|----------|----------|
| **LangChain** | RAG, Tool chaining | Complex multi-agent orchestration |
| **CrewAI** | Role-based collaboration | Limited to sequential/hierarchical flows |
| **AutoGen** | Multi-turn debate/dialogue | Heavy Microsoft ecosystem dependency |
| **Semantic Kernel** | Plugin architecture | Smaller community |
| **Custom/Proprietary** | Domain-specific | Cannot interoperate |

**Developers want**: Use LangChain for RAG + CrewAI for task delegation + AutoGen for debate → **But they can't work together!**

AIP solves this by providing a **universal language** that all frameworks can speak.

### 2.2 Design Philosophy

```
AIP Design Principles:

1️⃣ Minimum Common Semantics
   - Only define concepts all frameworks share
   - Don't introduce framework-specific features
   - Like HTTP's RESTful principles

2️⃣ Progressive Enhancement
   - Base layer: All frameworks MUST support
   - Extension layer: Optional advanced features
   - Like HTML5 progressive enhancement

3️⃣ Transport Agnostic
   - HTTP/gRPC/WebSocket/Message Queue
   - In-process calls
   - Any transport works

4️⃣ Bidirectional Adaptation
   - Framework → AIP (outbound)
   - AIP → Framework (inbound)
   - Full round-trip fidelity

5️⃣ Zero Dependency Core
   - Protocol spec itself has no library dependencies
   - Reference implementations are minimal
```

### 2.3 Relation to Other Protocols

```
Protocol Hierarchy:

┌─────────────────────────────────────────────────┐
│              Application Layer                  │
│                                                 │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │ CKEP     │  │ MCP       │  │ Business     │  │
│  │(Knowledge│  │(Model     │  │ Protocols   │  │
│  │ Exchange)│  │ Context)  │  │             │  │
│  └────┬─────┘  └────┬─────┘  └─────┬───────┘  │
│         │              │              │          │
│         └──────────────┼──────────────┘          │
│                        ▼                          │
│  ┌───────────────────────────────────────────┐  │
│  │              ★ AIP ★                      │  │
│  │    Agent Interoperability Protocol        │  │
│  │                                         │  │
│  │  Unified message / semantics / patterns   │  │
│  └─────────────────────┬─────────────────────┘  │
│                      ▼                          │
│  ┌───────────────────────────────────────────┐  │
│  │           Transport Layer                  │  │
│  │  HTTP / WebSocket / gRPC / IPC / MQ      │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘

Key Distinction:
- CKEP = Cross-org knowledge exchange (WHAT to exchange)
- MCP  = Model Context Protocol (Tool calling)
- AIP  = Agent interoperability (HOW to communicate)

AIP is the FOUNDATION. CKEP and MCP build ON TOP of AIP!
```

---

## 3. Protocol Overview

### 3.1 Core Concepts

#### Message Lifecycle

```
Sender Agent                    AIP Gateway                    Receiver Agent
     │                              │                              │
     │  1. Native Message            │                              │
     │─────────────────────────────>│                              │
     │                              │                              │
     │                    2. Convert to AIP Format             │
     │                    (via Adapter.toAIP())             │
     │                              │                              │
     │                    3. Validate Message               │
     │                    (Schema + Rules)                │
     │                              │                              │
     │                    4. Route Decision                │
     │                    (Who should receive?)           │
     │                              │                              │
     │                    5. Capability Negotiation        │
     │                    (What features in common?)       │
     │                              │                              │
     │  6. AIP Message ────────────────>│  7. Convert to Native     │
     │                              │     (via Adapter.fromAIP())│
     │                              │─────────────────────────────>│
     │                              │                              │
     │  8. Response <────────────────│<──────────────────────────│
     │<─────────────────────────────│                              │
     │                              │                              │
```

#### Transport Options

| Transport | Use Case | Latency | Complexity |
|----------|----------|--------|------------|
| **HTTP/1.1 + SSE** | Server streaming, simple clients | Medium | Low |
| **WebSocket** | Real-time bidirectional | Low | Medium |
| **HTTP/2 Streams** | High-performance streaming | Low | Medium |
| **gRPC** | Microservices, typed contracts | Very Low | High |
| **Message Queue** | Async, reliable delivery | High | Low |
| **In-process** | Same process, zero network | None | None |

### 3.2 Quick Start Example

```javascript
// Install: npm install @aip-protocol/core

const { createGateway, createMessage } = require('@aip-protocol/core');

// 1. Create gateway
const gateway = createGateway({
  enableValidation: true,
  enableMetrics: true,
});

// 2. Register framework adapters
gateway.registerAdapter(new LangChainAdapter());
gateway.registerAdapter(new CrewAIAdapter());

// 3. Register agents
await gateway.registerAgent({
  id: 'agent:researcher',
  name: 'Research Agent',
  framework: 'langchain',
  endpoint: { url: 'http://localhost:3001/aip' },
  nativeCapabilities: [
    { name: 'web_search', description: 'Search the web' },
    { name: 'summarize', description: 'Summarize documents' },
  ],
});

await gateway.registerAgent({
  id: 'agent:writer',
  name: 'Writer Agent',
  framework: 'crewai',
  endpoint: { url: 'http://localhost:3002/aip' },
});

// 4. Send cross-framework message!
const response = await gateway.send(
  // This is a LangChain HumanMessage
  new HumanMessage({ content: 'Research AI trends in 2026' }),
  {
    sourceFramework: 'langchain',
    to: { agentId: 'agent:writer', framework: 'crewai' },
    expectReply: true,
    timeout: 60000,
  }
);

console.log('✅ Received response from CrewAI agent:');
console.log(response.payload.content[0]?.body);
```

**That's it!** Two different frameworks communicating seamlessly through AIP.

---

## 4. Core Data Model

### 4.1 Universal Message Format (AIPMessage)

Every AIP-compliant message MUST follow this structure:

```javascript
{
  // ===== HEADER (Required) =====
  header: {
    // Identity
    messageId: "msg_uuid_v4",           // Globally unique
    conversationId: "conv_uuid",        // Shared across conversation
    parentId: null | "parent_msg_id",  // For replies/references

    // Timestamps
    timestamp: 1713100000000,          // Unix ms
    expiresAt: 1713103600000,         // Optional TTL

    // Sender
    from: {
      agentId: "agent:researcher",
      framework: "langchain",          // Source framework
      orgId: "org:company-a",
      instanceId: "inst_abc123",
    },

    // Recipient
    to: {
      agentId: "agent:reviewer",
      framework: "*",                  // * = any framework
    },

    // Protocol metadata
    protocolVersion: "1.0.0",
    messageType: "request",            // request | response | event | error

    // Security
    security: {
      signed: true,
      encrypted: false,
      signature: "crypto_signature",
    },

    // Metadata
    metadata: {
      priority: "normal",             // low | normal | high | critical
      requiresAck: true,
      correlationId: "corr_xyz",     // For request-response matching
      traceId: "trace_abc",          // Distributed tracing
    },
  },

  // ===== PAYLOAD (Core) =====
  payload: {
    // Intent (THE HEART OF AIP!)
    intent: {
      type: "query",                 // See Section 5
      confidence: 0.95,
      naturalLanguage: "What is AI?",
      structured: { action: "ask_question" },
    },

    // Content (Multi-modal support)
    content: [
      {
        type: "text",                // text | image | audio | video | file | structured_data
        mimeType: "text/plain",
        body: "According to my analysis...",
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

    // Context (Conversation state)
    context: {
      summary: "We discussed X earlier...",
      sharedState: { currentDoc: "contract.pdf" },
      references: [{ uri: "knowledge://law/123", relevance: 0.9 }],
    },

    // Capabilities (What I can do / What I need)
    capabilities: {
      offered: [{ id: "cap:analysis", name: "Document Analysis" }],
      requested: [{ id: "cap:legal_kb", required: true }],
    },
  },

  // ===== CONTROL (Status) =====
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

### 4.2 Content Types

```javascript
content: [
  // Text content
  {
    type: "text",
    mimeType: "text/plain",          // or text/markdown, text/html
    body: "Hello World",
    format: "plain",                // or markdown, html
  },

  // Binary file reference
  {
    type: "file",
    mimeType: "application/pdf",
    reference: "file://document.pdf", // URL or data URI
    name: "Annual Report.pdf",
    size: 2048576,                // bytes
    hash: "sha256:abcdef123456...", // Integrity check
  },

  // Structured data
  {
    type: "structured_data",
    mimeType: "application/json",
    schema: "analysis-result-v1",   // Schema identifier
    body: {
      riskScore: 0.75,
      findings: [...],
    },
  },
]
```

---

## 5. Intent Type System

### 5.1 The 26 Standard Intents

This is AIP's **most innovative contribution** – a complete taxonomy of agent interaction patterns.

#### Category 1: Basic Communication (6 intents)

| Intent | When to Use | Example |
|--------|-------------|---------|
| `INFORM` | Stating facts/info | "I've completed the analysis" |
| `QUERY` | Asking questions | "What does clause 123 say?" |
| `COMMAND` | Giving instructions | "Analyze this document" |
| `COMMIT` | Agreeing/promising | "I'll handle this task" |
| `REJECT` | Declining | "I cannot accept this request" |
| `CLARIFY` | Asking for clarification | "What do you mean by 'analyze'?" |

#### Category 2: Task Collaboration (6 intents)

| Intent | When to Use | Example |
|--------|-------------|---------|
| `DELEGATE` | Assigning tasks | CrewAI Task → Another Agent |
| `ACCEPT_TASK` | Confirming acceptance | "Task received, starting now" |
| `PROGRESS` | Reporting progress | "60% done, working on section 3" |
| `SUBMIT_RESULT` | Delivering results | "Analysis complete: 15 entities found" |
| `REQUEST_HELP` | Asking for assistance | "Stuck on legal interpretation" |
| `PROVIDE_HELP` | Offering help | "Let me explain this concept..." |

#### Category 3: Cognitive Collaboration (5 intents) ⭐

| Intent | When to Use | Example |
|--------|-------------|---------|
| `ARGUE` | Presenting viewpoint | "Solution A has lower risk" |
| `CHALLENGE` | Objecting/questioning | "But cost is 3x higher!" |
| `AGREE` | Concurring | "Valid point about costs" |
| `SYNTHESIZE` | Combining views | "Hybrid approach: A core + B details" |
| `VOTE` | Decision making | "My scores: A=8, B=6, C=9" |

#### Category 4: Control Flow (5 intents)

| Intent | When to Use | Example |
|--------|-------------|---------|
| `HANDOFF` | Transferring control | "Passing to legal expert now" |
| `REQUEST_TAKEOVER` | Requesting control | "Let me handle this instead" |
| `ABORT` | Cancelling operation | "User cancelled, stop immediately" |
| `SUSPEND` | Pausing temporarily | "Waiting for user input" |
| `RESUME` | Resuming after pause | "Continuing execution" |

#### Category 5: System (4 intents)

| Intent | When to Use | Example |
|--------|-------------|---------|
| `HEARTBEAT` | Keep-alive | Periodic ping |
| `DISCOVER` | Finding agents | "Who can do document analysis?" |
| `REGISTER` | Announcing capabilities | "I'm a research agent with web search" |
| `ERROR` | Reporting errors | "Processing failed: OOM" |

### 5.2 Why This Matters

**Before AIP**: Agents communicated via opaque strings like "process this"
**After AIP**: Agents communicate with semantic intent like `DELEGATE{task: analyze, expectedOutput: report}`

Benefits:
1. **Routers can make intelligent decisions** based on intent type
2. **Debugging is easier** – you know WHAT the agent wants to do
3. **Policy enforcement** – you can allow/block specific intent types
4. **Analytics** – measure which intent patterns are most common

---

## 6. Role System

### 6.1 Standard Roles

| Role | Responsibility | Framework Equivalent |
|------|---------------|---------------------|
| `SYSTEM` | Infrastructure/platform | Gateway, Logger |
| `USER` | End human user | N/A |
| `ASSISTANT` | General-purpose assistant | Chat-like interface |
| `AGENT` | Autonomous entity | Any Agent instance |
| `COORDINATOR` | Orchestrates other agents | LangGraph State Machine, CrewAI Manager |
| `WORKER` | Executes tasks | LangChain Tool executor, CrewAI Worker |
| `REVIEWER` | Quality control | Custom QA Agent |
| `EXPERT` | Domain knowledge | Legal/Medical Expert |
| `DELEGATOR` | Assigns tasks | Task decomposer |
| `OBSERVER` | Read-only monitoring | Debugger, Auditor |
| `MEDIATOR` | Resolves conflicts | Dispute resolver |
| `ARBITRATOR` | Final decision maker | Judge |

### 6.2 Role Hierarchy & Capabilities

Roles have a hierarchy (lower number = higher privilege):

```
SYSTEM (0) > ARBITRATOR (1) > COORDINATOR (2)
         > DELEGATOR (3) > EXPERT (4)
         > REVIEWER (5) > WORKER (6) > AGENT (7) > ASSISTANT (8)
         > USER (9) > OBSERVER (10) > MEDIATOR (11)
```

Each role has defined capabilities:
- `COORDINATOR`: [`create_task`, `route_message`, `coordinate_workflow`, `access_global_state`]
- `DELEGATOR`: [`delegate_task`, `monitor_progress`, `handle_exceptions`]
- `WORKER`: [`execute_task`, `report_progress`, `submit_result`]
- `EXPERT`: [`provide_domain_knowledge`, `validate_content`, `answer_questions`]
- `REVIEWER`: [`review_work`, `request_revision`, `quality_assurance`]

Use `RoleType.hasCapability(role, capability)` to check permissions.

---

## 7. Security Architecture

### 7.1 Defense-in-Depth Model

AIP implements **5 layers of security**:

```
Layer 1: Transport Security
├── TLS 1.3 encryption
├── Certificate pinning
└── Network-level auth

Layer 2: Authentication
├── JWT tokens (RS256/ED25519)
├── Token refresh mechanism
└── Expiry handling

Layer 3: Message Integrity
├── Digital signatures (ED25519 preferred)
├── Signed fields specification
├── Nonce + timestamp (anti-replay)
└── Public key registry

Layer 4: End-to-End Encryption (Optional)
├── X25519 key exchange
├── AES-256-GCM content encryption
├── Per-session keys
└── Forward secrecy

Layer 5: Authorization (RBAC)
├── Role-based access control
├── Resource-action policies
├── Time/window constraints
└── Audit logging
```

### 7.2 Quick Security Setup

```javascript
const { createSecurityManager } = require('@aip-protocol/core');

// Initialize security manager
const security = createSecurityManager({
  algorithm: 'ED25519',           // Fast, secure signatures
  auditLogEnabled: true,
});

// Generate identity keypair
const myKeys = security.generateKeyPair('my-agent:v1');
console.log('Public Key:', myKeys.publicKey);

// Register trusted agents
security.registerTrustedKey('agent:partner', partnerPublicKeyPEM);

// Sign outgoing messages
const signature = security.signMessage(aipMessage, 'my-agent:v1');
aipMessage.header.security.signature = signature;

// Verify incoming messages
const isValid = security.verifyMessageSignature(receivedMessage, receivedMessage.header.security);
if (!isValid) {
  throw new Error('Signature verification failed!');
}

// Encrypt sensitive content (E2EE)
const session = security.createSession('target-agent-id');
const encrypted = security.encrypt(sensitiveData, session.sessionId);

// On receiver side:
const decrypted = security.decrypt(encrypted);
```

### 7.3 Security Best Practices

✅ **DO:**
- Always validate message signatures from untrusted sources
- Use short-lived JWT tokens (< 1 hour)
- Enable audit logging in production
- Rotate keys every 90 days
- Use TLS everywhere (even internal networks)

❌ **DON'T:**
- Share private keys across environments
- Disable validation in production
- Use symmetric crypto for multi-party comms
- Ignore certificate warnings
- Log sensitive data (tokens, keys, payloads)

---

## 8. Streaming Communication

### 8.1 When to Use Streaming

**Use streaming when:**
- Agent generates long responses (> 1 second)
- Real-time progress updates needed
- Large file transfers
- Live collaboration scenarios

**Don't use streaming when:**
- Simple query/response (< 100ms)
- Small fixed-format responses
- One-shot commands

### 8.2 Streaming API

```javascript
const { createStreamingManager } = require('@aip-protocol/core');

const streamManager = createStreamingManager({
  maxStreams: 1000,
  heartbeatInterval: 30000,       // 30s keep-alive
  defaultWindowSize: 10,          // Backpressure window
});

// Create stream
const stream = streamManager.createStream({
  mode: 'server_streaming',       // or client_streaming, bidi
  contentType: 'text/markdown',
  targetAgent: 'agent:receiver',
});

// Send chunks
await streamManager.sendChunk(stream.streamId, '# Analysis Report\n\n');
await streamManager.sendChunk(stream.streamId, '## Executive Summary\n');
await streamManager.sendChunk(stream.streamId, 'Risk score: **0.75**\n', { isFinal: false });

// Final chunk (auto-closes stream)
await streamManager.sendChunk(stream.streamId, '\n---\n*Report completed*', { isFinal: true });

// Stream events
streamManager.on('chunk:sent', ({ chunk }) => {
  console.log(`Sent chunk #${chunk.sequenceNumber} (${chunk.length} bytes)`);
});

streamManager.on('stream:idle', ({ streamId, idleTime }) => {
  console.warn(`Stream ${streamId} idle for ${idleTime}ms`);
});
```

### 8.3 Client-Side Streaming (Receiving)

```javascript
// Receiving stream (SSE example)
const eventSource = new EventSource('/aip/stream/' + streamId);

eventSource.onmessage = (event) => {
  const chunk = JSON.parse(event.data);

  switch (chunk.header.type) {
    case 'data':
      appendToUI(chunk.payload.data);
      break;
    case 'heartbeat':
      // Keep-alive, ignore
      break;
    case 'error':
      showError(chunk.payload.error);
      break;
    case 'control':
      if (chunk.header.isFinal) {
        finalizeStream();
        eventSource.close();
      }
      break;
  }
};
```

### 8.4 Backpressure Mechanism

AIP streams implement **automatic backpressure** to prevent slow consumers from being overwhelmed:

```
Sender                          Receiver
  │                                │
  ├─ Chunk #1 ──────────────────>  │ (window: 10)
  ├─ Chunk #2 ──────────────────>  │
  ├─ ...                        │
  ├─ Chunk #10 ─────────────────>  │ (window full!)
  │                                │
  │          [WAIT FOR ACK]        │
  │          (or timeout)          │
  │                                │
  │<──────── ACK(seq=10) ────────│  (resume sending)
  ├─ Chunk #11 ─────────────────>  │
  ```
  
If receiver doesn't ACK within `idleTimeout`, sender pauses automatically.

---

## 9. Version Management

### 9.1 Supported Versions

| Version | Status | Features | Compatible With |
|---------|--------|----------|-----------------|
| `1.0.0` | Stable | Basic messaging, intents, roles, errors | 1.0.0, 1.1.0 |
| `1.1.0` | Current | Adds: streaming v2, security v2, enhanced error handling | 1.0.0, 1.1.0 |

### 9.2 Version Negotiation

When two agents connect, they **automatically negotiate** the highest compatible version:

```javascript
const versionManager = new AIPVersionManager();

const result = versionManager.negotiate(
  ['1.0.0', '1.1.0'],  // My versions
  ['1.0.0']              // Their versions
);

if (result.success) {
  console.log(`Negotiated version: ${result.version}`);
  // → "1.0.0" (highest common version)
}
```

### 9.3 Message Adaptation

If versions differ, AIP **automatically converts** messages:

```javascript
// Automatically converts 1.0.0 message → 1.1.0 format
const adaptedMsg = versionManager.adaptMessage(message, '1.0.0', '1.1.0');

// Adapted message includes:
adaptedMsg.header.versionAdaptation = {
  originalVersion: '1.0.0',
  targetVersion: '1.1.0',
  adaptationPath: ['_adaptStreamingSupport', '_adaptSecurityV2'],
  adaptedAt: 1713100000000,
};
```

---

## 10. Error Handling

### 10.1 Error Code Taxonomy

All AIP errors follow this structure:

```
Error Code Format: XXXX
- 1xxx: Protocol errors (format, version)
- 2xxx: Routing errors (not found, no route)
- 3xxx: Security errors (auth, crypto)
- 4xxx: Capability errors (not supported)
- 5xxx: Timeout errors
- 6xxx: Rate limit errors
- 7xxx: Adapter errors (conversion failure)
- 8xxx: Streaming errors
- 9xxx: Business logic errors
```

### 10.2 Standardized Error Response

```javascript
{
  header: { messageType: 'error', ... },
  payload: { intent: { type: 'ERROR' }, ... },
  control: {
    status: 'failed',
    error: {
      code: 5001,                    // Numeric code
      category: 'TIMEOUT_ERROR',      // Category
      message: 'Request timed out',  // Human-readable
      
      details: {
        location: {
          component: 'gateway',
          operation: 'send',
        },
        
        retry: {
          retryable: true,             // Can retry?
          retryAfter: 5000,           // Wait 5s
          maxRetries: 3,
          strategy: 'exponential_backoff',
        },
        
        userMessage: {
          en: 'Request timed out. Please try again.',
          zh: '请求超时，请稍后重试。',
        },
        
        causeChain: [],               // Error chain for debugging
        timestamp: 1713100000000,
      },
    },
  },
}
```

### 10.3 Retry Strategies

| Error Category | Strategy | Configuration |
|--------------|---------|---------------|
| TIMEOUT | Exponential backoff | base=1s, max=30s, retries=3 |
| RATE_LIMITED | Fixed delay + jitter | delay=Retry-After header |
| ROUTING | Failover to backup | Try alternate route |
| AGENT_OFFLINE | Delayed retry | Wait 30s before retry |
| ADAPTER_ERROR | No retry | Manual intervention needed |

---

## 11. Gateway Architecture

### 11.1 Core Components

```
┌─────────────────────────────────────────────────────┐
│                  AIP Gateway                       │
│                                                     │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐     │
│  │  Router   │  │ Converter │  │ Validator │     │
│  │ (Routes)  │  │ (Format)  │  │ (Schema)  │     │
│  └─────┬─────┘  └─────┬─────┘  └─────┬─────┘     │
│        │              │              │             │
│  ┌─────▼──────────────▼──────────────▼─────┐   │
│  │           Message Bus                     │   │
│  └───────────────────────────────────────────┘   │
│                     │                           │
│  ┌────────────────┼────────────────────────┐   │
│  │                │                        │   │
│  ▼                ▼                        ▼   │
│ ┌────────┐  ┌────────┐  ┌────────┐       │   │
│ │Adapter │  │ Adapter │  │ Adapter │       │   │
│ │Lang-  │  │ CrewAI  │  │ AutoGen │       │   │
│ │Chain  │  │         │  │         │       │   │
│ └───┬───┘  └────┬───┘  └────┬───┘       │   │
│     │           │           │             │   │
│  ┌──▼───┐  ┌────▼───┐  ┌────▼───┐       │   │
│ │Lang-  │  │ CrewAI │  │ AutoGen │       │   │
│ │Chain  │  │ Agent  │  │ Agent  │       │   │
│ │Agent  │  │        │  │        │       │   │
│ └───────┘  └────────┘  └────────┘       │   │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │        Agent Registry               │   │
│  │  (Discovery, Health, Metadata)      │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │        Metrics Collector            │   │
│  │  (Performance, Errors, Usage)       │   │
│  └─────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
```

### 11.2 Gateway Methods Summary

| Method | Description | Returns |
|--------|-------------|---------|
| `registerAdapter(adapter)` | Add framework adapter | Gateway (chainable) |
| `getAdapter(name)` | Get adapter by framework name | Adapter or null |
| `send(message, options)` | Send message (core method) | Response |
| `broadcast(msg, filter)` | Send to multiple agents | Results array |
| `registerAgent(config)` | Make agent discoverable | Agent info |
| `discover(query)` | Find available agents | Agent list |
| `getStats()` | Get performance metrics | Stats object |

---

## 12. Adapter Interface

### 12.1 Implementing an Adapter

To add support for a new framework, implement `IAIPAdapter`:

```javascript
const { BaseAIPAdapter } = require('@aip-protocol/core');

class MyFrameworkAdapter extends BaseAIPAdapter {
  constructor(options) {
    super(options);
    this._info = {
      frameworkName: 'my-framework',
      frameworkVersion: '>=1.0.0',
      adapterVersion: '1.0.0',
      supportedFeatures: [
        'tool_calls',
        'streaming',
        'memory',
      ],
      limitations: [
        'No native handoff support',
      ],
    };
  }

  getInfo() {
    return this._info;
  }

  async toAIP(nativeMessage, context) {
    return {
      header: this._buildHeader(nativeMessage, context),
      payload: {
        intent: this._classifyIntent(nativeMessage),
        content: this._convertContent(nativeMessage),
        context: this._extractContext(nativeMessage, context),
        capabilities: this._mapCapabilities(nativeMessage),
      },
      control: {},
    };
  }

  async fromAIP(aipMessage, context) {
    // Convert AIP back to your framework's format
    const myMessage = this._createNativeMessage(aipMessage);
    
    if (aipMessage.payload.intent.type === 'DELEGATE') {
      return this._createTask(myMessage, context);
    }
    
    return myMessage;
  }

  mapCapabilities(nativeCapabilities) {
    return (nativeCapabilities || []).map(cap => ({
      id: `cap:${cap.name}`,
      name: cap.name,
      description: cap.description || '',
    }));
  }

  async handleHandoff(handoffMessage) {
    return {
      success: true,
      method: 'context_transfer',
      transferredContext: handoffMessage.payload.context,
    };
  }
}

module.exports = MyFrameworkAdapter;
```

### 12.2 Reference Adapters Included

The package includes reference implementations for:

| Adapter | File | Status |
|---------|------|--------|
| LangChain/LangGraph | `adapters/langchain.cjs` | ✅ Complete |
| CrewAI | `adapters/crewai.cjs` | ✅ Complete |
| AutoGen | `adapters/autogen.cjs` | 🚧 In Progress |
| Semantic Kernel | `adapters/sk.cjs` | 📋 Planned |

---

## 13. Conformance Requirements

### 13.1 Mandatory Requirements (MUST)

To be **AIP Certified**, an implementation MUST:

#### Message Format (MUST)
- [ ] Accept and produce valid AIPMessage structure
- [ ] Include all required header fields
- [ ] Support all 26 intent types
- [ ] Handle multi-modal content arrays
- [ ] Validate messages against schema before processing

#### Security (MUST)
- [ ] Support message signing (ED25519 or RSA)
- [ ] Support signature verification
- [ ] Support JWT authentication
- [ ] Implement authorization checks
- [ ] Maintain audit log (configurable retention)

#### Error Handling (MUST)
- [ ] Return standardized error responses
- [ ] Use correct error codes from taxonomy
- [ ] Include retry information when applicable
- [ ] Never expose stack traces in production errors

#### Versioning (MUST)
- [ ] Report supported versions
- [ ] Perform version negotiation on connection
- [ ] Adapt messages between versions gracefully
- [ ] Reject incompatible versions with clear error

### 13.2 Recommended Requirements (SHOULD)

- [ ] Implement streaming support (SSE/WebSocket)
- [ ] Support backpressure mechanisms
- [ ] Provide health check endpoint
- [ ] Emit metrics for monitoring
- [ ] Support graceful degradation

### 13.3 Optional Requirements (MAY)

- [ ] Implement Protocol Buffers binary format
- [ ] Add gRPC transport support
- [ ] Provide GUI debugging tools
- [ ] Support federated identity
- [ ] Implement rate limiting

### 13.4 Conformance Testing

```bash
# Run conformance test suite
npm test -- --testPathPattern="tests/conformance/**"

# Expected output:
# Test Suites: 12 passed, 0 failed
# Tests: 247 passed, 0 failed
# Coverage: 94%
#
# ✅ CONGRATULATIONS! Your adapter passes AIP conformance tests ✓
```

---

## 14. Implementation Guide

### 14.1 Installation

```bash
# npm
npm install @aip-protocol/core

# yarn
yarn add @aip-protocol/core
```

### 14.2 Basic Usage

```javascript
// ES Modules
import { createGateway, createMessage, IntentType } from '@aip-protocol/core';

// CommonJS
const { createGateway, createMessage, IntentType } = require('@aip-protocol/core');
```

### 14.3 Minimal Working Example

See **Section 3.2 Quick Start** for a complete working example.

### 14.4 Advanced Patterns

#### Pattern 1: Multi-Agent Orchestration

```javascript
const gateway = createGateway();
gateway.registerAdapter(new LangChainAdapter());
gateway.registerAdapter(new CrewAIAdapter());

// Define workflow
async function researchAndWrite(topic) {
  // Step 1: Research (LangChain)
  const researchResult = await gateway.send(
    langchainPrompt(`Research: ${topic}`),
    { sourceFramework: 'langchain' }
  );

  // Step 2: Write article (CrewAI)
  const article = await gateway.send(
    crewaiTask(`Write article based on: ${researchResult}`),
    { sourceFramework: 'crewai' }
  );

  return article;
}
```

#### Pattern 2: Human-in-the-Loop

```javascript
// Agent requests human input via CLARIFY intent
if (response.payload.intent.type === IntentType.CLARIFY) {
  const userInput = await promptUser(response.payload.content[0].body);
  
  const clarifiedResponse = await gateway.send(
    { content: userInput },
    { sourceFramework: 'human' }
  );
}
```

#### Pattern 3: Streaming Long Responses

```javascript
const streamMgr = createStreamingManager();
const stream = streamMgr.createStream({ mode: 'server_streaming' });

// Producer
for await (const chunk of generateLongResponse()) {
  await streamMgr.sendChunk(stream.streamId, chunk);
}

// Consumer
for await (const chunk of consumeStream(stream.streamId)) {
  updateUI(chunk);
}
```

---

## 15. Appendices

### Appendix A: Complete Intent Reference

[Full table with examples for all 28 intents]

### Appendix B: Error Code Reference

[Complete list of all error codes 1001-9004]

### Appendix C: Security Checklist

[Production deployment security checklist]

### Appendix D: Performance Benchmarks

[Benchmark results for various operations]

### Appendix E: Migration Guides

[How to upgrade from v0.x to v1.0]

### Appendix F: FAQ

**Q: Is AIP only for JavaScript/Node.js?**
A: No! The protocol spec is language-agnostic. We provide a JS reference implementation, but you can implement adapters in any language.

**Q: How does AIP compare to MCP (Model Context Protocol)?**
A: MCP focuses on tool/function calling between models and tools. AIP focuses on agent-to-agent communication including cognitive collaboration (debate, synthesis, voting). They're complementary – you can use both!

**Q: Can I use AIP commercially?**
A: Yes! Check the LICENSE file for dual licensing terms. Individuals/open-source projects: free. Commercial organizations: purchase license.

**Q: Who maintains AIP?**
A: AIP is maintained by the AIP Protocol Team. It's open-source and community-driven.

---

## Document Metadata

| Property | Value |
|---------|-------|
| **Specification Version** | 1.0.0 (Standard Edition) |
| **Status** | dev |
| **Last Updated** | 2026-04-14 |
| **Authors** | AIP Protocol Team |
| **License** | Dual License (SEE LICENSE FILE) |
| **Documentation** | See docs/ directory |
| **Support** | 381288868@qq.com |

---

## Changelog

### v1.0.0 (2026-04-14) - Initial Release
- ✅ Core message format (AIPMessage)
- ✅ 26 intent types with categorization
- ✅ 12 role types with hierarchy
- ✅ Complete security architecture (5-layer)
- ✅ Streaming support (SSE/WebSocket)
- ✅ Version negotiation system
- ✅ Standardized error codes (9 categories)
- ✅ Gateway with routing & metrics
- ✅ Adapter interface (IAIPAdapter)
- ✅ Conformance test suite (200+ tests)
- ✅ Dual licensing (MIT / Commercial)

---

**End of AIP Protocol Specification v1.0**

For questions, contributions, or feedback:
📧 Email: 381288868@qq.com
🐛 GitHub: Open issues and PRs

**Thank you for building the future of Agent interoperability!** 🚀
