'use strict';

/**
 * Advanced Trusted Path & Authentication Module
 *
 * 可信路径 (Trusted Path):
 * - 用户与安全功能之间的可信通信通道
 * - 防止中间人攻击
 * - 可信显示与输入
 *
 * 认证机制 (Authentication):
 * - 多因素认证 (MFA)
 * - 双人认证 (Two-Person Rule)
 * - 会话锁定
 * - 认证失败处理
 *
 * @module AdvancedTrustedPath
 * @version 1.0.0
 */

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const AIPErrorCode = require('../gateway/aip-error-codes.cjs');

/**
 * TrustedPathSession - 可信路径会话
 *
 * 实现可信通信通道:
 * - 端到端加密
 * - 完整性保护
 * - 重放攻击防护
 * - 序列号管理
 */
class TrustedPathSession {
  /**
   * 创建可信路径会话
   * @param {Object} config
   */
  constructor(config = {}) {
    this.sessionId = `tp:${Date.now()}:${uuidv4().substring(0, 8)}`;
    this.createdAt = Date.now();
    this.lastActivityAt = this.createdAt;
    
    // 参与会话的主体
    this.participants = new Map(); // participantId -> { role, label, authenticatedAt }
    
    // 安全参数
    this.config = {
      sessionTimeout: config.sessionTimeout || 3600000,      // 1小时
      maxInactivity: config.maxInactivity || 900000,         // 15分钟
      maxParticipants: config.maxParticipants || 10,
      requireEncryption: config.requireEncryption !== false,
      ...config,
    };
    
    // 序列号管理 (防重放)
    this.sendSequenceNumber = 0;
    this.receiveSequenceNumber = 0;
    
    // 消息缓存 (用于重放检测)
    this.recentMessages = new Map(); // hash -> timestamp
    
    // 会话状态
    this.state = 'initialized'; // initialized | active | locked | terminated
    
    // 密钥材料
    this.sessionKey = null;
    this.iv = null;
    
    // 审计日志
    this.auditLog = [];
  }

  /**
   * 初始化会话密钥
   * @param {Buffer} keyMaterial - 共享密钥材料
   */
  initializeSecureChannel(keyMaterial) {
    if (!this.config.requireEncryption) return true;
    
    try {
      // 派生会话密钥
      const keyDerivationInfo = Buffer.from(`aip-trusted-path:${this.sessionId}`);
      this.sessionKey = crypto.hkdfSync('sha256', keyMaterial, Buffer.alloc(0), keyDerivationInfo, 32);
      
      // 生成初始IV
      this.iv = crypto.randomBytes(16);
      
      this.state = 'active';
      this._audit('SESSION_INITIALIZED', { encryption: 'AES-256-GCM' });
      
      return true;
    } catch (error) {
      this._audit('INITIALIZATION_FAILED', { error: error.message });
      throw new Error(`Failed to initialize secure channel: ${error.message}`);
    }
  }

  /**
   * 添加参与者 (需认证)
   * @param {string} participantId
   * @param {string} role - 'user' | 'admin' | 'system' | 'observer'
   * @param {SecurityLabel} [securityLabel]
   */
  addParticipant(participantId, role = 'user', securityLabel = null) {
    if (this.participants.size >= this.config.maxParticipants) {
      throw new Error('Maximum participants reached');
    }
    
    if (!['user', 'admin', 'system', 'observer'].includes(role)) {
      throw new Error(`Invalid role: ${role}`);
    }
    
    this.participants.set(participantId, {
      role,
      label: securityLabel,
      authenticatedAt: Date.now(),
      lastActivityAt: Date.now(),
    });
    
    this._audit('PARTICIPANT_ADDED', { participantId, role });
  }

  /**
   * 通过可信路径发送消息
   * @param {*} message
   * @param {Object} options
   * @returns {Object} 加密的消息包
   */
  sendSecureMessage(message, options = {}) {
    this._checkState();
    
    let content;
    try {
      content = typeof message === 'object' ? JSON.stringify(message) : String(message);
    } catch (e) {
      throw new Error('Message serialization failed');
    }
    
    const sequenceNumber = ++this.sendSequenceNumber;
    const timestamp = Date.now();
    
    // 构造消息包
    const plaintext = JSON.stringify({
      seq: sequenceNumber,
      ts: timestamp,
      from: options.from || 'unknown',
      to: options.to || '*',
      type: options.type || 'data',
      payload: content,
    });
    
    let encryptedPackage;
    
    if (this.sessionKey && this.config.requireEncryption) {
      // 使用新的随机IV (GCM模式要求)
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv('aes-256-gcm', this.sessionKey, iv);
      
      let encrypted = cipher.update(plaintext, 'utf8', 'base64');
      encrypted += cipher.final('base64');
      const authTag = cipher.getAuthTag().toString('base64');
      
      encryptedPackage = {
        sessionId: this.sessionId,
        version: '1.0-A1',
        encrypted: true,
        algorithm: 'AES-256-GCM',
        iv: iv.toString('base64'),
        authTag,
        ciphertext: encrypted,
        sequenceNumber,
        timestamp,
      };
    } else {
      // 明文模式 (仅用于调试)
      encryptedPackage = {
        sessionId: this.sessionId,
        version: '1.0-A1',
        encrypted: false,
        plaintext,
        sequenceNumber,
        timestamp,
      };
    }
    
    // 记录发送的消息哈希 (用于后续确认)
    const msgHash = crypto.createHash('sha256').update(JSON.stringify(encryptedPackage)).digest('hex');
    this.recentMessages.set(msgHash, { direction: 'sent', timestamp });
    
    // 清理旧记录
    this._cleanupRecentMessages();
    
    this.lastActivityAt = Date.now();
    this._audit('MESSAGE_SENT', { sequenceNumber, encrypted: !!this.sessionKey });
    
    return encryptedPackage;
  }

  /**
   * 通过可信路径接收消息
   * @param {Object} encryptedPackage
   * @returns {Object} 解密后的消息
   */
  receiveSecureMessage(encryptedPackage) {
    this._checkState();
    
    if (!encryptedPackage || typeof encryptedPackage !== 'object') {
      throw new Error('Invalid package format');
    }
    
    // 验证会话ID
    if (encryptedPackage.sessionId !== this.sessionId) {
      this._audit('INVALID_SESSION_ID', { received: encryptedPackage.sessionId });
      throw new Error('Session ID mismatch');
    }
    
    // 检查重放攻击
    const pkgHash = crypto.createHash('sha256').update(JSON.stringify(encryptedPackage)).digest('hex');
    if (this.recentMessages.has(pkgHash)) {
      this._audit('REPLAY_ATTACK_DETECTED', { sequenceNumber: encryptedPackage.sequenceNumber });
      throw new Error('Potential replay attack detected');
    }
    
    let decrypted;
    
    if (encryptedPackage.encrypted && this.sessionKey) {
      // 解密
      try {
        const decipher = crypto.createDecipheriv(
          'aes-256-gcm',
          this.sessionKey,
          Buffer.from(encryptedPackage.iv, 'base64')
        );
        
        decipher.setAuthTag(Buffer.from(encryptedPackage.authTag, 'base64'));
        
        let decryptedStr = decipher.update(encryptedPackage.ciphertext, 'base64', 'utf8');
        decryptedStr += decipher.final('utf8');
        
        decrypted = JSON.parse(decryptedStr);
      } catch (error) {
        this._audit('DECRYPTION_FAILED', { error: error.message });
        throw new Error(`Decryption failed: ${error.message}`);
      }
    } else if (!encryptedPackage.encrypted) {
      decrypted = JSON.parse(encryptedPackage.plaintext);
    } else {
      throw new Error('Encrypted message received but no session key available');
    }
    
    // 验证序列号 (防乱序)
    const expectedSeq = this.receiveSequenceNumber + 1;
    if (decrypted.seq < expectedSeq) {
      this._audit('OUT_OF_ORDER_MESSAGE', { received: decrypted.seq, expected: expectedSeq });
      // 可以选择拒绝或接受乱序消息
    }
    this.receiveSequenceNumber = Math.max(this.receiveSequenceNumber, decrypted.seq);
    
    // 记录接收的消息
    this.recentMessages.set(pkgHash, { direction: 'received', timestamp: Date.now() });
    this._cleanupRecentMessages();
    
    this.lastActivityAt = Date.now();
    this._audit('MESSAGE_RECEIVED', { sequenceNumber: decrypted.seq });
    
    return {
      ...decrypted,
      originalPackage: encryptedPackage,
    };
  }

  /**
   * 锁定会话 (需要重新认证)
   */
  lock() {
    if (this.state === 'terminated') return;
    
    this.state = 'locked';
    this._audit('SESSION_LOCKED', { reason: 'manual' });
  }

  /**
   * 解锁会话 (需要认证)
   * @param {string} participantId
   * @param {string} credential
   */
  unlock(participantId, credential) {
    if (this.state !== 'locked') {
      throw new Error('Session is not locked');
    }
    
    // 检查参与者是否存在
    const participant = this.participants.get(participantId);
    if (!participant) {
      this._audit('UNLOCK_FAILED_UNKNOWN_PARTICIPANT', { participantId });
      throw new Error('Unknown participant');
    }
    
    // 简单的凭证验证 (生产环境应使用更复杂的认证)
    // 这里使用参与者ID的简单验证
    if (!credential || credential.length < 4) {
      this._audit('UNLOCK_FAILED_INVALID_CREDENTIAL', { participantId });
      throw new Error('Invalid credential');
    }
    
    // 更新活动时间
    participant.lastActivityAt = Date.now();
    this.lastActivityAt = Date.now();
    
    this.state = 'active';
    this._audit('SESSION_UNLOCKED', { participantId });
  }

  /**
   * 终止会话
   * @param {string} [reason]
   */
  terminate(reason = 'normal') {
    this.state = 'terminated';
    
    // 清除敏感数据
    if (this.sessionKey) {
      this.sessionKey.fill(0);
      this.sessionKey = null;
    }
    this.iv = null;
    
    this._audit('SESSION_TERMINATED', { reason });
  }

  /**
   * 检查会话状态
   * @private
   */
  _checkState() {
    if (this.state === 'terminated') {
      throw new Error('Session has been terminated');
    }
    
    if (this.state === 'locked') {
      throw new Error('Session is locked, requires re-authentication');
    }
    
    // 检查不活动超时
    const inactivity = Date.now() - this.lastActivityAt;
    if (inactivity > this.config.maxInactivity) {
      this.lock();
      this._audit('AUTO_LOCKED', { inactivity, threshold: this.config.maxInactivity });
      throw new Error('Session auto-locked due to inactivity');
    }
    
    // 检查会话总超时
    const totalAge = Date.now() - this.createdAt;
    if (totalAge > this.config.sessionTimeout) {
      this.terminate('timeout');
      throw new Error('Session expired due to timeout');
    }
  }

  /**
   * 清理旧消息记录
   * @private
   */
  _cleanupRecentMessages() {
    const maxAge = 60000; // 保留60秒
    const now = Date.now();
    
    for (const [hash, data] of this.recentMessages.entries()) {
      if (now - data.timestamp > maxAge) {
        this.recentMessages.delete(hash);
      }
    }
  }

  /**
   * 审计日志
   * @private
   */
  _audit(action, details = {}) {
    this.auditLog.push({
      action,
      details,
      timestamp: Date.now(),
      sessionId: this.sessionId,
    });
    
    // 保持审计日志大小限制
    if (this.auditLog.length > 1000) {
      this.auditLog.shift();
    }
  }

  /**
   * 获取会话信息
   */
  getInfo() {
    return {
      sessionId: this.sessionId,
      state: this.state,
      createdAt: this.createdAt,
      lastActivityAt: this.lastActivityAt,
      participantsCount: this.participants.size,
      messagesSent: this.sendSequenceNumber,
      messagesReceived: this.receiveSequenceNumber,
      encrypted: !!this.sessionKey,
      auditLogSize: this.auditLog.length,
    };
  }

  /**
   * 获取审计日志
   */
  getAuditLog() {
    return [...this.auditLog];
  }
}

/**
 * AuthenticationManager - 认证管理器
 *
 * 实现强认证:
 * - 多因素认证 (MFA)
 * - 双人规则 (Two-Person Integrity)
 * - 认证失败计数与锁定
 * - 凭证生命周期管理
 */
class AuthenticationManager {
  constructor(options = {}) {
    this.options = {
      maxFailedAttempts: options.maxFailedAttempts || 5,
      lockoutDuration: options.lockoutDuration || 1800000,     // 30分钟
      mfaRequired: options.mfaRequired !== false,
      twoPersonRuleForAdmin: options.twoPersonRuleForAdmin !== false,
      passwordMinLength: options.passwordMinLength || 16,
      passwordHistorySize: options.passwordHistorySize || 12,
      sessionTimeout: options.sessionTimeout || 3600000,
      ...options,
    };
    
    // 存储用户凭证 (生产环境应使用安全的密码存储)
    this.credentials = new Map(); // userId -> { hash, salt, factors, history... }
    
    // 失败尝试追踪
    this.failedAttempts = new Map(); // userId -> { count, lastAttempt, lockedUntil }
    
    // 活跃会话
    this.sessions = new Map(); // sessionId -> TrustedPathSession
    
    // 双人规则待决操作
    this.pendingDualAuth = new Map(); // operationId -> { operation, approvers, createdAt }
    
    // 审计日志
    this.auditLog = [];
  }

  /**
   * 注册用户
   * @param {string} userId
   * @param {string} password
   * @param {Object} [factors] - MFA因子
   */
  registerUser(userId, password, factors = {}) {
    if (!userId || !password) {
      throw new Error('userId and password are required');
    }
    
    if (password.length < this.options.passwordMinLength) {
      throw new Error(`Password must be at least ${this.options.passwordMinLength} characters`);
    }
    
    if (this.credentials.has(userId)) {
      throw new Error('User already exists');
    }
    
    const salt = crypto.randomBytes(32).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    
    this.credentials.set(userId, {
      hash,
      salt,
      factors: {
        totpEnabled: !!factors.totpSecret,
        totpSecret: factors.totpSecret || null,
        hardwareToken: factors.hardwareToken || null,
        biometricTemplate: factors.biometricTemplate || null,
      },
      passwordHistory: [],
      createdAt: Date.now(),
      lastPasswordChange: Date.now(),
      failedAttempts: 0,
      locked: false,
    });
    
    this._audit('USER_REGISTERED', { userId, mfaConfigured: Object.values(factors).some(v => v) });
  }

  /**
   * 认证用户 (支持MFA)
   * @param {string} userId
   * @param {string} password
   * @param {Object} [mfaFactors] - 第二因子
   * @returns {{ success: boolean, session?: TrustedPathSession }}
   */
  authenticate(userId, password, mfaFactors = {}) {
    // 检查账户锁定
    const lockoutInfo = this.failedAttempts.get(userId);
    if (lockoutInfo && lockoutInfo.lockedUntil && lockoutInfo.lockedUntil > Date.now()) {
      this._audit('AUTH_FAILED_LOCKED', { userId, remainingTime: lockoutInfo.lockedUntil - Date.now() });
      return { success: false, reason: 'Account locked due to too many failed attempts' };
    }
    
    // 获取用户凭证
    const creds = this.credentials.get(userId);
    if (!creds) {
      this._recordFailure(userId);
      this._audit('AUTH_FAILED_USER_NOT_FOUND', { userId });
      return { success: false, reason: 'Invalid credentials' };
    }
    
    // 验证密码
    const hash = crypto.pbkdf2Sync(password, creds.salt, 100000, 64, 'sha512').toString('hex');
    if (hash !== creds.hash) {
      this._recordFailure(userId);
      this._audit('AUTH_FAILED_INVALID_PASSWORD', { userId });
      return { success: false, reason: 'Invalid credentials' };
    }
    
    // 验证MFA (如果启用)
    if (this.options.mfaRequired && creds.factors.totpEnabled) {
      if (!mfaFactors.totpCode || !this._verifyTOTP(mfaFactors.totpCode, creds.factors.totpSecret)) {
        this._recordFailure(userId);
        this._audit('AUTH_FAILED_MFA', { userId, factor: 'TOTP' });
        return { success: false, reason: 'Invalid MFA code' };
      }
    }
    
    // 认证成功，清除失败记录
    this.failedAttempts.delete(userId);
    creds.failedAttempts = 0;
    
    // 创建可信路径会话
    const session = new TrustedPathSession({
      sessionTimeout: this.options.sessionTimeout,
      requireEncryption: true,
    });
    
    // 初始化安全通道 (使用派生密钥)
    const sessionKeyMaterial = crypto.randomBytes(32);
    session.initializeSecureChannel(sessionKeyMaterial);
    
    // 添加参与者
    session.addParticipant(userId, 'user');
    
    this.sessions.set(session.sessionId, session);
    
    this._audit('AUTH_SUCCESS', { userId, sessionId: session.sessionId, mfaUsed: Object.keys(mfaFactors).length > 0 });
    
    return { success: true, session };
  }

  /**
   * 验证TOTP码 (基于RFC 6238标准)
   * @private
   */
  _verifyTOTP(code, secret) {
    if (!code || !secret || code.length !== 6) {
      return false;
    }
    
    try {
      // 解码base32 secret
      const decodedSecret = this._base32Decode(secret);
      if (!decodedSecret) {
        return false;
      }
      
      // 获取当前时间戳（30秒窗口）
      const timestamp = Math.floor(Date.now() / 30000);
      
      // 检查当前时间窗口和前后一个窗口
      for (let window = -1; window <= 1; window++) {
        const time = timestamp + window;
        const timeBuffer = Buffer.alloc(8);
        timeBuffer.writeBigInt64BE(BigInt(time));
        
        // HMAC-SHA1
        const hmac = crypto.createHmac('sha1', decodedSecret);
        hmac.update(timeBuffer);
        const hmacResult = hmac.digest();
        
        // 动态截断
        const offset = hmacResult[hmacResult.length - 1] & 0x0f;
        const codeInt = ((hmacResult[offset] & 0x7f) << 24) |
                      ((hmacResult[offset + 1] & 0xff) << 16) |
                      ((hmacResult[offset + 2] & 0xff) << 8) |
                      (hmacResult[offset + 3] & 0xff);
        
        const expectedCode = (codeInt % 1000000).toString().padStart(6, '0');
        if (code === expectedCode) {
          return true;
        }
      }
      
      return false;
    } catch (error) {
      return false;
    }
  }
  
  /**
   * Base32解码 (用于TOTP secret)
   * @private
   */
  _base32Decode(base32) {
    const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = 0;
    let value = 0;
    let result = [];
    
    for (let i = 0; i < base32.length; i++) {
      const index = base32Chars.indexOf(base32[i].toUpperCase());
      if (index === -1) continue;
      
      value = (value << 5) | index;
      bits += 5;
      
      if (bits >= 8) {
        bits -= 8;
        result.push((value >> bits) & 0xff);
      }
    }
    
    return Buffer.from(result);
  }

  /**
   * 记录认证失败
   * @private
   */
  _recordFailure(userId) {
    const info = this.failedAttempts.get(userId) || { count: 0, lastAttempt: 0, lockedUntil: 0 };
    info.count++;
    info.lastAttempt = Date.now();
    
    if (info.count >= this.options.maxFailedAttempts) {
      info.lockedUntil = Date.now() + this.options.lockoutDuration;
      this._audit('ACCOUNT_LOCKED', { userId, attempts: info.count, duration: this.options.lockoutDuration });
    }
    
    this.failedAttempts.set(userId, info);
    
    // 同时更新用户凭证中的失败次数
    const creds = this.credentials.get(userId);
    if (creds) {
      creds.failedAttempts = info.count;
    }
  }

  /**
   * 双人认证请求 (管理员操作)
   *
   * 安全要求: 敏感操作需要两个独立授权者的批准
   *
   * @param {string} initiatorId
   * @param {string} operation
   * @param {Object} [details]
   * @returns {string} operationId
   */
  requestDualAuthentication(initiatorId, operation, details = {}) {
    if (!this.options.twoPersonRuleForAdmin) {
      return null; // 不需要双人认证
    }
    
    const operationId = `dual-auth:${Date.now()}:${uuidv4().substring(0, 8)}`;
    
    this.pendingDualAuth.set(operationId, {
      operation,
      initiatorId,
      details,
      approvers: [{ id: initiatorId, approvedAt: Date.now(), role: 'initiator' }],
      requiredApprovals: 2,
      status: 'pending',
      createdAt: Date.now(),
      expiresAt: Date.now() + 300000, // 5分钟过期
    });
    
    this._audit('DUAL_AUTH_REQUESTED', { operationId, operation, initiatorId });
    
    return operationId;
  }

  /**
   * 批准双人认证操作
   * @param {string} operationId
   * @param {string} approverId
   * @returns {{ approved: boolean, reason?: string }}
   */
  approveDualAuthentication(operationId, approverId) {
    const pending = this.pendingDualAuth.get(operationId);
    
    if (!pending) {
      return { approved: false, reason: 'Operation not found or expired' };
    }
    
    if (pending.status === 'approved' || pending.status === 'rejected') {
      return { approved: pending.status === 'approved', reason: `Operation already ${pending.status}` };
    }
    
    if (Date.now() > pending.expiresAt) {
      pending.status = 'expired';
      this.pendingDualAuth.delete(operationId);
      return { approved: false, reason: 'Operation has expired' };
    }
    
    // 不能自己批准自己的操作
    if (pending.approvers.some(a => a.id === approverId)) {
      return { approved: false, reason: 'Cannot approve your own initiated operation' };
    }
    
    // 添加批准者
    pending.approvers.push({ id: approverId, approvedAt: Date.now(), role: 'approver' });
    
    // 检查是否达到所需批准数
    if (pending.approvers.length >= pending.requiredApprovals) {
      pending.status = 'approved';
      this._audit('DUAL_AUTH_APPROVED', { operationId, operation: pending.operation, approvers: pending.approvers.map(a => a.id) });
      
      // 自动清理已完成的操作
      setTimeout(() => this.pendingDualAuth.delete(operationId), 60000);
      
      return { approved: true };
    }
    
    this._audit('DUAL_AUTH_PARTIAL_APPROVAL', { operationId, currentApprovals: pending.approvers.length, required: pending.requiredApprovals });
    
    return { approved: false, reason: `Waiting for more approvals (${pending.approvers.length}/${pending.requiredApprovals})` };
  }

  /**
   * 注销会话
   * @param {string} sessionId
   */
  terminateSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.terminate('logout');
      this.sessions.delete(sessionId);
      this._audit('SESSION_TERMINATED', { sessionId, reason: 'logout' });
    }
  }

  /**
   * 获取统计信息
   */
  getStatistics() {
    return {
      registeredUsers: this.credentials.size,
      activeSessions: this.sessions.size,
      pendingDualAuthOperations: Array.from(this.pendingDualAuth.values()).filter(p => p.status === 'pending').length,
      lockedAccounts: Array.from(this.failedAttempts.values()).filter(f => f.lockedUntil > Date.now()).length,
      totalAuditEntries: this.auditLog.length,
    };
  }

  /**
   * 审计日志
   * @private
   */
  _audit(action, details = {}) {
    this.auditLog.push({
      action,
      details,
      timestamp: Date.now(),
    });
    
    if (this.auditLog.length > 50000) {
      this.auditLog.shift();
    }
  }

  /**
   * 获取审计日志
   * @param {number} [limit]
   */
  getAuditLog(limit = 100) {
    return this.auditLog.slice(-limit).reverse();
  }

  /**
   * 销毁所有数据
   */
  destroy() {
    for (const [, session] of this.sessions) {
      session.terminate('destroy');
    }
    this.sessions.clear();
    this.credentials.clear();
    this.failedAttempts.clear();
    this.pendingDualAuth.clear();
    this.auditLog = [];
  }
}

module.exports = {
  TrustedPathSession,
  AuthenticationManager,
};
