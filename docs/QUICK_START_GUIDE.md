# AIP Protocol Quick Start Guide

> **Get up and running in 5 minutes!** 🚀

---

## Prerequisites

- Node.js >= 16.0.0
- npm or yarn
- Basic understanding of Agent frameworks (LangChain, CrewAI, etc.)

## Installation

AIP Protocol is distributed as source code. Clone the repository and use it directly:

```bash
# Clone the repository
git clone https://github.com/yourusername/aip-protocol.git
cd aip-protocol

# Install dependencies
npm install

# Link for local development (optional)
npm link
```

## Hello World Example

Create `index.js`:

```javascript
const AIP = require('./src/index.cjs');

async function main() {
  console.log('🚀 Starting AIP Gateway...\n');

  // Step 1: Create gateway instance
  const gateway = AIP.createGateway({
    enableValidation: true,
    enableMetrics: true,
  });

  console.log('✅ Gateway created');

  // Step 2: Create a simple AIP message
  const message = AIP.createMessage({
    intentType: AIP.IntentType.INFORM,  // Use standard intent type
    content: 'Hello from AIP Protocol!',
    fromAgentId: 'agent:my-first-agent',
    toAgentId: 'agent:*',           // Broadcast to all
  });

  console.log('\n📨 Message created:');
  console.log(`   ID: ${message.header.messageId}`);
  console.log(`   Intent: ${message.payload.intent.type}`);
  console.log(`   Content: ${message.payload.content[0].body}`);

  // Step 3: Validate message
  const validation = AIP.AIPMessage.validate(message);
  
  if (validation.valid) {
    console.log('\n✅ Message is valid!');
  } else {
    console.log('\n❌ Validation errors:', validation.errors);
  }

  // Step 4: Get gateway stats
  const stats = gateway.getStats();
  console.log('\n📊 Gateway Stats:');
  console.log(`   Messages Attempted: ${stats.messagesAttempted || 0}`);
  console.log(`   Registered Adapters: ${stats.registeredAdapters || 0}`);

  console.log('\n🎉 Hello World complete!\n');
}

main().catch(console.error);
```

Run it:

```bash
node index.js
```

Expected output:

```
🚀 Starting AIP Gateway...

✅ Gateway created

📨 Message created:
   ID: msg_abc123...
   Intent: inform
   Content: Hello from AIP Protocol!

✅ Message is valid!

📊 Gateway Stats:
   Messages Attempted: 0
   Registered Adapters: 0

🎉 Hello World complete!
```

## Core Concepts in 5 Minutes

### 1️⃣ Messages

Every AIP interaction uses **AIPMessage**:

```javascript
const msg = createMessage({
  intentType: IntentType.QUERY,       // What do you want to do?
  content: 'What is the weather?',     // The actual data
  fromAgentId: 'agent:user-app',
});
```

**Key fields:**
- `intent.type`: **THE most important field** - defines the semantic meaning
- `content`: Multi-modal array (text, files, structured data)
- `context`: Shared state across conversation
- `capabilities`: What you can do / what you need

### 2️⃣ Intents (28 types!)

```javascript
// Communication
IntentType.INFORM     // "Here's some info"
IntentType.QUERY      // "Can you tell me...?"
IntentType.COMMAND    // "Do this for me"

// Collaboration
IntentType.DELEGATE   // "Handle this task"
IntentType.SUBMIT_RESULT // "Here's the output"

// Cognitive ⭐ (Unique to AIP!)
IntentType.ARGUE      // "I think X because..."
IntentType.CHALLENGE  // "But what about Y?"
IntentType.SYNTHESIZE // "Combining both views..."

// Control
IntentType.HANDOFF    // "Passing control to..."
```

### 3️⃣ Roles

Agents have defined roles with capabilities:

```javascript
// Check if role can do something
if (RoleType.hasCapability(RoleType.COORDINATOR, 'create_task')) {
  console.log('✓ Coordinator can create tasks');
}
```

### 4️⃣ Error Handling

All errors are standardized:

```javascript
try {
  await gateway.send(message);
} catch (error) {
  console.log(`Error ${error.code}: ${error.message}`);
  console.log(`Retryable? ${error.retryable}`);
  console.log(`Category: ${error.category}`);
}
```

## Common Patterns

### Pattern 1: Send & Receive

```javascript
const response = await gateway.send(
  createMessage({
    intentType: IntentType.QUERY,
    content: 'Analyze this document',
  }),
  {
    sourceFramework: 'my-framework',
    to: { agentId: 'agent:analyzer' },
    expectReply: true,
    timeout: 30000,
  }
);

console.log(response.payload.content[0].body);
```

### Pattern 2: Broadcast

```javascript
const results = await gateway.broadcast(
  createMessage({
    intentType: IntentType.INFORM,
    content: 'System maintenance at midnight',
  }),
  { status: 'online' }  // Filter: only online agents
);

console.log(`Delivered to ${results.successful}/${results.total} agents`);
```

### Pattern 3: Streaming Response

```javascript
const streamMgr = createStreamingManager();
const stream = streamMgr.createStream({ mode: 'server_streaming' });

streamMgr.on('chunk:sent', ({ chunk }) => {
  process.stdout.write(chunk.data);  // Stream to console
});

for (const part of longResponse) {
  await streamMgr.sendChunk(stream.streamId, part);
}

await streamMgr.closeStream(stream.streamId);
```

### Pattern 4: Secure Communication

```javascript
const security = createSecurityManager({ auditLogEnabled: true });

// Generate identity
const keys = security.generateKeyPair('my-agent:v1');

// Sign outgoing messages
const signature = security.signMessage(message, 'my-agent:v1');
message.header.security.signature = signature;

// Verify incoming
const isValid = security.verifyMessageSignature(incomingMsg, incomingMsg.header.security);

// Verify signature (test utility)
const signatureValid = security.verifySignature(signedMessage, 'my-agent:v1');
```

## Next Steps

After completing this guide:

1. **Read the Full Specification**: [AIP_PROTOCOL_SPECIFICATION_V1.md](./AIP_PROTOCOL_SPECIFICATION_V1.md)
2. **Implement an Adapter**: See [Adapter Interface](./docs/ADAPTER_IMPLEMENTATION_GUIDE.md)
3. **Security Deep Dive**: [Security Best Practices](./docs/SECURITY_GUIDE.md)
4. **Run Conformance Tests**: `npm run test:conformance`
5. **Join Community**: 通过邮件联系 381288868@qq.com

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `"Module not found"` | Run `npm install` in project root |
| `"Invalid intent type"` | Check spelling against `IntentType` enum |
| `"Adapter not found"` | Call `gateway.registerAdapter()` first |
| `"Version incompatible"` | Update package or use version negotiation |
| Timeout errors | Increase `timeout` option or check network |

## Resources

| Resource | URL |
|----------|-----|
| Full Spec | [SPECIFICATION_V1.md](./AIP_PROTOCOL_SPECIFICATION_V1.md) |
| API Reference | 本地运行后访问 | http://localhost:3000/api-docs |
| Examples | ./examples/ |
| GitHub Issues | https://github.com/aip-protocol/aip-core/issues |
| 邮件 | 381288868@qq.com |

---

**Ready to build?** Start with the full specification or jump into examples! 💪
