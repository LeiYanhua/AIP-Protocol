'use strict';

const crypto = require('crypto');
const AIPErrorCode = require('../gateway/aip-error-codes.cjs');

/**
 * AIP Error - 标准化错误类
 * @class AIPError
 */
class AIPError extends Error {
  constructor(errorCode, message, details = {}) {
    super(message);
    this.name = 'AIPError';
    this.code = errorCode.code;
    this.category = errorCode.category;
    this.retryable = errorCode.retryable;
    this.details = details;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AIPError);
    }
  }
}

/**
 * AIPSecurityManager - AIP 安全管理器
 *
 * 提供完整的安全功能:
 * 1. JWT认证
 * 2. 消息签名与验证 (ED25519)
 * 3. 端到端加密 (AES-256-GCM + X25519密钥交换)
 * 4. RBAC授权
 * 5. 审计日志
 *
 * @module AIPSecurity
 * @version 1.0.0
 */

class AIPSecurityManager {
  constructor(options = {}) {
    this.options = {
      algorithm: options.algorithm || 'ED25519',
      hashAlgorithm: options.hashAlgorithm || 'sha256',
      encryptionAlgorithm: options.encryptionAlgorithm || 'aes-256-gcm',
      keyExchangeAlgorithm: options.keyExchangeAlgorithm || 'x25519',
      jwtAlgorithm: options.jwtAlgorithm || (options.algorithm === 'ED25519' ? 'EdDSA' : 'RS256'),
      jwtExpiry: options.jwtExpiry || 3600000,
      tokenRefreshBuffer: options.tokenRefreshBuffer || 300000,
      auditLogEnabled: options.auditLogEnabled !== false,
      maxAuditLogEntries: options.maxAuditLogEntries || 10000,
      maxSessionAge: options.maxSessionAge || 3600000,
      ...options,
    };

    this._keyPairs = new Map();
    this._trustedPublicKeys = new Map();
    this._auditLog = [];
    this._sessionKeys = new Map();
    this._heartbeatTimer = null;
    this._cleanupTimer = null;
    this._sessionCleanupTimer = null;
    this._destroyed = false;

    if (this.options.auditLogEnabled) {
      this._startAuditLogCleanup();
    }
    
    if (this.options.maxSessionAge > 0) {
      this._startSessionCleanup();
    }
  }

  // ========== 密钥管理 ==========

  /**
   * 生成新的密钥对
   *
   * @param {string} [keyId] - 密钥标识（可选，自动生成）
   * @returns {Object} 密钥对信息 { keyId, publicKey, privateKey }
   */
  generateKeyPair(keyId) {
    if (this._destroyed) {
      throw new AIPError(AIPErrorCode.SECURITY_POLICY_VIOLATION, 'Security manager has been destroyed', { operation: 'generateKeyPair' });
    }

    const id = keyId || `key:v1:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;

    let publicKey, privateKey;

    try {
      switch (this.options.algorithm) {
        case 'ED25519':
          ({ publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
            publicKeyEncoding: { type: 'spki', format: 'pem' },
            privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
          }));
          break;

        case 'RSA':
          ({ publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
            modulusLength: 4096,
            publicKeyEncoding: { type: 'spki', format: 'pem' },
            privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
          }));
          break;

        default:
          throw new Error(`Unsupported algorithm: ${this.options.algorithm}`);
      }
    } catch (error) {
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, `Failed to generate key pair: ${error.message}`, { 
        operation: 'generateKeyPair',
        algorithm: this.options.algorithm,
        originalError: error.message 
      });
    }

    const keyPair = { keyId: id, publicKey, privateKey, createdAt: Date.now(), algorithm: this.options.algorithm };
    this._keyPairs.set(id, keyPair);

    this._log('security', 'key_generated', { keyId: id, algorithm: this.options.algorithm });

    return keyPair;
  }

  /**
   * 注册可信公钥（用于验证其他Agent的签名）
   *
   * @param {string} agentId - Agent标识
   * @param {string} publicKeyPEM - 公钥（PEM格式）
   * @param {Object} [metadata] - 元数据
   */
  registerTrustedKey(agentId, publicKeyPEM, metadata = {}) {
    this._trustedPublicKeys.set(agentId, {
      agentId,
      publicKey: publicKeyPEM,
      registeredAt: Date.now(),
      ...metadata,
    });

    this._log('security', 'key_registered', { agentId });
  }

  // ========== 消息签名与验证 ==========

  /**
   * 对消息进行数字签名
   *
   * @param {Object} message - AIP消息对象
   * @param {string} keyId - 签名密钥ID
   * @returns {Object} 签名结果 { signature, signedFields, timestamp, nonce }
   */
  signMessage(message, keyId) {
    const keyPair = this._keyPairs.get(keyId);
    if (!keyPair) {
      throw new AIPError(AIPErrorCode.SECURITY_POLICY_VIOLATION, `Key not found: ${keyId}`, { operation: 'signMessage' });
    }

    const fieldsToSign = [
      'header.messageId',
      'header.timestamp',
      'payload.intent.type',
      'header.from.agentId',
      'header.to.agentId',
    ];

    const canonicalData = this._extractFieldsForSigning(message, fieldsToSign);
    const timestamp = Date.now();
    const nonce = crypto.randomBytes(32).toString('base64');
    const signData = `${canonicalData}|${timestamp}|${nonce}`;

    let signature;
    try {
      signature = crypto.sign(this.options.hashAlgorithm, Buffer.from(signData), keyPair.privateKey);
    } catch (error) {
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, 'Failed to sign message', { originalError: error.message });
    }

    this._log('security', 'message_signed', { messageId: message.header?.messageId, keyId });

    return {
      signature: signature.toString('base64'),
      signedFields: fieldsToSign,
      timestamp,
      nonce,
      algorithm: this.options.algorithm,
      keyId,
    };
  }

  /**
   * 验证签名（用于测试）
   *
   * @param {Object} signedMessage - 签名后的消息
   * @param {string} keyId - 密钥ID
   * @returns {boolean} 是否有效
   */
  verifySignature(signedMessage, keyId) {
    const keyPair = this._keyPairs.get(keyId);
    if (!keyPair) {
      return false;
    }

    try {
      const signatureData = signedMessage.header?.security;
      if (!signatureData) {
        return false;
      }

      const fieldsToSign = signatureData.signedFields || [
        'header.messageId',
        'header.timestamp',
        'payload.intent.type',
        'header.from.agentId',
        'header.to.agentId',
      ];

      const canonicalData = this._extractFieldsForSigning(signedMessage, fieldsToSign);
      const signData = `${canonicalData}|${signatureData.timestamp}|${signatureData.nonce}`;
      const signature = Buffer.from(signatureData.signature, 'base64');

      const isValid = crypto.verify(
        this.options.hashAlgorithm,
        Buffer.from(signData),
        keyPair.publicKey,
        signature
      );

      return isValid;
    } catch (error) {
      return false;
    }
  }

  /**
   * 验证消息签名
   *
   * @param {Object} message - AIP消息对象
   * @param {Object} signatureData - 签名数据
   * @returns {boolean} 是否有效
   */
  verifyMessageSignature(message, signatureData) {
    const trustedKey = this._trustedPublicKeys.get(message.header?.from?.agentId);
    if (!trustedKey) {
      this._log('security', 'verification_failed', { reason: 'unknown_agent', agentId: message.header?.from?.agentId });
      return false;
    }

    try {
      const canonicalData = this._extractFieldsForSigning(message, signatureData.signedFields);
      const signData = `${canonicalData}|${signatureData.timestamp}|${signatureData.nonce}`;
      const signature = Buffer.from(signatureData.signature, 'base64');

      const isValid = crypto.verify(
        this.options.hashAlgorithm,
        Buffer.from(signData),
        trustedKey.publicKey,
        signature
      );

      if (!isValid) {
        this._log('security', 'signature_invalid', { messageId: message.header?.messageId });
      }

      return isValid;
    } catch (error) {
      this._log('security', 'verification_error', { error: error.message });
      return false;
    }
  }

  /**
   * 提取待签名字段
   * @private
   */
  _extractFieldsForSigning(message, fields) {
    return fields.map(field => {
      const value = this._getNestedValue(message, field);
      return value !== undefined ? String(value) : '';
    }).join('|');
  }

  /**
   * 获取嵌套属性值
   * @private
   */
  _getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  // ========== 加密/解密 ==========

  /**
   * 生成会话密钥（用于E2EE）
   *
   * @param {string} targetAgentId - 目标Agent ID
   * @returns {Object} { sessionId, publicKey, ephemeralPrivateKey }
   */
  createSession(targetAgentId) {
    const sessionId = `e2ee:${Date.now()}:${crypto.randomBytes(8).toString('hex')}`;

    const ephemeralKeyPair = crypto.generateKeyPairSync(this.options.keyExchangeAlgorithm, {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    this._sessionKeys.set(sessionId, {
      sessionId,
      targetAgentId,
      ephemeralPublicKey: ephemeralKeyPair.publicKey,
      ephemeralPrivateKey: ephemeralKeyPair.privateKey,
      createdAt: Date.now(),
    });

    return {
      sessionId,
      publicKey: ephemeralKeyPair.publicKey,
    };
  }

  /**
   * 完成密钥交换并派生共享密钥
   *
   * @param {string} sessionId - 会话ID
   * @param {string} peerPublicKey - 对端的公钥
   * @returns {Buffer} 共享密钥
   */
  completeKeyExchange(sessionId, peerPublicKey) {
    if (this._destroyed) {
      throw new AIPError(AIPErrorCode.SECURITY_POLICY_VIOLATION, 'Security manager has been destroyed', { operation: 'completeKeyExchange' });
    }

    if (!peerPublicKey || typeof peerPublicKey !== 'string') {
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, 'Invalid peer public key: must be a non-empty string', { operation: 'completeKeyExchange' });
    }

    const session = this._sessionKeys.get(sessionId);
    if (!session) {
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, `Session not found: ${sessionId}`, { operation: 'completeKeyExchange' });
    }

    let sharedSecret;

    try {
      sharedSecret = crypto.diffieHellman({
        privateKey: session.ephemeralPrivateKey,
        publicKey: peerPublicKey,
      });
    } catch (error) {
      this._log('security', 'key_exchange_failed', { 
        sessionId,
        error: error.message,
        reason: 'invalid_peer_key_or_mismatch'
      });
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, `Key exchange failed: ${error.message}`, { 
        operation: 'completeKeyExchange',
        sessionId,
        originalError: error.message 
      });
    }

    const sharedKey = crypto.createHash('sha256')
      .update(sharedSecret)
      .digest();

    session.sharedKey = sharedKey;
    session.establishedAt = Date.now();

    this._log('security', 'key_exchange_completed', { sessionId, targetAgentId: session.targetAgentId });

    return sharedKey;
  }

  /**
   * 加密消息内容
   *
   * @param {Object|string} content - 待加密的内容
   * @param {string} sessionId - 会话ID
   * @returns {Object} { encryptedData, iv, authTag, algorithm }
   */
  encrypt(content, sessionId) {
    if (this._destroyed) {
      throw new AIPError(AIPErrorCode.SECURITY_POLICY_VIOLATION, 'Security manager has been destroyed', { operation: 'encrypt' });
    }

    const session = this._sessionKeys.get(sessionId);
    if (!session || !session.sharedKey) {
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, 'No valid session or shared key', { operation: 'encrypt' });
    }

    let cipher, iv, encrypted, authTag;

    try {
      iv = crypto.randomBytes(16);
      cipher = crypto.createCipheriv(this.options.encryptionAlgorithm, session.sharedKey, iv);

      const plaintext = typeof content === 'string' ? content : JSON.stringify(content);
      encrypted = cipher.update(plaintext, 'utf8', 'base64');
      encrypted += cipher.final('base64');
      authTag = cipher.getAuthTag();
    } catch (error) {
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, `Encryption failed: ${error.message}`, { 
        operation: 'encrypt',
        sessionId,
        originalError: error.message 
      });
    }

    this._log('security', 'content_encrypted', { sessionId, algorithm: this.options.encryptionAlgorithm });

    return {
      encryptedData: encrypted,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      algorithm: this.options.encryptionAlgorithm,
      sessionId,
    };
  }

  /**
   * 解密消息内容
   *
   * @param {Object} encryptedObj - 加密数据对象
   * @returns {Object|string} 解密后的内容
   */
  decrypt(encryptedObj) {
    if (this._destroyed) {
      throw new AIPError(AIPErrorCode.SECURITY_POLICY_VIOLATION, 'Security manager has been destroyed', { operation: 'decrypt' });
    }

    if (!encryptedObj || typeof encryptedObj !== 'object') {
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, 'Invalid encrypted object: must be a non-null object', { operation: 'decrypt' });
    }

    const session = this._sessionKeys.get(encryptedObj.sessionId);
    if (!session || !session.sharedKey) {
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, 'No valid session or shared key for decryption', { 
        operation: 'decrypt',
        sessionId: encryptedObj.sessionId 
      });
    }

    let decipher, decrypted;

    try {
      decipher = crypto.createDecipheriv(
        this.options.encryptionAlgorithm,
        session.sharedKey,
        Buffer.from(encryptedObj.iv, 'base64')
      );

      decipher.setAuthTag(Buffer.from(encryptedObj.authTag, 'base64'));

      decrypted = decipher.update(encryptedObj.encryptedData, 'base64', 'utf8');
      decrypted += decipher.final('utf8');
    } catch (error) {
      this._log('security', 'decryption_failed', { 
        sessionId: encryptedObj.sessionId,
        error: error.message,
        reason: 'authentication_failure_or_tampering_detected'
      });
      throw new AIPError(AIPErrorCode.ENCRYPTION_ERROR, `Decryption failed: data may be tampered or corrupted (${error.message})`, { 
        operation: 'decrypt',
        sessionId: encryptedObj.sessionId,
        originalError: error.message 
      });
    }

    try {
      return JSON.parse(decrypted);
    } catch {
      return decrypted;
    }
  }

  // ========== JWT 认证 ==========

  /**
   * 生成JWT Token
   *
   * @param {Object} payload - Token载荷
   * @param {string} keyId - 签名密钥ID
   * @param {number} [expiry] - 过期时间（毫秒），默认使用配置值
   * @returns {string} JWT Token字符串
   */
  generateJWT(payload, keyId, expiry) {
    const keyPair = this._keyPairs.get(keyId);
    if (!keyPair) {
      throw new AIPError(AIPErrorCode.SECURITY_POLICY_VIOLATION, `Key not found for JWT generation: ${keyId}`, { operation: 'generateJWT' });
    }

    const now = Date.now();
    const tokenPayload = {
      ...payload,
      iat: Math.floor(now / 1000),
      exp: Math.floor((now + (expiry || this.options.jwtExpiry)) / 1000),
      jti: crypto.randomBytes(16).toString('hex'),
      iss: payload.iss || 'aip-protocol',
      sub: payload.sub || keyId,
    };

    const header = {
      alg: this.options.jwtAlgorithm,
      typ: 'JWT',
    };

    const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
    const encodedPayload = Buffer.from(JSON.stringify(tokenPayload)).toString('base64url');

    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signature = crypto.sign(this.options.jwtAlgorithm, Buffer.from(signingInput), keyPair.privateKey);

    const token = `${signingInput}.${signature.toString('base64url')}`;

    this._log('security', 'jwt_generated', { subject: tokenPayload.sub, expiry: tokenPayload.exp });

    return token;
  }

  /**
   * 验证JWT Token
   *
   * @param {string} token - JWT Token字符串
   * @returns {Object} 解码后的载荷（如果有效）
   */
  verifyJWT(token) {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        throw new Error('Invalid JWT format');
      }

      const [encodedHeader, encodedPayload, signature] = parts;
      const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString());
      const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString());

      const signingInput = `${encodedHeader}.${encodedPayload}`;
      const signatureBuffer = Buffer.from(signature, 'base64url');

      const now = Date.now();
      if (payload.exp && payload.exp * 1000 < now) {
        throw new Error('Token expired');
      }

      if (this._trustedPublicKeys.has(payload.iss)) {
        const trustedKey = this._trustedPublicKeys.get(payload.iss);
        const isValid = crypto.verify(this.options.jwtAlgorithm, signingInput, trustedKey.publicKey, signatureBuffer);

        if (!isValid) {
          throw new Error('Invalid signature');
        }
      }

      this._log('security', 'jwt_verified', { subject: payload.sub, issuer: payload.iss });

      return payload;
    } catch (error) {
      this._log('security', 'jwt_verification_failed', { error: error.message });
      throw new AIPError(AIPErrorCode.AUTHENTICATION_FAILED, `JWT verification failed: ${error.message}`, { operation: 'verifyJWT' });
    }
  }

  // ========== RBAC 授权 ==========

  /**
   * 检查权限
   *
   * @param {Object} identity - 身份信息 { agentId, roles, permissions }
   * @param {string} resource - 资源标识
   * @param {string} action - 操作类型
   * @returns {boolean} 是否有权限
   */
  checkPermission(identity, resource, action) {
    const policies = this.options.authorizationPolicies || [];

    for (const policy of policies) {
      if (this._matchesPolicy(identity, policy, resource, action)) {
        this._log('authorization', 'permission_granted', {
          agentId: identity.agentId,
          resource,
          action,
          policy: policy.name,
        });
        return true;
      }
    }

    this._log('authorization', 'permission_denied', {
      agentId: identity.agentId,
      resource,
      action,
    });

    return false;
  }

  /**
   * 匹配策略规则
   * @private
   */
  _matchesPolicy(identity, policy, resource, action) {
    if (policy.resources && !policy.resources.some(r => this._matchPattern(resource, r))) {
      return false;
    }

    if (policy.actions && !policy.actions.includes(action)) {
      return false;
    }

    if (policy.roles && !identity.roles?.some(r => policy.roles.includes(r))) {
      return false;
    }

    if (policy.conditions) {
      for (const [key, value] of Object.entries(policy.conditions)) {
        if (identity[key] !== value) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * 简单模式匹配
   * @private
   */
  _matchPattern(str, pattern) {
    if (pattern === '*') return true;
    if (pattern.endsWith('*')) {
      return str.startsWith(pattern.slice(0, -1));
    }
    return str === pattern;
  }

  // ========== 审计日志 ==========

  /**
   * 记录审计日志
   * @private
   */
  _log(category, action, details = {}) {
    if (!this.options.auditLogEnabled || this._destroyed) return;

    let id;
    try {
      id = crypto.randomBytes(8).toString('hex');
    } catch (error) {
      id = `fallback:${Date.now()}:${Math.random().toString(36).substring(2, 10)}`;
    }

    const entry = {
      timestamp: Date.now(),
      category,
      action,
      details,
      id,
    };

    try {
      this._auditLog.push(entry);

      if (this._auditLog.length > this.options.maxAuditLogEntries) {
        const removed = this._auditLog.shift();
        if (this.options.auditLogOverflowCallback) {
          try {
            this.options.auditLogOverflowCallback(removed);
          } catch (callbackError) {
            console.error('[AIPSecurity] Audit log overflow callback error:', callbackError.message);
          }
        }
      }

      if (this.options.auditLogCallback) {
        try {
          this.options.auditLogCallback(entry);
        } catch (callbackError) {
          console.error('[AIPSecurity] Audit log callback error:', callbackError.message);
        }
      }
    } catch (error) {
      console.error('[AIPSecurity] Failed to write audit log:', error.message);
    }
  }

  /**
   * 获取审计日志
   *
   * @param {Object} [filter] - 过滤条件
   * @param {number} [limit] - 返回数量限制
   * @returns {Array<Object>} 审计日志条目
   */
  getAuditLog(filter = {}, limit = 100) {
    let logs = [...this._auditLog];

    if (filter.category) {
      logs = logs.filter(l => l.category === filter.category);
    }
    if (filter.action) {
      logs = logs.filter(l => l.action === filter.action);
    }
    if (filter.since) {
      logs = logs.filter(l => l.timestamp >= filter.since);
    }
    if (filter.until) {
      logs = logs.filter(l => l.timestamp <= filter.until);
    }

    logs.sort((a, b) => b.timestamp - a.timestamp);
    return logs.slice(0, limit);
  }

  /**
   * 启动审计日志清理定时器
   * @private
   */
  _startAuditLogCleanup() {
    const maxAge = this.options.auditRetentionDays ? this.options.auditRetentionDays * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const interval = this.options.auditCleanupInterval || 3600000;

    this._cleanupTimer = setInterval(() => {
      const cutoff = Date.now() - maxAge;
      const before = this._auditLog.length;
      this._auditLog = this._auditLog.filter(entry => entry.timestamp > cutoff);
      const cleaned = before - this._auditLog.length;

      if (cleaned > 0) {
        console.log(`[AIPSecurity] Audit log cleanup: removed ${cleaned} entries`);
      }
    }, interval).unref();
  }

  _startSessionCleanup() {
    const interval = Math.min(this.options.maxSessionAge / 2, 1800000);

    this._sessionCleanupTimer = setInterval(() => {
      const now = Date.now();
      const cutoff = now - this.options.maxSessionAge;
      let cleaned = 0;

      for (const [sessionId, session] of this._sessionKeys.entries()) {
        if ((session.createdAt || session.establishedAt || now) < cutoff) {
          this._sessionKeys.delete(sessionId);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        console.log(`[AIPSecurity] Session cleanup: removed ${cleaned} expired sessions`);
        this._log('security', 'session_cleanup', { sessionsRemoved: cleaned });
      }
    }, interval).unref();
  }

  // ========== 工具方法 ==========

  /**
   * 计算内容的哈希值（用于完整性校验）
   *
   * @param {*} content - 内容
   * @param {string} [algorithm] - 哈希算法
   * @returns {string} 十六进制哈希值
   */
  hashContent(content, algorithm = this.options.hashAlgorithm) {
    const data = typeof content === 'string' ? content : JSON.stringify(content);
    return crypto.createHash(algorithm).update(data).digest('hex');
  }

  /**
   * 销毁实例（清理敏感资源）
   */
  destroy() {
    if (this._destroyed) {
      return;
    }

    this._destroyed = true;

    if (this._cleanupTimer) {
      clearInterval(this._cleanupTimer);
      this._cleanupTimer = null;
    }
    
    if (this._sessionCleanupTimer) {
      clearInterval(this._sessionCleanupTimer);
      this._sessionCleanupTimer = null;
    }

    for (const [keyId, keyPair] of this._keyPairs.entries()) {
      if (keyPair.privateKey) {
        keyPair.privateKey = null;
      }
    }
    this._keyPairs.clear();

    for (const [agentId, trustedKey] of this._trustedPublicKeys.entries()) {
      if (trustedKey.publicKey) {
        trustedKey.publicKey = null;
      }
    }
    this._trustedPublicKeys.clear();

    for (const [sessionId, session] of this._sessionKeys.entries()) {
      if (session.ephemeralPrivateKey) {
        session.ephemeralPrivateKey = null;
      }
      if (session.sharedKey) {
        session.sharedKey.fill(0);
        session.sharedKey = null;
      }
    }
    this._sessionKeys.clear();

    const logLength = this._auditLog.length;
    this._auditLog = [];

    console.log(`[AIPSecurity] Instance destroyed. Cleared: ${logLength} audit entries, all sensitive data zeroed`);
  }

  get isDestroyed() {
    return this._destroyed;
  }
}

module.exports = {
  AIPSecurityManager,
  AIPError,
};
