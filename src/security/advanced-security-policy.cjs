'use strict';

/**
 * Advanced Security Policy Model
 *
 * Enterprise-grade security policy implementation:
 *
 * 安全策略模型定义:
 * 1. 访问控制矩阵 (Access Control Matrix)
 * 2. 信息流控制 (Information Flow Control)
 * 3. 可信主体认证 (Trusted Subject Authentication)
 * 4. 审计机制 (Audit Mechanism)
 * 5. 隐蔽信道防护 (Covert Channel Protection)
 *
 * @module AdvancedSecurityPolicy
 * @version 1.0.0
 */

const crypto = require('crypto');
const AIPErrorCode = require('../gateway/aip-error-codes.cjs');

/**
 * SecurityLabel - 安全标签（BLP模型）
 *
 * 实现Bell-LaPadula模型的访问控制标签:
 * - Classification Level (密级)
 * - Categories (类别/ compartments)
 */
class SecurityLabel {
  /**
   * 密级等级 (Classification Levels)
   * 等级: UNCLASSIFIED < CONFIDENTIAL < SECRET < TOP_SECRET
   */
  static LEVELS = {
    UNCLASSIFIED: 0,
    CONFIDENTIAL: 1,
    SECRET: 2,
    TOP_SECRET: 3,
  };

  /**
   * 创建安全标签
   * @param {number} level - 密级等级 (0-3)
   * @param {Set<string>} categories - 类别集合
   */
  constructor(level = SecurityLabel.LEVELS.UNCLASSIFIED, categories = new Set()) {
    if (!Number.isInteger(level) || level < 0 || level > 3) {
      throw new Error(`Invalid security level: ${level}. Must be 0-3`);
    }
    
    this.level = level;
    this.categories = categories instanceof Set ? categories : new Set(categories);
    this.created = Date.now();
    this.id = crypto.randomBytes(8).toString('hex');
  }

  /**
   * 支配关系 (Dominates): l1 >= l2
   * Bell-LaPadula: label1 dominates label2 if level1 >= level2 AND categories1 supersetOf categories2
   * 
   * @param {SecurityLabel} other - 另一个安全标签
   * @returns {boolean} 是否支配
   */
  dominates(other) {
    if (!(other instanceof SecurityLabel)) return false;
    
    // 密级必须 >=
    if (this.level < other.level) return false;
    
    // 类别必须是超集
    for (const cat of other.categories) {
      if (!this.categories.has(cat)) return false;
    }
    
    return true;
  }

  /**
   * 相等关系
   * @param {SecurityLabel} other
   * @returns {boolean}
   */
  equals(other) {
    return other instanceof SecurityLabel &&
           this.level === other.level &&
           this.categories.size === other.categories.size &&
           [...this.categories].every(c => other.categories.has(c));
  }

  /**
   * 不相交关系 (用于多级安全)
   * @param {SecurityLabel} other
   * @returns {boolean}
   */
  isDisjoint(other) {
    if (!(other instanceof SecurityLabel)) return true;
    
    // 如果有任何共同类别，则不相交
    for (const cat of this.categories) {
      if (other.categories.has(cat)) return false;
    }
    
    return true;
  }

  /**
   * 序列化为可传输格式
   */
  toJSON() {
    return {
      id: this.id,
      level: this.level,
      levelName: Object.entries(SecurityLabel.LEVELS).find(([, v]) => v === this.level)?.[0] || 'UNKNOWN',
      categories: [...this.categories],
      created: this.created,
    };
  }

  /**
   * 从JSON重建
   * @param {Object} json
   * @returns {SecurityLabel}
   */
  static fromJSON(json) {
    const label = new SecurityLabel(json.level, new Set(json.categories));
    label.id = json.id;
    label.created = json.created;
    return label;
  }

  /**
   * 创建系统最高级别标签
   * @returns {SecurityLabel}
   */
  static systemHigh() {
    return new SecurityLabel(SecurityLabel.LEVELS.TOP_SECRET, new Set(['SYSTEM']));
  }

  /**
   * 创建系统最低级别标签
   * @returns {SecurityLabel}
   */
  static systemLow() {
    return new SecurityLabel(SecurityLabel.LEVELS.UNCLASSIFIED, new Set());
  }
}

/**
 * AccessControlMatrix - 访问控制矩阵 (Discretionary Access Control)
 *
 * 实现DAC (Discretionary Access Control):
 * - 主体-客体权限映射
 * - 能力表 (Capability List)
 * - ACL (Access Control List)
 */
class AccessControlMatrix {
  constructor() {
    // 主体 -> { 客体 -> 权限集合 }
    this.matrix = new Map();
    
    // 权限类型 (标准权限)
    this.PERMISSIONS = {
      READ: 'read',
      WRITE: 'write',
      EXECUTE: 'execute',
      APPEND: 'append',
      OWN: 'own',        // 所有权
      CONTROL: 'control', // 控制权(授予/撤销权限)
    };
  }

  /**
   * 授予权限
   * @param {string} subjectId - 主体ID (Agent ID)
   * @param {string} objectId - 客体ID (Resource ID)
   * @param {string[]} permissions - 权限列表
   */
  grant(subjectId, objectId, permissions = []) {
    if (!subjectId || !objectId) {
      throw new Error('subjectId and objectId are required');
    }
    
    const key = JSON.stringify([subjectId, objectId]);
    if (!this.matrix.has(key)) {
      this.matrix.set(key, new Set());
    }
    
    const perms = this.matrix.get(key);
    for (const perm of permissions) {
      if (Object.values(this.PERMISSIONS).includes(perm)) {
        perms.add(perm);
      }
    }
  }

  /**
   * 撤销权限
   * @param {string} subjectId
   * @param {string} objectId
   * @param {string[]} permissions
   */
  revoke(subjectId, objectId, permissions = []) {
    const key = JSON.stringify([subjectId, objectId]);
    const perms = this.matrix.get(key);
    
    if (!perms) return false;
    
    if (permissions.length === 0) {
      perms.clear();
    } else {
      for (const perm of permissions) {
        perms.delete(perm);
      }
    }
    
    return true;
  }

  /**
   * 检查权限 (DAC检查)
   * @param {string} subjectId
   * @param {string} objectId
   * @param {string} permission
   * @returns {boolean}
   */
  check(subjectId, objectId, permission) {
    const key = JSON.stringify([subjectId, objectId]);
    const perms = this.matrix.get(key);
    
    if (!perms) return false;
    
    // owner拥有所有权限
    if (perms.has(this.PERMISSIONS.OWN)) return true;
    
    // controller可以管理权限
    if (perms.has(this.PERMISSIONS.CONTROL) && 
        [this.PERMISSIONS.READ, this.PERMISSIONS.WRITE].includes(permission)) {
      return true;
    }
    
    return perms.has(permission);
  }

  /**
   * 获取主体的所有权限 (能力表)
   * @param {string} subjectId
   * @returns {Map<string, Set>}
   */
  getCapabilities(subjectId) {
    const capabilities = new Map();
    
    for (const [key, perms] of this.matrix.entries()) {
      const [sid, oid] = JSON.parse(key);
      if (sid === subjectId && perms.size > 0) {
        capabilities.set(oid, new Set(perms));
      }
    }
    
    return capabilities;
  }

  /**
   * 获取客体的ACL
   * @param {string} objectId
   * @returns {Map<string, Set>}
   */
  getACL(objectId) {
    const acl = new Map();
    
    for (const [key, perms] of this.matrix.entries()) {
      const [sid, oid] = JSON.parse(key);
      if (oid === objectId && perms.size > 0) {
        acl.set(sid, new Set(perms));
      }
    }
    
    return acl;
  }

  /**
   * 清除所有权限
   */
  clear() {
    this.matrix.clear();
  }

  /**
   * 导出完整矩阵 (审计用)
   * @returns {Array<Object>}
   */
  exportAudit() {
    const entries = [];
    
    for (const [key, perms] of this.matrix.entries()) {
      const [subjectId, objectId] = JSON.parse(key);
      entries.push({
        subjectId,
        objectId,
        permissions: [...perms],
        timestamp: Date.now(),
      });
    }
    
    return entries;
  }
}

/**
 * InformationFlowMonitor - 信息流监控器 (MAC)
 *
 * 实现MAC (Mandatory Access Control) + 信息流控制:
 * - Bell-LaPadula模型强制执行
 *   * no-read-up (不能向上读)
 *   * no-write-down (不能向下写)
 * - 信息流追踪
 * - 违规检测与告警
 */
class InformationFlowMonitor {
  constructor(options = {}) {
    this.options = {
      enforceBLP: options.enforceBLP !== false,  // 强制Bell-LaPadula
      enforceBiba: options.enforceBiba || false, // Biba完整性(可选)
      logAllFlows: options.logAllFlows || true,
      maxFlowHistory: options.maxFlowHistory || 10000,
      ...options,
    };
    
    this.flowLog = [];
    this.violations = [];
    this._activeSubjects = new Map(); // subjectId -> SecurityLabel
    this._activeObjects = new Map();  // objectId -> SecurityLabel
  }

  /**
   * 注册主体及其安全标签
   * @param {string} subjectId
   * @param {SecurityLabel} label
   */
  registerSubject(subjectId, label) {
    if (!(label instanceof SecurityLabel)) {
      throw new Error('label must be a SecurityLabel instance');
    }
    this._activeSubjects.set(subjectId, label);
  }

  /**
   * 注册客体及其安全标签
   * @param {string} objectId
   * @param {SecurityLabel} label
   */
  registerObject(objectId, label) {
    if (!(label instanceof SecurityLabel)) {
      throw new Error('label must be a SecurityLabel instance');
    }
    this._activeObjects.set(objectId, label);
  }

  /**
   * 检查读操作 (no-read-up规则)
   * 
   * Bell-LaPadula简单安全性属性:
   * 主体s读取客体o仅当: label(s) >= label(o)
   * 
   * @param {string} subjectId
   * @param {string} objectId
   * @returns {{allowed: boolean, reason?: string}}
   */
  checkRead(subjectId, objectId) {
    const subjectLabel = this._activeSubjects.get(subjectId);
    const objectLabel = this._activeObjects.get(objectId);
    
    // 未注册的实体使用默认标签
    const sLabel = subjectLabel || SecurityLabel.systemLow();
    const oLabel = objectLabel || SecurityLabel.systemLow();
    
    // BLP: no-read-up (主体密级 >= 客体密级)
    if (this.options.enforceBLP && !sLabel.dominates(oLabel)) {
      const violation = {
        type: 'READ_VIOLATION',
        rule: 'no-read-up',
        subjectId,
        subjectLevel: sLabel.level,
        objectId,
        objectLevel: oLabel.level,
        timestamp: Date.now(),
      };
      
      this.violations.push(violation);
      this._logFlow(violation);
      
      return { allowed: false, reason: `BLP no-read-up violation: subject(${sLabel.level}) < object(${oLabel.level})` };
    }
    
    // Biba完整性: no-read-down (可选)
    if (this.options.enforceBiba && oLabel.dominates(sLabel)) {
      const violation = {
        type: 'INTEGRITY_VIOLATION',
        rule: 'Biba no-read-down',
        subjectId,
        subjectLevel: sLabel.level,
        objectId,
        objectLevel: oLabel.level,
        timestamp: Date.now(),
      };
      
      this.violations.push(violation);
      
      return { allowed: false, reason: `Biba no-read-down violation: subject(${sLabel.level}) < object(${oLabel.level})` };
    }
    
    this._logFlow({
      type: 'READ',
      subjectId,
      objectId,
      subjectLevel: sLabel.level,
      objectLevel: oLabel.level,
      allowed: true,
      timestamp: Date.now(),
    });
    
    return { allowed: true };
  }

  /**
   * 检查写操作 (no-write-down规则)
   * 
   * Bell-LaPadula *-属性:
   * 主体s写入客体o仅当: label(s) <= label(o)
   * 
   * @param {string} subjectId
   * @param {string} objectId
   * @returns {{allowed: boolean, reason?: string}}
   */
  checkWrite(subjectId, objectId) {
    const subjectLabel = this._activeSubjects.get(subjectId);
    const objectLabel = this._activeObjects.get(objectId);
    
    const sLabel = subjectLabel || SecurityLabel.systemLow();
    const oLabel = objectLabel || SecurityLabel.systemLow();
    
    // BLP: no-write-down (主体密级 <= 客体密级)
    if (this.options.enforceBLP && !oLabel.dominates(sLabel)) {
      const violation = {
        type: 'WRITE_VIOLATION',
        rule: 'no-write-down',
        subjectId,
        subjectLevel: sLabel.level,
        objectId,
        objectLevel: oLabel.level,
        timestamp: Date.now(),
      };
      
      this.violations.push(violation);
      this._logFlow(violation);
      
      return { allowed: false, reason: `BLP no-write-down violation: subject(${sLabel.level}) > object(${oLabel.level})` };
    }
    
    // Biba完整性: no-write-up (可选)
    if (this.options.enforceBiba && sLabel.dominates(oLabel)) {
      const violation = {
        type: 'INTEGRITY_VIOLATION',
        rule: 'Biba no-write-up',
        subjectId,
        subjectLevel: sLabel.level,
        objectId,
        objectLevel: oLabel.level,
        timestamp: Date.now(),
      };
      
      this.violations.push(violation);
      
      return { allowed: false, reason: `Biba no-write-up violation: subject(${sLabel.level}) > object(${oLabel.level})` };
    }
    
    this._logFlow({
      type: 'WRITE',
      subjectId,
      objectId,
      subjectLevel: sLabel.level,
      objectLevel: oLabel.level,
      allowed: true,
      timestamp: Date.now(),
    });
    
    return { allowed: true };
  }

  /**
   * 记录信息流 (审计追踪)
   * @private
   */
  _logFlow(flowEvent) {
    if (!this.options.logAllFlows && flowEvent.allowed) return;
    
    flowEvent.id = crypto.randomBytes(8).toString('hex');
    this.flowLog.push(flowEvent);
    
    // 保持日志大小限制
    if (this.flowLog.length > this.options.maxFlowHistory) {
      this.flowLog.shift();
    }
  }

  /**
   * 获取违规记录
   * @param {Object} [filter]
   * @returns {Array}
   */
  getViolations(filter = {}) {
    let violations = [...this.violations];
    
    if (filter.type) {
      violations = violations.filter(v => v.type === filter.type);
    }
    if (filter.subjectId) {
      violations = violations.filter(v => v.subjectId === filter.subjectId);
    }
    if (filter.since) {
      violations = violations.filter(v => v.timestamp >= filter.since);
    }
    
    return violations.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * 获取信息流历史
   * @param {number} [limit]
   * @returns {Array}
   */
  getFlowHistory(limit = 100) {
    return this.flowLog.slice(-limit).reverse();
  }

  /**
   * 清除所有状态
   */
  destroy() {
    this.flowLog = [];
    this.violations = [];
    this._activeSubjects.clear();
    this._activeObjects.clear();
  }

  /**
   * 统计摘要
   */
  getStatistics() {
    return {
      totalFlows: this.flowLog.length,
      totalViolations: this.violations.length,
      readViolations: this.violations.filter(v => v.type === 'READ_VIOLATION').length,
      writeViolations: this.violations.filter(v => v.type === 'WRITE_VIOLATION').length,
      activeSubjects: this._activeSubjects.size,
      activeObjects: this._activeObjects.size,
      blpEnforced: this.options.enforceBLP,
      bibaEnforced: this.options.enforceBiba,
    };
  }
}

/**
 * CovertChannelDetector - 隐蔽信道检测器
 *
 * 隐蔽信道分类:
 * - Storage Channel (存储信道): 通过共享资源传递信息
 * - Timing Channel (时间信道): 通过操作时间差异传递信息
 * 
 * A1级要求:
 * - 识别所有隐蔽信道
 * - 带宽估算
 * - 消除或缓解措施
 */
class CovertChannelDetector {
  constructor(options = {}) {
    this.options = {
      timingThreshold: options.timingThreshold || 10,     // ms, 时间差异阈值
      storageThreshold: options.storageThreshold || 100,  // bytes, 存储变化阈值
      enableDetection: options.enableDetection !== false,
      ...options,
    };
    
    this.detectedChannels = [];
    this.operationTimings = new Map();
    this.storageSnapshots = new Map();
  }

  /**
   * 记录操作时间 (用于时间信道检测)
   * @param {string} operationId
   * @param {number} startTime
   */
  recordTiming(operationId, startTime) {
    if (!this.options.enableDetection) return;
    
    const duration = Date.now() - startTime;
    
    if (!this.operationTimings.has(operationId)) {
      this.operationTimings.set(operationId, []);
    }
    
    const timings = this.operationTimings.get(operationId);
    timings.push({ duration, timestamp: Date.now() });
    
    // 只保留最近N次
    if (timings.length > 100) {
      timings.shift();
    }
    
    // 分析时间模式
    this._analyzeTimingPattern(operationId, timings);
  }

  /**
   * 分析时间模式 (隐蔽时间信道检测)
   * @private
   */
  _analyzeTimingPattern(operationId, timings) {
    if (timings.length < 5) return; // 需要足够样本
    
    const recent = timings.slice(-20);
    const avgDuration = recent.reduce((sum, t) => sum + t.duration, 0) / recent.length;
    const variance = recent.reduce((sum, t) => sum + Math.pow(t.duration - avgDuration, 2), 0) / recent.length;
    const stdDev = Math.sqrt(variance);
    
    // 如果标准差超过阈值，可能存在时间信道
    if (stdDev > this.options.timingThreshold) {
      const channel = {
        type: 'TIMING_CHANNEL',
        operationId,
        detectedAt: Date.now(),
        severity: stdDev > this.options.timingThreshold * 3 ? 'HIGH' : 'MEDIUM',
        bandwidthEstimate: this._estimateBandwidth(stdDev),
        details: {
          averageDuration: avgDuration.toFixed(2),
          standardDeviation: stdDev.toFixed(2),
          sampleSize: recent.length,
          threshold: this.options.timingThreshold,
        },
      };
      
      this.detectedChannels.push(channel);
    }
  }

  /**
   * 记录存储快照 (用于存储信道检测)
   * @param {string} resourceId
   * @param {*} state
   */
  recordStorageState(resourceId, state) {
    if (!this.options.enableDetection) return;
    
    const serialized = JSON.stringify(state);
    const size = Buffer.byteLength(serialized);
    
    if (!this.storageSnapshots.has(resourceId)) {
      this.storageSnapshots.set(resourceId, []);
    }
    
    const snapshots = this.storageSnapshots.get(resourceId);
    snapshots.push({ size, hash: crypto.createHash('sha256').update(serialized).digest('hex'), timestamp: Date.now() });
    
    if (snapshots.length > 50) {
      snapshots.shift();
    }
    
    // 分析存储模式
    this._analyzeStoragePattern(resourceId, snapshots);
  }

  /**
   * 分析存储模式 (隐蔽存储信道检测)
   * @private
   */
  _analyzeStoragePattern(resourceId, snapshots) {
    if (snapshots.length < 3) return;
    
    const recent = snapshots.slice(-10);
    const sizes = recent.map(s => s.size);
    const avgSize = sizes.reduce((sum, s) => sum + s, 0) / sizes.length;
    const variance = sizes.reduce((sum, s) => sum + Math.pow(s - avgSize, 2), 0) / sizes.length;
    const stdDev = Math.sqrt(variance);
    
    // 检测异常大小变化
    if (stdDev > this.options.storageThreshold) {
      // 检查是否有规律性模式（可能是编码信息）
      const patternScore = this._detectPattern(sizes);
      
      if (patternScore > 0.7) {
        const channel = {
          type: 'STORAGE_CHANNEL',
          resourceId,
          detectedAt: Date.now(),
          severity: 'HIGH',
          bandwidthEstimate: this._estimateBandwidth(stdDev),
          details: {
            averageSize: avgSize.toFixed(2),
            standardDeviation: stdDev.toFixed(2),
            patternScore: patternScore.toFixed(3),
            sampleSize: recent.length,
            threshold: this.options.storageThreshold,
          },
        };
        
        this.detectedChannels.push(channel);
      }
    }
  }

  /**
   * 检测数据中的模式 (0/1编码等)
   * @private
   */
  _detectPattern(values) {
    // 简单的周期性检测
    if (values.length < 4) return 0;
    
    let patterns = 0;
    let total = 0;
    
    for (let i = 2; i < values.length; i++) {
      // 检测交替模式 (0, 1, 0, 1...)
      if ((values[i] > values[i-1]) !== (values[i-1] > values[i-2])) {
        patterns++;
      }
      total++;
    }
    
    return total > 0 ? patterns / total : 0;
  }

  /**
   * 估算隐蔽信道带宽
   * @private
   */
  _estimateBandwidth(stdDev) {
    // 简化的带宽估算 (bits/second)
    // 基于标准差和采样率
    const bitsPerSample = Math.log2(stdDev + 1);
    const samplesPerSecond = 1000 / 100; // 假设每100ms一次采样
    return `${(bitsPerSample * samplesPerSecond).toFixed(2)} bps`;
  }

  /**
   * 获取检测到的隐蔽信道
   * @returns {Array}
   */
  getDetectedChannels() {
    return this.detectedChannels.sort((a, b) => b.detectedAt - a.detectedAt);
  }

  /**
   * 获取统计信息
   */
  getStatistics() {
    return {
      timingOperationsAnalyzed: this.operationTimings.size,
      storageResourcesMonitored: this.storageSnapshots.size,
      channelsDetected: this.detectedChannels.length,
      timingChannels: this.detectedChannels.filter(c => c.type === 'TIMING_CHANNEL').length,
      storageChannels: this.detectedChannels.filter(c => c.type === 'STORAGE_CHANNEL').length,
      highSeverityChannels: this.detectedChannels.filter(c => c.severity === 'HIGH').length,
    };
  }

  /**
   * 清除所有数据
   */
  destroy() {
    this.detectedChannels = [];
    this.operationTimings.clear();
    this.storageSnapshots.clear();
  }
}

module.exports = {
  SecurityLabel,
  AccessControlMatrix,
  InformationFlowMonitor,
  CovertChannelDetector,
};
