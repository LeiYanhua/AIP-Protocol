# AIP 协议安全指南

> **企业级Agent通信安全** 🔒

---

## 目录

1. [安全架构概览](#1-安全架构概览)
2. [认证机制](#2-认证机制)
3. [消息完整性 (签名)](#3-消息完整性签名)
4. [端到端加密](#4-端到端加密)
5. [授权控制 (RBAC)](#5-授权控制-rbac)
6. [审计日志](#6-审计日志)
7. [生产环境检查清单](#7-生产环境检查清单)
8. [常见漏洞与缓解措施](#8-常见漏洞与缓解措施)

---

## 1. 安全架构概览

AIP采用 **5层纵深防御** 安全模型：

```
┌─────────────────────────────────────────────────────┐
│                  应用层                             │
│              (你的Agent业务逻辑)                    │
└─────────────────────┬───────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────┐
│            第5层: 授权控制                          │
│         RBAC / ABAC / 策略                        │
├─────────────────────┬───────────────────────────────┤
│           第4层: 端到端加密                         │
│     AES-256-GCM + X25519 密钥交换                 │
├─────────────────────┬───────────────────────────────┤
│          第3层: 消息完整性                          │
│        数字签名 (ED25519)                          │
├─────────────────────┬───────────────────────────────┤
│           第2层: 认证                               │
│              JWT令牌 (RS256)                       │
├─────────────────────┬───────────────────────────────┤
│           第1层: 传输层安全                          │
│              全局 TLS 1.3                           │
└─────────────────────┬───────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────┐
│                  网络层                              │
│         (互联网 / 内网 / VPN)                       │
└─────────────────────────────────────────────────────┘
```

### 安全原则

1. **零信任**: 永不信任，始终验证
2. **纵深防御**: 多重安全层
3. **最小权限**: 仅授予所需的最小权限
4. **全面审计**: 记录所有安全事件
5. **默认加密**: 传输和存储中的所有数据均加密

---

## 2. 认证机制

### 2.1 JWT令牌认证

AIP使用 **JSON Web Tokens (JWT)** 进行认证：

```javascript
const AIP = require('./src/index.cjs');

// 使用你的签名密钥初始化
const security = AIP.createSecurityManager({
  algorithm: 'ED25519',           // 推荐：快速 + 安全
  // algorithm: 'RSA',           // 备选：更广泛支持
});

// 生成长期身份密钥对
const identityKeys = security.generateKeyPair('org:mycompany:v1');

// 生成JWT认证令牌
const token = security.generateJWT(
  {
    sub: 'agent:researcher',
    iss: 'auth.mycompany.com',
    aud: 'aip-gateway',

    // 自定义声明
    roles: ['worker', 'expert'],
    orgId: 'org:mycompany',
    permissions: ['read:documents', 'write:reports'],
  },
  'org:mycompany:v1',       // 用于签名的密钥ID
  3600000                   // 有效期：1小时 (毫秒)
);

console.log('JWT令牌:', token);

// 验证传入的令牌
try {
  const payload = security.verifyJWT(incomingToken);
  console.log('✅ 认证成功，身份为:', payload.sub);
  console.log('角色:', payload.roles);
} catch (error) {
  console.error('❌ 认证失败:', error.message);
}
```

### 2.2 JWT结构

```javascript
{
  // Header (头部)
  {
    "alg": "ED25519",      // 签名算法
    "typ": "JWT"           // 令牌类型
  },

  // Payload (载荷)
  {
    "sub": "agent:researcher",   // 主体 (这是谁？)
    "iss": "auth.company.com",   // 签发者 (谁签发的？)
    "aud": "aip-gateway",        // 受众 (给谁用的？)
    "iat": 1713100000,           // 签发时间
    "exp": 1713103600,           // 过期时间 (+1小时)
    "jti": "abc123...",          // 唯一ID (防重放)

    // 自定义声明
    "roles": ["worker"],
    "permissions": ["read:*"],
    "orgId": "org:company-a",
  },

  // Signature (签名)
  "signature_base64..."
}
```

### 2.3 令牌刷新策略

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

      // 在过期前5分钟刷新
      return payload.exp * 1000 > Date.now() + 300000;
    } catch {
      return false;
    }
  }

  async _refreshToken() {
    this.currentToken = this.security.generateJWT(
      { sub: 'agent:my-agent' },
      this.keyId,
      3600000  // 1小时
    );

    // 安排下次刷新 (55分钟后)
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this._refreshToken(), 3300000);
  }
}
```

---

## 3. 消息完整性 (签名)

### 3.1 为什么需要签名？

**没有签名**: 任何人都可以伪造消息，声称来自任何Agent  
**有签名**: 接收方可以密码学方式验证发送者身份

### 3.2 消息签名

```javascript
// 生成你的签名密钥对 (只需一次，安全存储！)
const myKeys = security.generateKeyPair('agent:my-id:v1');

// 安全保存这些密钥：
console.log('公钥 (可自由分享):');
console.log(myKeys.publicKey);
console.log('\n私钥 (必须保密！):');
console.log(myKeys.privateKey);  // ← 生产环境绝不要分享或记录！

// 对外发消息进行签名
const message = createMessage({ intentType: IntentType.INFORM, content: '你好' });

const signatureData = security.signMessage(message, 'agent:my-id:v1');

// 将签名附加到消息
message.header.security = {
  signed: true,
  signature: signatureData.signature,
  ...signatureData,
};

// 消息现在包含：
// - signature (base64编码)
// - signedFields (哪些字段被签名了)
// - timestamp (何时签名的)
// - nonce (防止重放攻击)
```

### 3.3 验证签名

```javascript
// 注册受信任的公钥 (来自其他Agent/组织)
security.registerTrustedKey('agent:partner', `
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAhldWZ5XgYH9B+...
-----END PUBLIC KEY-----
`);

// 接收消息时：
function verifyAndProcess(receivedMessage) {
  const sigData = receivedMessage.header?.security;

  if (!sigData?.signed || !sigData.signature) {
    console.warn('⚠️ 来自以下Agent的未签名消息:', receivedMessage.header.from.agentId);
    // 决定：拒绝还是带警告接受？
  }

  const isValid = security.verifyMessageSignature(receivedMessage, sigData);

  if (!isValid) {
    throw new Error(`❌ 检测到伪造消息！
      来源: ${receivedMessage.header.from.agentId}
      操作: 拒绝并报告`);
  }

  console.log('✅ 签名验证通过！');
  processMessage(receivedMessage);
}
```

### 3.4 密钥管理最佳实践

```bash
# ✅ 应该：使用环境变量或密钥管理器
export AIP_PRIVATE_KEY="$(cat ~/.secrets/aip-private.pem)"
export AIP_PUBLIC_KEY="$(cat ~/.secrets/aip-public.pem)"

# ❌ 不应该：在源代码中硬编码密钥
# const privateKey = '-----BEGIN PRIVATE KEY-----\nMIIEv...';  # 错误！

# ✅ 应该：每个环境使用不同的密钥
# 开发环境: agent:dev:v1
# 预发布环境: agent:staging:v1
# 生产环境: agent:prod:v1

# ✅ 应该：每90天轮换密钥
# 使用AIP内置的轮换支持 (即将推出)
```

---

## 4. 端到端加密 (E2EE)

### 4.1 何时使用E2EE？

**使用E2EE的场景**：
- 内容包含个人身份信息 (PII)
- 敏感业务数据（金融、法律、医疗）
- 合规要求 (HIPAA, GDPR, SOC2)
- 多租户环境（管理员不应读取消息）

**跳过E2EE的场景**：
- 公开信息
- 性能关键的低延迟场景
- 调试/开发环境

### 4.2 E2EE工作流程

```javascript
// ===== 发送方 =====

// 第1步：为目标创建加密会话
const session = security.createSession('agent:recipient-id');

// 通过安全通道发送公钥给接收方
const myPublicKey = session.publicKey;  // 发送给接收方

// ===== 接收方 =====

// 第2步：完成密钥交换 (使用发送方的公钥)
const sharedKey = security.completeKeyExchange(session.sessionId, receivedPublicKey);

// 现在双方都有相同的 sharedKey！

// ===== 加密 (发送方) =====
const sensitiveContent = {
  ssn: '123-45-6789',
  accountNumber: 'ACC-XXXX-YYYY',
  diagnosis: 'Z病症',
};

const encrypted = security.encrypt(sensitiveContent, session.sessionId);

// encrypted = {
//   encryptedData: 'base64...',
//   iv: 'base64...',
//   authTag: 'base64...',
//   sessionId: 'e2ee:...'
// }

// ===== 解密 (接收方) =====
const decrypted = security.decrypt(encrypted);

console.log(decrypted);
// { ssn: '123-45-6789', accountNumber: '...', diagnosis: '...' }
```

### 4.3 使用的加密算法

| 组件 | 算法 | 原因 |
|------|------|------|
| 密钥交换 | X25519 (椭圆曲线Diffie-Hellman) | 快速、安全、前向保密 |
| 内容加密 | AES-256-GCM | 行业标准、认证加密 |
| 签名 | ED25519 | 快速验证、小密钥 |

---

## 5. 授权控制 (RBAC)

### 5.1 基于角色的访问控制

AIP内置支持 **基于角色的授权**：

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
      resources: ['*'],  // 通配符 = 所有资源
      actions: ['*'],    // 所有操作
    },
    {
      name: 'time_restricted_access',
      roles: ['OBSERVER'],
      resources: ['log:*'],
      actions: ['read'],
      conditions: {
        timeRange: { start: '09:00', end: '18:00' },  // 仅工作时间
      },
    },
  ],
});
```

### 5.2 检查权限

```javascript
const identity = {
  agentId: 'agent:researcher',
  roles: ['WORKER', 'EXPERT'],
  orgId: 'org:company-a',
};

// 检查特定权限
const canReadDocs = security.checkPermission(identity, 'document:contract.pdf', 'read');
// → true (WORKER 有读取文档的权限)

const canDelete = security.checkPermission(identity, 'document:contract.pdf', 'delete');
// → false (WORKER 不能删除)

const canCreateTask = security.checkPermission(identity, 'agent:writer', 'create_task');
// → false (只有 COORDINATOR 能创建任务)
```

### 5.3 自定义授权逻辑

对于复杂场景，实现自定义授权器：

```javascript
class CustomAuthorizer {
  constructor(security) {
    this.security = security;
  }

  async authorize(agentIdentity, action, resource, context = {}) {
    // 1. 先检查RBAC
    if (!this.security.checkPermission(agentIdentity, resource, action)) {
      return { allowed: false, reason: 'rbac_denied' };
    }

    // 2. 检查基于时间的限制
    if (this._isAfterHours() && !agentIdentity.roles.includes('ARBITRATOR')) {
      return { allowed: false, reason: 'after_hours' };
    }

    // 3. 检查IP白名单 (如果配置了)
    if (context.ip && !this._isIpWhitelisted(context.ip)) {
      return { allowed: false, reason: 'ip_not_allowed' };
    }

    // 4. 检查速率限制
    if (await this._isRateLimited(agentIdentity.agentId)) {
      return { allowed: false, reason: 'rate_limited' };
    }

    // 所有检查都通过了！
    return { allowed: true };
  }

  _isAfterHours() {
    const hour = new Date().getHours();
    return hour < 9 || hour > 18;  // 在9am-6pm之外
  }

  _isIpWhitelisted(ip) {
    const whitelist = process.env.AIP_IP_WHITELIST?.split(',') || [];
    return whitelist.length === 0 || whitelist.includes(ip);
  }

  async _isRateLimited(agentId) {
    // 这里实现基于Redis的速率限制
    return false;  // 占位符
  }
}
```

---

## 6. 审计日志

### 6.1 启用审计日志

```javascript
const security = createSecurityManager({
  auditLogEnabled: true,
  auditRetentionDays: 90,
  auditLogCallback: (entry) => {
    // 发送到外部日志系统 (Splunk, ELK, Datadog等)
    sendToLogAggregator(entry);
  },
});
```

### 6.2 审计日志条目结构

每条审计记录包含：

```javascript
{
  id: "audit_abc123",
  timestamp: 1713100000000,

  category: "security",       // security | authorization | streaming | gateway
  action: "message_signed",   // 发生了什么？

  details: {
    messageId: "msg_xyz",
    keyId: "agent:my-id:v1",
    algorithm: "ED25519"
  },

  // 自动添加：
  // - 源IP (如果有)
  // - 用户代理
  // - 请求ID (关联追踪)
}
```

### 6.3 查询审计日志

```javascript
// 获取最近的安全事件
const recentEvents = security.getAuditLog({
  category: 'security',
  since: Date.now() - 3600000,  // 最近1小时
  limit: 50,
});

// 获取所有认证失败记录
const authFailures = security.getAuditLog({
  action: 'jwt_verification_failed',
});

// 获取所有签名验证操作
const verifications = security.getAuditLog({
  action: ['message_signed', 'verification_success', 'verification_failed'],
});

console.log(`找到 ${verifications.length} 条签名操作记录`);
```

### 6.4 合规标准支持

AIP审计日志支持以下合规标准：

| 标准 | AIP如何帮助 |
|------|------------|
| **SOC 2** | 所有访问/认证事件的完整审计轨迹 |
| **GDPR** | 数据处理日志、同意跟踪 |
| **HIPAA** | PHI访问日志、加密证据 |
| **PCI-DSS** | 持卡人数据访问控制日志 |
| **ISO 27001** | 信息安全事件记录 |

---

## 7. 生产环境检查清单

### 部署前安全检查清单

#### ✅ 认证相关

- [ ] JWT令牌有效期短 (< 1小时)
- [ ] 已实现令牌刷新机制
- [ ] 私钥存储在密钥管理器中 (非代码)
- [ ] 不同环境使用不同密钥 (dev/staging/prod)
- [ ] 已建立密钥轮换计划 (每90天)

#### ✅ 消息安全

- [ ] 所有外发消息均已签名
- [ ] 所有传入消息已验证 (拒绝来自不可信源的未签名消息)
- [ ] 启用了Nonce验证 (防止重放攻击)
- [ ] 时间戳验证 (< 5分钟内)
- [ ] 对敏感数据流启用了E2EE

#### ✅ 传输层安全

- [ ] 全局强制 TLS 1.3
- [ ] 启用了证书固定 (可选但推荐)
- [ ] 完全禁用HTTP (重定向到HTTPS)
- [ ] 配置了HSTS头

#### ✅ 授权控制

- [ ] RBAC策略已定义并测试
- [ ] 应用了最小权限原则
- [ ] 管理员账户使用MFA
- [ ] 服务账户具有最小作用域

#### ✅ 日志与监控

- [ ] 启用了审计日志
- [ ] 日志发送到集中式SIEM
- [ ] 对可疑模式进行告警：
  - 多次认证失败 → 可能是暴力破解
  - 签名失败 → 可能是伪造尝试
  - 未知Agent连接 → 侦察行为？
- [ ] 日志保留满足合规要求 (≥ 90天)

#### ✅ 网络安全

- [ ] 防火墙规则限制端口 (仅暴露必要端口)
- [ ] Agent间通信使用VPN/专用网络
- [ ] 已部署DDoS防护
- [ ] 配置了速率限制

### 生产配置示例

```javascript
// config/production.js
module.exports = {
  security: {
    algorithm: 'ED25519',
    jwtExpiry: 3600000,              // 1小时
    tokenRefreshBuffer: 300000,      // 到期前5分钟刷新

    auditLogEnabled: true,
    auditRetentionDays: 180,          // 6个月 (合规要求)

    authorizationPolicies: require('./policies/rbac.json'),

    e2eeRequired: true,              // 强制所有通信使用E2EE
    rejectUnsignedMessages: true,    // 严格模式
  },

  transport: {
    tlsVersion: 'TLSv1.3',
    certificatePin: process.env.CERT_PIN,
    hstsMaxAge: 31536000,            // 1年
  },

  rateLimiting: {
    windowMs: 60000,                 // 1分钟
    maxRequests: 1000,               // 每个Agent每分钟
  },
};
```

---

## 8. 常见漏洞与缓解措施

### 漏洞1: 中间人攻击 (MitM)

**威胁**: 攻击者拦截并修改Agent之间的消息

**缓解措施**:
```javascript
// ✅ 始终使用TLS + 消息签名
const httpsAgent = new https.Agent({ ca: trustedCA });
const signature = security.signMessage(message, keyId);
```

### 漏洞2: 消息伪造

**威胁**: 攻击者创建假消息冒充另一个Agent

**缓解措施**:
```javascript
// ✅ 始终验证来自不可信源的签名
if (!security.verifyMessageSignature(msg, msg.security)) {
  blockAndReport(msg.header.from.agentId);
}
```

### 漏洞3: 重放攻击

**威胁**: 攻击者重新发送之前捕获的有效消息

**缓解措施**:
```javascript
// ✅ AIP自动在签名中包含nonce + 时间戳
// 拒绝超过5分钟的消息
if (Date.now() - msg.header.timestamp > 300000) {
  throw new Error('消息过时 - 可能是重放攻击');
}
```

### 漏洞4: 私钥泄露

**威胁**: 攻击者获取私钥，可以冒充Agent

**缓解措施**:
```javascript
// ✅ 使用短期凭证 + 轮换
// ✅ 监控异常活动
// ✅ 实现密钥撤销列表 (KRL)
security.revokeKey(compromisedKeyId);
```

### 漏洞5: 拒绝服务攻击 (DoS)

**威胁**: 用请求淹没网关

**缓解措施**:
```javascript
// ✅ 速率限制
// ✅ 断路器
// ✅ 资源配额
gateway.configureRateLimit({
  maxPerSecond: 100,
  burstAllowance: 200,
});
```

---

## 获取帮助

📧 **安全问题**: 381288868@qq.com (可提供PGP公钥)
💬 **一般问题**: 381288868@qq.com
📖 **文档**: https://docs.aip-protocol.org/security
🐛 **Bug报告**: GitHub Issues (如涉及安全请标记)

---

**记住**: 安全不是事后才添加的功能——它是可信Agent通信的基础！ 🛡️
