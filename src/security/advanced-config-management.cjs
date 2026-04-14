'use strict';

/**
 * Advanced Configuration Management & Audit Trail
 *
 * 配置管理 (Configuration Management):
 * - 对所有修改进行控制和追踪
 * - 版本控制
 * - 变更审批流程
 * - 完整性验证
 *
 * 审计追踪 (Audit Trail):
 * - 不可篡改的审计日志
 * - 链式哈希保证完整性
 * - 安全事件记录
 *
 * @module AdvancedConfigManagement
 * @version 1.0.0
 */

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

/**
 * SecureAuditLog - 安全审计日志
 *
 * 特性:
 * - 链式哈希 (Hash Chain) 保证日志完整性
 * - 不可篡改 (Tamper-Evident)
 * - 结构化事件记录
 * - 高效查询接口
 */
class SecureAuditLog {
  constructor(options = {}) {
    this.options = {
      maxEntries: options.maxEntries || 100000,
      enableHashChain: options.enableHashChain !== false,
      enableSigning: options.enableSigning || false,
      signingKey: options.signingKey || null,
      ...options,
    };
    
    this.entries = [];
    this.previousHash = crypto.createHash('sha256').update('aip-audit-log:genesis').digest('hex');
    this.entryCount = 0;
    
    // 索引加速查询
    this.indexes = {
      byCategory: new Map(),
      byAction: new Map(),
      bySubject: new Map(),
      byTimeRange: [], // 按时间排序，用于范围查询
    };
  }

  /**
   * 记录审计事件
   * @param {string} category - 事件类别
   * @param {string} action - 操作类型
   * @param {Object} details - 详细信息
   * @returns {Object} 创建的审计条目
   */
  log(category, action, details = {}) {
    const entryId = `audit:${this.entryCount++}:${Date.now()}:${uuidv4().substring(0, 8)}`;
    const timestamp = Date.now();
    
    const entry = {
      id: entryId,
      timestamp,
      category,
      action,
      details: this._sanitizeDetails(details),
      
      // 元数据
      sequenceNumber: this.entryCount - 1,
    };
    
    // 计算链式哈希 (保证不可篡改)
    if (this.options.enableHashChain) {
      const entryData = JSON.stringify({
        id: entry.id,
        timestamp: entry.timestamp,
        category: entry.category,
        action: entry.action,
        details: entry.details,
        previousHash: this.previousHash,
      });
      
      entry.hash = crypto.createHash('sha256').update(entryData).digest('hex');
      entry.previousHash = this.previousHash;
      this.previousHash = entry.hash;
    }
    
    // 可选: 数字签名
    if (this.options.enableSigning && this.options.signingKey) {
      try {
        const sign = crypto.createSign('RSA-SHA256');
        sign.update(JSON.stringify(entry));
        entry.signature = sign.sign(this.options.signingKey, 'hex');
      } catch (e) {
        console.error('[SecureAuditLog] Signing failed:', e.message);
      }
    }
    
    // 存储条目
    this.entries.push(entry);
    
    // 更新索引
    this._updateIndexes(entry);
    
    // 强制执行大小限制
    if (this.entries.length > this.options.maxEntries) {
      const removed = this.entries.shift();
      if (removed) {
        this._removeFromIndexes(removed);
      }
    }
    
    return entry;
  }

  /**
   * 清理敏感信息
   * @private
   */
  _sanitizeDetails(details) {
    const sensitiveKeys = ['password', 'secret', 'token', 'key', 'credential'];
    const sanitized = {};
    
    for (const [key, value] of Object.entries(details)) {
      if (sensitiveKeys.some(s => key.toLowerCase().includes(s))) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        sanitized[key] = this._sanitizeDetails(value);
      } else if (Array.isArray(value)) {
        sanitized[key] = value.map(v => 
          typeof v === 'object' && v !== null ? this._sanitizeDetails(v) : v
        );
      } else {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  }

  /**
   * 更新索引
   * @private
   */
  _updateIndexes(entry) {
    // 按类别索引
    if (!this.indexes.byCategory.has(entry.category)) {
      this.indexes.byCategory.set(entry.category, []);
    }
    this.indexes.byCategory.get(entry.category).push(entry.id);
    
    // 按操作索引
    if (!this.indexes.byAction.has(entry.action)) {
      this.indexes.byAction.set(entry.action, []);
    }
    this.indexes.byAction.get(entry.action).push(entry.id);
    
    // 按主体索引
    const subjectId = entry.details.subjectId || entry.details.userId || entry.details.agentId;
    if (subjectId) {
      if (!this.indexes.bySubject.has(subjectId)) {
        this.indexes.bySubject.set(subjectId, []);
      }
      this.indexes.bySubject.get(subjectId).push(entry.id);
    }
    
    // 时间范围索引 (保持有序)
    this.indexes.byTimeRange.push({ timestamp: entry.timestamp, id: entry.id });
  }

  /**
   * 从索引中移除
   * @private
   */
  _removeFromIndexes(entry) {
    // 从类别索引移除
    const catList = this.indexes.byCategory.get(entry.category);
    if (catList) {
      const idx = catList.indexOf(entry.id);
      if (idx !== -1) catList.splice(idx, 1);
    }
    
    // 从操作索引移除
    const actList = this.indexes.byAction.get(entry.action);
    if (actList) {
      const idx = actList.indexOf(entry.id);
      if (idx !== -1) actList.splice(idx, 1);
    }
    
    // 从时间范围移除
    const timeIdx = this.indexes.byTimeRange.findIndex(t => t.id === entry.id);
    if (timeIdx !== -1) this.indexes.byTimeRange.splice(timeIdx, 1);
  }

  /**
   * 查询审计日志
   * @param {Object} filter
   * @returns {Array}
   */
  query(filter = {}) {
    let results = [...this.entries];
    
    // 按类别过滤
    if (filter.category) {
      const categories = Array.isArray(filter.category) ? filter.category : [filter.category];
      results = results.filter(e => categories.includes(e.category));
    }
    
    // 按操作过滤
    if (filter.action) {
      const actions = Array.isArray(filter.action) ? filter.action : [filter.action];
      results = results.filter(e => actions.includes(e.action));
    }
    
    // 按主体过滤
    if (filter.subjectId) {
      results = results.filter(e => 
        e.details.subjectId === filter.subjectId ||
        e.details.userId === filter.subjectId ||
        e.details.agentId === filter.subjectId
      );
    }
    
    // 按时间范围过滤
    if (filter.since) {
      results = results.filter(e => e.timestamp >= filter.since);
    }
    if (filter.until) {
      results = results.filter(e => e.timestamp <= filter.until);
    }
    
    // 排序
    if (filter.orderBy === 'timestamp') {
      results.sort((a, b) => filter.order === 'desc' ? b.timestamp - a.timestamp : a.timestamp - b.timestamp);
    }
    
    // 分页
    if (filter.limit) {
      const offset = filter.offset || 0;
      results = results.slice(offset, offset + filter.limit);
    }
    
    return results;
  }

  /**
   * 验证日志完整性 (链式哈希检查)
   * @returns {{ valid: boolean, issues: Array }}
   */
  verifyIntegrity() {
    let currentHash = crypto.createHash('sha256').update('aip-audit-log:genesis').digest('hex');
    const issues = [];
    
    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      
      if (!entry.hash || !entry.previousHash) {
        issues.push({ index: i, issue: 'Missing hash chain data' });
        continue;
      }
      
      // 验证前一个哈希链接
      if (entry.previousHash !== currentHash) {
        issues.push({
          index: i,
          issue: 'Hash chain broken',
          expected: currentHash,
          actual: entry.previousHash,
          entryId: entry.id,
        });
      }
      
      // 验证当前条目的哈希
      const entryData = JSON.stringify({
        id: entry.id,
        timestamp: entry.timestamp,
        category: entry.category,
        action: entry.action,
        details: entry.details,
        previousHash: entry.previousHash,
      });
      
      const computedHash = crypto.createHash('sha256').update(entryData).digest('hex');
      if (computedHash !== entry.hash) {
        issues.push({
          index: i,
          issue: 'Entry hash mismatch',
          expected: computedHash,
          actual: entry.hash,
          entryId: entry.id,
        });
      }
      
      currentHash = entry.hash;
    }
    
    return {
      valid: issues.length === 0,
      totalEntries: this.entries.length,
      verifiedEntries: this.entries.length - issues.filter(i => i.issue.includes('hash')).length,
      issues,
    };
  }

  /**
   * 导出审计日志 (用于归档或分析)
   * @param {Object} [options]
   * @returns {{ entries: Array, metadata: Object }}
   */
  export(options = {}) {
    const entriesToExport = this.query(options);
    
    return {
      version: '1.0-A1',
      exportedAt: Date.now(),
      totalEntries: this.entries.length,
      exportedEntries: entriesToExport.length,
      integrityHash: this.previousHash,
      entries: entriesToExport.map(e => ({
        ...e,
        // 可选: 移除内部字段
      })),
    };
  }

  /**
   * 获取统计信息
   */
  getStatistics() {
    return {
      totalEntries: this.entries.length,
      categories: this.indexes.byCategory.size,
      actions: this.indexes.byAction.size,
      subjects: this.indexes.bySubject.size,
      lastEntryTimestamp: this.entries.length > 0 ? this.entries[this.entries.length - 1].timestamp : null,
      firstEntryTimestamp: this.entries.length > 0 ? this.entries[0].timestamp : null,
      integrityVerified: this.options.enableHashChain,
    };
  }

  /**
   * 清除所有数据
   */
  destroy() {
    this.entries = [];
    this.previousHash = crypto.createHash('sha256').update('aip-audit-log:genesis').digest('hex');
    this.entryCount = 0;
    this.indexes = {
      byCategory: new Map(),
      byAction: new Map(),
      bySubject: new Map(),
      byTimeRange: [],
    };
  }
}

/**
 * ConfigurationManager - 配置管理器
 * 
 * 实现A1级要求的配置管理:
 * - 所有变更必须经过审批
 * - 版本控制和回滚能力
 * - 变更影响分析
 * - 完整性校验
 */
class ConfigurationManager {
  constructor(options = {}) {
    this.options = {
      requireApproval: options.requireApproval !== false,
      approvalRequiredFor: options.approvalRequiredFor || ['security', 'network', 'authentication'],
      maxVersions: options.maxVersions || 50,
      autoBackup: options.autoBackup !== false,
      ...options,
    };
    
    // 当前配置
    this.currentConfig = new Map();
    
    // 版本历史
    this.versionHistory = [];
    this.currentVersion = 0;
    
    // 待审批变更
    this.pendingChanges = new Map(); // changeId -> change request
    
    // 审计日志
    this.auditLog = new SecureAuditLog({ maxEntries: 50000 });
    
    // 初始化默认配置
    this._initializeDefaults();
  }

  /**
   * 初始化默认配置
   * @private
   */
  _initializeDefaults() {
    const defaults = {
      // 安全配置
      security: {
        encryptionAlgorithm: 'AES-256-GCM',
        keyExchangeAlgorithm: 'X25519',
        signatureAlgorithm: 'EdDSA',
        hashAlgorithm: 'SHA-256',
        sessionTimeout: 3600000,
        maxFailedAttempts: 5,
        lockoutDuration: 1800000,
        mfaRequired: true,
        twoPersonRuleEnabled: true,
      },
      
      // 网络配置
      network: {
        maxConnections: 1000,
        timeout: 30000,
        keepAliveInterval: 15000,
        maxMessageSize: 10485760, // 10MB
        rateLimitWindow: 60000,
        rateLimitMaxRequests: 1000,
      },
      
      // 认证配置
      authentication: {
        passwordMinLength: 16,
        passwordHistorySize: 12,
        sessionTimeout: 3600000,
        tokenExpiry: 900000,
        refreshTokenExpiry: 604800000, // 7天
      },
      
      // 审计配置
      audit: {
        enabled: true,
        logLevel: 'INFO',
        retentionDays: 90,
        alertThresholds: {
          failedAuthentications: 5,
          policyViolations: 3,
          suspiciousActivities: 2,
        },
      },
      
      // 协议配置
      protocol: {
        version: '1.0.0',
        compatibilityMode: true,
        compressionEnabled: true,
        streamingEnabled: true,
        backpressureEnabled: true,
      },
    };
    
    for (const [key, value] of Object.entries(defaults)) {
      this.currentConfig.set(key, value);
    }
    
    this._saveVersion('initial', 'system');
  }

  /**
   * 获取配置项
   * @param {string} key - 配置键 (支持点分隔路径如 'security.encryptionAlgorithm')
   * @returns {*}
   */
  get(key) {
    if (!key) return this._deepCopyMap(this.currentConfig);
    
    const parts = key.split('.');
    let current = this.currentConfig.get(parts[0]);
    
    for (let i = 1; i < parts.length; i++) {
      if (!current || typeof current !== 'object') return undefined;
      current = current[parts[i]];
    }
    
    return typeof current === 'object' ? JSON.parse(JSON.stringify(current)) : current;
  }

  /**
   * 提交配置变更请求
   * @param {string} key
   * @param {*} newValue
   * @param {Object} [metadata]
   * @returns {Object} 变更请求
   */
  requestChange(key, newValue, metadata = {}) {
    const currentValue = this.get(key);
    
    // 检查是否需要审批
    const topLevelKey = key.split('.')[0];
    const requiresApproval = this.options.requireApproval &&
                             this.options.approvalRequiredFor.includes(topLevelKey);
    
    const changeId = `change:${Date.now()}:${uuidv4().substring(0, 8)}`;
    
    const changeRequest = {
      changeId,
      key,
      currentValue: JSON.parse(JSON.stringify(currentValue)),
      requestedValue: JSON.parse(JSON.stringify(newValue)),
      metadata: {
        requestedBy: metadata.requestedBy || 'unknown',
        reason: metadata.reason || '',
        impactAnalysis: metadata.impactAnalysis || '',
        priority: metadata.priority || 'normal',
        createdAt: Date.now(),
      },
      status: requiresApproval ? 'pending_approval' : 'approved',
      approvedBy: requiresApproval ? null : 'auto-approved',
      approvedAt: requiresApproval ? null : Date.now(),
    };
    
    if (requiresApproval) {
      this.pendingChanges.set(changeId, changeRequest);
      this.auditLog.log('CONFIG_CHANGE_REQUESTED', { changeId, key, requestedBy: metadata.requestedBy });
    } else {
      // 自动批准，直接应用变更
      this._applyChange(changeRequest);
    }
    
    return changeRequest;
  }

  /**
   * 批准配置变更
   * @param {string} changeId
   * @param {string} approverId
   * @returns {{ success: boolean, reason?: string }}
   */
  approveChange(changeId, approverId) {
    const change = this.pendingChanges.get(changeId);
    
    if (!change) {
      return { success: false, reason: 'Change request not found or already processed' };
    }
    
    if (change.status !== 'pending_approval') {
      return { success: false, reason: `Change is ${change.status}` };
    }
    
    change.status = 'approved';
    change.approvedBy = approverId;
    change.approvedAt = Date.now();
    
    this.pendingChanges.delete(changeId);
    
    this._applyChange(change);
    
    this.auditLog.log('CONFIG_CHANGE_APPROVED', { changeId, key: change.key, approverId });
    
    return { success: true };
  }

  /**
   * 拒绝配置变更
   * @param {string} changeId
   * @param {string} rejectorId
   * @param {string} reason
   */
  rejectChange(changeId, rejectorId, reason = '') {
    const change = this.pendingChanges.get(changeId);
    
    if (!change) return false;
    
    change.status = 'rejected';
    change.rejectedBy = rejectorId;
    change.rejectedAt = Date.now();
    change.rejectionReason = reason;
    
    this.pendingChanges.delete(changeId);
    
    this.auditLog.log('CONFIG_CHANGE_REJECTED', { changeId, key: change.key, rejectorId, reason });
    
    return true;
  }

  /**
   * 应用已批准的变更
   * @private
   */
  _applyChange(change) {
    const parts = change.key.split('.');
    const topLevelKey = parts[0];
    
    let target = this.currentConfig.get(topLevelKey);
    
    if (parts.length === 1) {
      this.currentConfig.set(topLevelKey, change.requestedValue);
    } else if (target && typeof target === 'object') {
      // 嵌套属性更新
      let current = target;
      for (let i = 1; i < parts.length - 1; i++) {
        if (!current[parts[i]]) current[parts[i]] = {};
        current = current[parts[i]];
      }
      current[parts[parts.length - 1]] = change.requestedValue;
    }
    
    this._saveVersion(change.changeId, change.metadata.requestedBy);
    
    this.auditLog.log('CONFIG_CHANGED', {
      changeId: change.changeId,
      key: change.key,
      oldValue: change.currentValue,
      newValue: change.requestedValue,
      changedBy: change.approvedBy || change.metadata.requestedBy,
    });
  }

  /**
   * 保存版本快照
   * @private
   */
  _saveVersion(changeId, changedBy) {
    this.currentVersion++;
    
    const snapshot = {
      version: this.currentVersion,
      timestamp: Date.now(),
      changeId,
      changedBy,
      config: this._deepCopyMap(this.currentConfig),
      checksum: null,
    };
    
    // 计算配置校验和
    const configStr = JSON.stringify(snapshot.config);
    snapshot.checksum = crypto.createHash('sha256').update(configStr).digest('hex');
    
    this.versionHistory.push(snapshot);
    
    // 保持版本历史大小限制
    if (this.versionHistory.length > this.options.maxVersions) {
      this.versionHistory.shift();
    }
  }

  /**
   * 回滚到指定版本
   * @param {number} targetVersion
   * @param {string} rolledBackBy
   * @returns {{ success: boolean, reason?: string }}
   */
  rollback(targetVersion, rolledBackBy) {
    const targetSnapshot = this.versionHistory.find(v => v.version === targetVersion);
    
    if (!targetSnapshot) {
      return { success: false, reason: `Version ${targetVersion} not found` };
    }
    
    if (targetVersion >= this.currentVersion) {
      return { success: false, reason: 'Cannot rollback to current or future version' };
    }
    
    // 恢复配置
    this.currentConfig.clear();
    for (const [key, value] of Object.entries(targetSnapshot.config)) {
      this.currentConfig.set(key, JSON.parse(JSON.stringify(value)));
    }
    
    this._saveVersion(`rollback-to-v${targetVersion}`, rolledBackBy);
    
    this.auditLog.log('CONFIG_ROLLBACK', {
      fromVersion: this.currentVersion - 1,
      toVersion: targetVersion,
      rolledBackBy,
    });
    
    return { success: true };
  }

  /**
   * 获取版本历史
   * @param {number} [limit]
   */
  getVersionHistory(limit = 20) {
    return this.versionHistory.slice(-limit).reverse().map(v => ({
      version: v.version,
      timestamp: v.timestamp,
      changeId: v.changeId,
      changedBy: v.changedBy,
      checksum: v.checksum,
    }));
  }

  /**
   * 验证当前配置完整性
   * @returns {{ valid: boolean, issues: Array }}
   */
  validateIntegrity() {
    const latestSnapshot = this.versionHistory[this.versionHistory.length - 1];
    
    if (!latestSnapshot) {
      return { valid: true, issues: [] };
    }
    
    const currentConfigStr = JSON.stringify(Object.fromEntries(this.currentConfig));
    const computedChecksum = crypto.createHash('sha256').update(currentConfigStr).digest('hex');
    
    const issues = [];
    if (computedChecksum !== latestSnapshot.checksum) {
      issues.push({
        type: 'CHECKSUM_MISMATCH',
        expected: latestSnapshot.checksum,
        actual: computedChecksum,
        message: 'Current configuration has been modified outside of configuration management',
      });
    }
    
    return {
      valid: issues.length === 0,
      issues,
    };
  }

  /**
   * 深拷贝Map
   * @private
   */
  _deepCopyMap(map) {
    const copy = new Map();
    for (const [key, value] of map.entries()) {
      copy.set(key, JSON.parse(JSON.stringify(value)));
    }
    return copy;
  }

  /**
   * 获取待审批变更列表
   */
  getPendingChanges() {
    return Array.from(this.pendingChanges.values());
  }

  /**
   * 获取统计信息
   */
  getStatistics() {
    return {
      currentVersion: this.currentVersion,
      totalVersions: this.versionHistory.length,
      pendingChanges: this.pendingChanges.size,
      configKeys: this.currentConfig.size,
      auditStats: this.auditLog.getStatistics(),
    };
  }

  /**
   * 导出完整配置 (用于备份)
   */
  exportFullBackup() {
    return {
      version: '1.0-A1',
      exportedAt: Date.now(),
      configurationVersion: this.currentVersion,
      config: Object.fromEntries(this.currentConfig),
      versionHistory: this.getVersionHistory(Infinity),
      auditLogExport: this.auditLog.export(),
      integrityChecksum: this.validateIntegrity().valid ? 'VALID' : 'INVALID',
    };
  }

  /**
   * 销毁所有数据
   */
  destroy() {
    this.currentConfig.clear();
    this.versionHistory = [];
    this.pendingChanges.clear();
    this.auditLog.destroy();
  }
}

module.exports = {
  SecureAuditLog,
  ConfigurationManager,
};
