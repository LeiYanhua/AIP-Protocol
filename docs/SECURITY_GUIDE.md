# AIP Protocol Security Guide

> **Enterprise-grade security for Agent communication** 🔒

---

## Table of Contents

1. [Security Architecture Overview](#1-security-architecture-overview)
2. [Authentication](#2-authentication)
3. [Message Integrity (Signing)](#3-message-integrity-signing)
4. [End-to-End Encryption](#4-end-to-end-encryption)
5. [Authorization (RBAC)](#5-authorization-rbac)
6. [Audit Logging](#6-audit-logging)
7. [Production Checklist](#7-production-checklist)
8. [Common Vulnerabilities & Mitigations](#8-common-vulnerabilities--mitigations)

---

## 1. Security Architecture Overview

AIP implements a **5-layer defense-in-depth** security model:

```
┌─────────────────────────────────────────────────────┐
│                  Application Layer                  │
│              (Your Agent Logic)                     │
└─────────────────────┬───────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────┐
│            Layer 5: Authorization                   │
│         RBAC / ABAC / Policies                    │
├─────────────────────┬───────────────────────────────┤
│           Layer 4: E2E Encryption                  │
│     AES-256-GCM + X25519 Key Exchange             │
├─────────────────────┬───────────────────────────────┤
│          Layer 3: Message Integrity                │
│        Digital Signatures (ED25519)               │
├─────────────────────┬───────────────────────────────┤
│           Layer 2: Authentication                 │
│              JWT Tokens (RS256)                   │
├─────────────────────┬───────────────────────────────┤
│           Layer 1: Transport Security              │
│              TLS 1.3 Everywhere                   │
└─────────────────────┬───────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────┐
│                  Network Layer                      │
│         (Internet / Intranet / VPN)                │
└─────────────────────────────────────────────────────┘
```

### Security Principles

1. **Zero Trust**: Never trust, always verify
2. **Defense in Depth**: Multiple security layers
3. **Least Privilege**: Minimum required permissions
4. **Audit Everything**: Log all security events
5. **Encrypt by Default**: All data encrypted in transit and at rest

---

## 2. Authentication

### 2.1 JWT Token Authentication

AIP uses **JSON Web Tokens (JWT)** for authentication:

```javascript
const AIP = require('./src/index.cjs');

// Initialize with your signing key
const security = AIP.createSecurityManager({
  algorithm: 'ED25519',           // Recommended: Fast + Secure
  // algorithm: 'RSA',           // Alternative: More widely supported
});

// Generate long-lived identity keypair
const identityKeys = security.generateKeyPair('org:mycompany:v1');

// Generate JWT token for authentication
const token = security.generateJWT(
  {
    sub: 'agent:researcher',
    iss: 'auth.mycompany.com',
    aud: 'aip-gateway',
    
    // Custom claims
    roles: ['worker', 'expert'],
    orgId: 'org:mycompany',
    permissions: ['read:documents', 'write:reports'],
  },
  'org:mycompany:v1',       // Key ID to sign with
  3600000                   // Validity: 1 hour (ms)
);

console.log('JWT Token:', token);

// Verify incoming tokens
try {
  const payload = security.verifyJWT(incomingToken);
  console.log('✅ Authenticated as:', payload.sub);
  console.log('Roles:', payload.roles);
} catch (error) {
  console.error('❌ Authentication failed:', error.message);
}
```

### 2.2 JWT Structure

```javascript
{
  // Header
  {
    "alg": "ED25519",      // Signing algorithm
    "typ": "JWT"           // Token type
  },

  // Payload
  {
    "sub": "agent:researcher",   // Subject (who is this?)
    "iss": "auth.company.com",   // Issuer (who issued this?)
    "aud": "aip-gateway",        // Audience (for whom?)
    "iat": 1713100000,           // Issued at
    "exp": 1713103600,           // Expires at (+1h)
    "jti": "abc123...",          // Unique ID (anti-replay)

    // Custom claims
    "roles": ["worker"],
    "permissions": ["read:*"],
    "orgId": "org:company-a",
  },

  // Signature
  "signature_base64..."
}
```

### 2.3 Token Refresh Strategy

```javascript
class TokenManager {
  constructor(security, keyId) {
    this.security = security;
    this.keyId = keyId;
    this.currentToken = null;
    this.refreshTimer = null;
  }

  async getToken() {
    if (!this._isTokenValid(this.currentToken)) {
      await this._refreshToken();
    }
    return this.currentToken;
  }

  _isTokenValid(token) {
    if (!token) return false;
    
    try {
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1], 'base64url').toString()
      );
      
      // Refresh 5 minutes before expiry
      return payload.exp * 1000 > Date.now() + 300000;
    } catch {
      return false;
    }
  }

  async _refreshToken() {
    this.currentToken = this.security.generateJWT(
      { sub: 'agent:my-agent' },
      this.keyId,
      3600000  // 1 hour
    );

    // Schedule next refresh (55 minutes from now)
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this._refreshToken(), 3300000);
  }
}
```

---

## 3. Message Integrity (Signing)

### 3.1 Why Sign Messages?

**Without signatures**: Anyone can forge messages claiming to be from any agent  
**With signatures**: Recipients can cryptographically verify the sender's identity

### 3.2 Signing Messages

```javascript
// Generate your signing keypair (do once, store securely!)
const myKeys = security.generateKeyPair('agent:my-id:v1');

// Save these securely:
console.log('PUBLIC KEY (share freely):');
console.log(myKeys.publicKey);
console.log('\nPRIVATE KEY (KEEP SECRET!):');
console.log(myKeys.privateKey);  // ← NEVER share or log in production!

// Sign an outgoing message
const message = createMessage({ intentType: IntentType.INFORM, content: 'Hello' });

const signatureData = security.signMessage(message, 'agent:my-id:v1');

// Attach signature to message
message.header.security = {
  signed: true,
  signature: signatureData.signature,
  ...signatureData,
};

// message now contains:
// - signature (base64 encoded)
// - signedFields (which fields were signed)
// - timestamp (when signed)
// - nonce (prevents replay attacks)
```

### 3.3 Verifying Signatures

```javascript
// Register trusted public keys (from other agents/orgs)
security.registerTrustedKey('agent:partner', `
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAhldWZ5XgYH9B+...
-----END PUBLIC KEY-----
`);

// When receiving a message:
function verifyAndProcess(receivedMessage) {
  const sigData = receivedMessage.header?.security;

  if (!sigData?.signed || !sigData.signature) {
    console.warn('⚠️ Unsigned message from:', receivedMessage.header.from.agentId);
    // Decide: reject or accept with warning?
  }

  const isValid = security.verifyMessageSignature(receivedMessage, sigData);

  if (!isValid) {
    throw new Error(`❌ FORGED MESSAGE DETECTED!
      From: ${receivedMessage.header.from.agentId}
      Action: Reject and report`);
  }

  console.log('✅ Signature verified!');
  processMessage(receivedMessage);
}
```

### 3.4 Best Practices for Key Management

```bash
# ✅ DO: Use environment variables or secret managers
export AIP_PRIVATE_KEY="$(cat ~/.secrets/aip-private.pem)"
export AIP_PUBLIC_KEY="$(cat ~/.secrets/aip-public.pem)"

# ❌ DON'T: Hardcode keys in source code
# const privateKey = '-----BEGIN PRIVATE KEY-----\nMIIEv...';  # BAD!

# ✅ DO: Use different keys per environment
# Development: agent:dev:v1
# Staging:    agent:staging:v1
# Production: agent:prod:v1

# ✅ DO: Rotate keys every 90 days
# Use AIP's built-in rotation support (coming soon)
```

---

## 4. End-to-End Encryption (E2EE)

### 4.1 When to Use E2EE?

**Use E2EE when:**
- Content contains PII (personally identifiable information)
- Sensitive business data (financial, legal, medical)
- Regulatory requirements (HIPAA, GDPR, SOC2)
- Multi-tenant environments where admin shouldn't read messages

**Skip E2EE when:**
- Public information
- Performance-critical low-latency scenarios
- Debugging/development environments

### 4.2 E2EE Workflow

```javascript
// ===== SENDER SIDE =====

// Step 1: Create encryption session for target
const session = security.createSession('agent:recipient-id');

// Send public key to recipient (via secure channel)
const myPublicKey = session.publicKey;  // Send this to receiver

// ===== RECEIVER SIDE =====

// Step 2: Complete key exchange (using sender's public key)
const sharedKey = security.completeKeyExchange(session.sessionId, receivedPublicKey);

// Now both sides have the same sharedKey!

// ===== ENCRYPTION (Sender) =====
const sensitiveContent = {
  ssn: '123-45-6789',
  accountNumber: 'ACC-XXXX-YYYY',
  diagnosis: 'Condition Z',
};

const encrypted = security.encrypt(sensitiveContent, session.sessionId);

// encrypted = {
//   encryptedData: 'base64...',
//   iv: 'base64...',
//   authTag: 'base64...',
//   sessionId: 'e2ee:...'
// }

// ===== DECRYPTION (Receiver) =====
const decrypted = security.decrypt(encrypted);

console.log(decrypted);
// { ssn: '123-45-6789', accountNumber: '...', diagnosis: '...' }
```

### 4.3 Encryption Algorithms Used

| Component | Algorithm | Reason |
|-----------|-----------|--------|
| Key Exchange | X25519 (Elliptic Curve Diffie-Hellman) | Fast, secure, forward secrecy |
| Content Encryption | AES-256-GCM | Industry standard, authenticated encryption |
| Signature | ED25519 | Fast verification, small keys |

---

## 5. Authorization (RBAC)

### 5.1 Role-Based Access Control

AIP supports **role-based authorization** out of the box:

```javascript
const security = createSecurityManager({
  authorizationPolicies: [
    {
      name: 'coordinator_policy',
      roles: ['COORDINATOR'],
      resources: ['agent:*'],
      actions: ['create_task', 'route_message', 'coordinate_workflow'],
    },
    {
      name: 'worker_readonly',
      roles: ['WORKER'],
      resources: ['document:*'],
      actions: ['read', 'execute_task'],
    },
    {
      name: 'admin_full_access',
      roles: ['ARBITRATOR'],
      resources: ['*'],  // Wildcard = everything
      actions: ['*'],    // All actions
    },
    {
      name: 'time_restricted_access',
      roles: ['OBSERVER'],
      resources: ['log:*'],
      actions: ['read'],
      conditions: {
        timeRange: { start: '09:00', end: '18:00' },  // Business hours only
      },
    },
  ],
});
```

### 5.2 Checking Permissions

```javascript
const identity = {
  agentId: 'agent:researcher',
  roles: ['WORKER', 'EXPERT'],
  orgId: 'org:company-a',
};

// Check specific permission
const canReadDocs = security.checkPermission(identity, 'document:contract.pdf', 'read');
// → true (WORKER has read permission on documents)

const canDelete = security.checkPermission(identity, 'document:contract.pdf', 'delete');
// → false (WORKER cannot delete)

const canCreateTask = security.checkPermission(identity, 'agent:writer', 'create_task');
// → false (only COORDINATOR can create tasks)
```

### 5.3 Custom Authorization Logic

For complex scenarios, implement custom authorizer:

```javascript
class CustomAuthorizer {
  constructor(security) {
    this.security = security;
  }

  async authorize(agentIdentity, action, resource, context = {}) {
    // 1. Check RBAC first
    if (!this.security.checkPermission(agentIdentity, resource, action)) {
      return { allowed: false, reason: 'rbac_denied' };
    }

    // 2. Check time-based restrictions
    if (this._isAfterHours() && !agentIdentity.roles.includes('ARBITRATOR')) {
      return { allowed: false, reason: 'after_hours' };
    }

    // 3. Check IP whitelist (if configured)
    if (context.ip && !this._isIpWhitelisted(context.ip)) {
      return { allowed: false, reason: 'ip_not_allowed' };
    }

    // 4. Check rate limits
    if (await this._isRateLimited(agentIdentity.agentId)) {
      return { allowed: false, reason: 'rate_limited' };
    }

    // All checks passed!
    return { allowed: true };
  }

  _isAfterHours() {
    const hour = new Date().getHours();
    return hour < 9 || hour > 18;  // Outside 9am-6pm
  }

  _isIpWhitelisted(ip) {
    const whitelist = process.env.AIP_IP_WHITELIST?.split(',') || [];
    return whitelist.length === 0 || whitelist.includes(ip);
  }

  async _isRateLimited(agentId) {
    // Implement Redis-based rate limiting here
    return false;  // Placeholder
  }
}
```

---

## 6. Audit Logging

### 6.1 Enabling Audit Logs

```javascript
const security = createSecurityManager({
  auditLogEnabled: true,
  auditRetentionDays: 90,
  auditLogCallback: (entry) => {
    // Send to external logging system (Splunk, ELK, Datadog, etc.)
    sendToLogAggregator(entry);
  },
});
```

### 6.2 Audit Log Entry Structure

Each audit entry contains:

```javascript
{
  id: "audit_abc123",
  timestamp: 1713100000000,

  category: "security",       // security | authorization | streaming | gateway
  action: "message_signed",   // What happened?

  details: {
    messageId: "msg_xyz",
    keyId: "agent:my-id:v1",
    algorithm: "ED25519"
  },

  // Automatically added:
  // - Source IP (if available)
  // - User agent
  // - Request ID (correlation)
}
```

### 6.3 Querying Audit Logs

```javascript
// Get recent security events
const recentEvents = security.getAuditLog({
  category: 'security',
  since: Date.now() - 3600000,  // Last 1 hour
  limit: 50,
});

// Get all authentication failures
const authFailures = security.getAuditLog({
  action: 'jwt_verification_failed',
});

// Get all signature verifications
const verifications = security.getAuditLog({
  action: ['message_signed', 'verification_success', 'verification_failed'],
});

console.log(`Found ${verifications.length} signature operations`);
```

### 6.4 Compliance Standards Support

AIP audit logs support compliance with:

| Standard | How AIP Helps |
|----------|---------------|
| **SOC 2** | Complete audit trail of all access/auth events |
| **GDPR** | Data processing logs, consent tracking |
| **HIPAA** | PHI access logging, encryption evidence |
| **PCI-DSS** | Cardholder data access controls logged |
| **ISO 27001** | Information security event recording |

---

## 7. Production Checklist

### Pre-Deployment Security Checklist

#### ✅ Authentication

- [ ] JWT tokens have short expiry (< 1 hour)
- [ ] Token refresh mechanism implemented
- [ ] Private keys stored in secrets manager (not code)
- [ ] Different keys per environment (dev/staging/prod)
- [ ] Key rotation schedule established (every 90 days)

#### ✅ Message Security

- [ ] All outgoing messages signed
- [ ] All incoming messages verified (reject unsigned from untrusted)
- [ ] Nonce validation enabled (prevent replay attacks)
- [ ] Timestamp validation (< 5 minutes old)
- [ ] E2EE enabled for sensitive data flows

#### ✅ Transport Security

- [ ] TLS 1.3 enforced everywhere
- [ ] Certificate pinning enabled (optional but recommended)
- [ ] HTTP completely disabled (redirect to HTTPS)
- [ ] HSTS headers configured

#### ✅ Authorization

- [ ] RBAC policies defined and tested
- [ ] Least privilege principle applied
- [ ] Admin accounts use MFA
- [ ] Service accounts have minimal scopes

#### ✅ Logging & Monitoring

- [ ] Audit logging enabled
- [ ] Logs sent to centralized SIEM
- [ ] Alerting on suspicious patterns:
  - Many auth failures → Possible brute force
  - Signature failures → Possible forgery attempt
  - Unknown agents connecting → Reconnaissance?
- [ ] Log retention meets compliance requirements (≥ 90 days)

#### ✅ Network Security

- [ ] Firewall rules restrict ports (only expose necessary ones)
- [ ] VPN/private network for inter-agent communication
- [ ] DDoS protection in place
- [ ] Rate limiting configured

### Example Production Configuration

```javascript
// config/production.js
module.exports = {
  security: {
    algorithm: 'ED25519',
    jwtExpiry: 3600000,              // 1 hour
    tokenRefreshBuffer: 300000,      // Refresh 5 min before expiry
    
    auditLogEnabled: true,
    auditRetentionDays: 180,          // 6 months (compliance requirement)
    
    authorizationPolicies: require('./policies/rbac.json'),
    
    e2eeRequired: true,              // Force E2EE for all communications
    rejectUnsignedMessages: true,    // Strict mode
  },
  
  transport: {
    tlsVersion: 'TLSv1.3',
    certificatePin: process.env.CERT_PIN,
    hstsMaxAge: 31536000,            // 1 year
  },
  
  rateLimiting: {
    windowMs: 60000,                 // 1 minute
    maxRequests: 1000,               // Per agent per minute
  },
};
```

---

## 8. Common Vulnerabilities & Mitigations

### Vulnerability 1: Man-in-the-Middle (MitM)

**Threat**: Attacker intercepts and modifies messages between agents

**Mitigation**:
```javascript
// ✅ ALWAYS use TLS + message signing
const httpsAgent = new https.Agent({ ca: trustedCA });
const signature = security.signMessage(message, keyId);
```

### Vulnerability 2: Message Forgery

**Threat**: Attacker creates fake messages pretending to be another agent

**Mitigation**:
```javascript
// ✅ Always verify signatures from untrusted sources
if (!security.verifyMessageSignature(msg, msg.security)) {
  blockAndReport(msg.header.from.agentId);
}
```

### Vulnerability 3: Replay Attacks

**Threat**: Attacker re-sends previously captured valid messages

**Mitigation**:
```javascript
// ✅ AIP automatically includes nonce + timestamp in signatures
// Reject messages older than 5 minutes
if (Date.now() - msg.header.timestamp > 300000) {
  throw new Error('Message too old - possible replay attack');
}
```

### Vulnerability 4: Private Key Compromise

**Threat**: Attacker obtains private key, can impersonate agent

**Mitigation**:
```javascript
// ✅ Use short-lived credentials + rotation
// ✅ Monitor for unexpected activity
// ✅ Implement key revocation list (KRL)
security.revokeKey(compromisedKeyId);
```

### Vulnerability 5: Denial of Service (DoS)

**Threat**: Overwhelm gateway with requests

**Mitigation**:
```javascript
// ✅ Rate limiting
// ✅ Circuit breakers
// ✅ Resource quotas
gateway.configureRateLimit({
  maxPerSecond: 100,
  burstAllowance: 200,
});
```

### Vulnerability 6: Insecure Initialization Vector (IV)

**Threat**: Using predictable or static IVs in encryption can compromise security

**Mitigation**:
```javascript
// ✅ Always use random IVs for each encryption operation
// ✅ Never reuse IVs with the same key
// ✅ AIP automatically generates secure random IVs for all encryption
```

---

## Getting Help

📧 **Security Issues**: 381288868@qq.com (PGP key available)  
💬 **General Questions**: 381288868@qq.com  
📖 **Documentation**: https://docs.aip-protocol.org/security  
🐛 **Bug Reports**: GitHub Issues (mark as security-sensitive if needed)

---

**Remember**: Security is not a feature you add later – it's foundational to trustworthy Agent communication! 🛡️
