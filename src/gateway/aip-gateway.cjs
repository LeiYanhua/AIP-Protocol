'use strict';

const EventEmitter = require('eventemitter3');
const { v4: uuidv4 } = require('uuid');
const { AIPMessage, AIPError } = require('../protocol/aip-message.cjs');
const IntentType = require('../protocol/aip-intent-types.cjs');
const AIPErrorCode = require('./aip-error-codes.cjs');
const AIPVersionManager = require('../protocol/aip-version.cjs');

let _fetch = null;
try {
  _fetch = require('node-fetch');
} catch (e) {
  _fetch = null;
}

/**
 * AIPGateway - AIP 协议网关（核心组件）
 *
 * 职责:
 * 1. 消息路由 (哪个Agent应该接收这条消息?)
 * 2. 格式转换 (从源格式转到目标格式)
 * 3. 能力协商 (双方支持哪些共同特性?)
 * 4. 可靠性保证 (重试、超时、确认)
 * 5. 安全 (认证、授权、审计)
 *
 * @module AIPGateway
 * @version 1.0.0
 */

class AIPGateway extends EventEmitter {
  constructor(options = {}) {
    super();
    this.options = {
      enableValidation: options.enableValidation !== false,
      enableMetrics: options.enableMetrics !== false,
      enableTracing: options.enableTracing || false,
      defaultMessageTTL: options.defaultMessageTTL || 3600000,
      maxMessageSize: options.maxMessageSize || 10 * 1024 * 1024,
      retryPolicy: {
        maxRetries: options.maxRetries || 3,
        backoffBase: options.backoffBase || 1000,
        maxBackoff: options.maxBackoff || 30000,
        ...options.retryPolicy,
      },
      ...options,
    };

    this.adapters = new Map();
    this.registry = new AgentRegistry();
    this.router = new AIPRouter(this.registry);
    this.validator = new AIPValidator();
    this.metrics = new GatewayMetrics(this.options.enableMetrics);
    this.versionManager = new AIPVersionManager();
    this._pendingResponses = new Map();
    this._destroyed = false;

    if (this.options.securityManager) {
      this.security = this.options.securityManager;
    }
  }

  // ========== 适配器管理 ==========

  /**
   * 注册框架适配器
   *
   * @param {Object} adapter - 实现了 IAIPAdapter 接口的适配器实例
   * @returns {AIPGateway} this (支持链式调用)
   */
  registerAdapter(adapter) {
    if (!adapter || typeof adapter !== 'object') {
      throw new AIPError(
        AIPErrorCode.FEATURE_NOT_IMPLEMENTED,
        'Adapter must be a non-null object',
        { operation: 'registerAdapter' }
      );
    }

    if (typeof adapter.toAIP !== 'function' || typeof adapter.fromAIP !== 'function') {
      throw new AIPError(
        AIPErrorCode.FEATURE_NOT_IMPLEMENTED,
        'Adapter must implement toAIP() and fromAIP() methods',
        { operation: 'registerAdapter' }
      );
    }

    let info;
    try {
      info = typeof adapter.getInfo === 'function' ? adapter.getInfo() : {
        frameworkName: 'unknown',
        adapterVersion: '0.0.0',
      };
    } catch (error) {
      console.warn('[AIPGateway] Adapter getInfo() failed, using defaults:', error.message);
      info = { frameworkName: 'unknown', adapterVersion: '0.0.0' };
    }

    if (!info || typeof info.frameworkName !== 'string' || !info.frameworkName.trim()) {
      throw new AIPError(
        AIPErrorCode.INVALID_MESSAGE_FORMAT,
        'Adapter getInfo() must return an object with a valid frameworkName string',
        { operation: 'registerAdapter', returnedInfo: typeof info }
      );
    }

    const frameworkKey = info.frameworkName.toLowerCase().trim();
    
    if (this.adapters.has(frameworkKey)) {
      console.warn(`[AIPGateway] Overwriting existing adapter for framework: ${frameworkKey}`);
    }

    this.adapters.set(frameworkKey, adapter);

    this.emit('adapter:registered', { info });
    console.log(`[AIPGateway] ✓ Adapter registered: ${info.frameworkName} v${info.adapterVersion}`);

    return this;
  }

  /**
   * 获取指定框架的适配器
   *
   * @param {string} frameworkName - 框架名称
   * @returns {Object|null}
   */
  getAdapter(frameworkName) {
    return this.adapters.get(frameworkName?.toLowerCase()) || null;
  }

  // ========== 消息发送 ==========

  /**
   * 发送消息 (核心方法)
   *
   * @param {Object|string} message - 可以是AIP消息或框架原生消息
   * @param {Object} options - 发送选项
   * @returns {Promise<Object>} 响应消息
   */
  async send(message, options = {}) {
    if (this._destroyed) {
      throw new AIPError(AIPErrorCode.NO_ROUTE_AVAILABLE, 'Gateway has been destroyed', { operation: 'send' });
    }

    const startTime = Date.now();
    const safeOptions = options && typeof options === 'object' ? options : {};

    try {
      const sendContext = {
        attemptNumber: safeOptions._retryCount || 0,
        startTime,
      };

      this.metrics.increment('messagesAttempted');

      const aipMessage = await this._normalizeMessage(message, options);
      this._validateOrThrow(aipMessage);

      const route = await this.router.route(aipMessage);
      if (!route.destination) {
        throw new AIPError(AIPErrorCode.NO_ROUTE_AVAILABLE, 'No route found for message', {
          messageId: aipMessage.header.messageId,
        });
      }

      const negotiation = await this._negotiateCapabilities(
        aipMessage.header.from.framework,
        route.destinationFramework
      );

      const targetAdapter = this.getAdapter(route.destinationFramework);
      if (!targetAdapter) {
        throw new AIPError(
          AIPErrorCode.ADAPTER_NOT_FOUND,
          `No adapter for framework: ${route.destinationFramework}`,
          { operation: 'send' }
        );
      }

      const nativeMessage = await targetAdapter.fromAIP(aipMessage, {
        ...options,
        negotiation,
      });

      const deliveryResult = await this._deliver(route.destination, nativeMessage, options);

      this.metrics.recordSend({
        fromFramework: aipMessage.header.from.framework,
        toFramework: route.destinationFramework,
        intent: aipMessage.payload.intent?.type,
        duration: Date.now() - startTime,
        success: true,
      });

      if (options.expectReply !== false) {
        const response = await this._waitForResponse(
          aipMessage.header.messageId,
          options.timeout || 30000
        );

        if (options.responseFormat === 'aip' || !options.sourceFramework) {
          return response;
        } else {
          const sourceAdapter = this.getAdapter(options.sourceFramework);
          return sourceAdapter ? await sourceAdapter.toAIP(response) : response;
        }
      }

      return { success: true, messageId: aipMessage.header.messageId };

    } catch (error) {
      this.metrics.recordSend({
        duration: Date.now() - startTime,
        success: false,
        error: error.code || error.message,
      });

      if (this._shouldRetry(error, options)) {
        return this._retrySend(message, { ...options, _retryCount: (options._retryCount || 0) + 1 }, error);
      }

      throw error;
    }
  }

  /**
   * 广播消息 (一对多)
   *
   * @param {Object} message - 消息
   * @param {Object} recipientFilter - 接收者过滤条件
   * @param {Object} [options] - 选项
   * @returns {Promise<Object>} 广播结果
   */
  async broadcast(message, recipientFilter, options = {}) {
    const recipients = this.registry.query(recipientFilter);

    const results = await Promise.allSettled(
      recipients.map(recipient =>
        this.send(message, {
          ...options,
          to: { agentId: recipient.id, framework: recipient.framework },
          expectReply: true,
        })
      )
    );

    return {
      total: recipients.length,
      successful: results.filter(r => r.status === 'fulfilled').length,
      failed: results.filter(r => r.status === 'rejected').length,
      results: results.map((r, i) => ({
        recipient: recipients[i].id,
        status: r.status,
        value: r.status === 'fulfilled' ? r.value : r.reason,
      })),
    };
  }

  // ========== Agent注册与发现 ==========

  /**
   * 注册Agent
   *
   * @param {Object} agentConfig - Agent配置
   * @returns {Object} 注册后的Agent信息
   */
  async registerAgent(agentConfig) {
    const agent = {
      id: agentConfig.id,
      name: agentConfig.name,
      framework: agentConfig.framework,
      capabilities: [],
      endpoint: agentConfig.endpoint,
      orgId: agentConfig.orgId,
      status: 'online',
      registeredAt: Date.now(),
      lastHeartbeat: Date.now(),
      metadata: agentConfig.metadata || {},
    };

    const adapter = this.getAdapter(agentConfig.framework);
    if (adapter && agentConfig.nativeCapabilities && adapter.mapCapabilities) {
      agent.capabilities = adapter.mapCapabilities(agentConfig.nativeCapabilities);
    }

    this.registry.register(agent);
    this.emit('agent:registered', agent);

    return agent;
  }

  /**
   * 发现可用的Agent
   *
   * @param {Object} [query] - 查询条件
   * @returns {Array<Object>}
   */
  async discover(query = {}) {
    return this.registry.query(query);
  }

  // ========== 私有方法 ==========

  async _normalizeMessage(message, options) {
    if (message.header && message.payload && message.header?.protocolVersion) {
      return message;
    }

    const sourceAdapter = this.getAdapter(options.sourceFramework);
    if (!sourceAdapter) {
      throw new AIPError(AIPErrorCode.ADAPTER_NOT_FOUND, `Unknown source framework: ${options.sourceFramework}`, {
        operation: '_normalizeMessage',
      });
    }

    return sourceAdapter.toAIP(message, options);
  }

  _validateOrThrow(aipMessage) {
    if (this.options.enableValidation) {
      const validation = AIPMessage.validate(aipMessage);
      if (!validation.valid) {
        throw new AIPError(AIPErrorCode.INVALID_MESSAGE_FORMAT, 'Validation failed', {
          errors: validation.errors,
        });
      }
    }

    const messageSize = this._estimateMessageSize(aipMessage);
    if (messageSize > this.options.maxMessageSize) {
      throw new AIPError(AIPErrorCode.MESSAGE_TOO_LARGE, `Message exceeds maximum size (${messageSize} > ${this.options.maxMessageSize} bytes)`);
    }
  }

  _estimateMessageSize(message) {
    try {
      return Buffer.byteLength(JSON.stringify(message), 'utf8');
    } catch (error) {
      return 0;
    }
  }

  async _negotiateCapabilities(sourceFramework, targetFramework) {
    const sourceAdapter = this.getAdapter(sourceFramework);
    const targetAdapter = this.getAdapter(targetFramework);

    return {
      commonFeatures: this._findCommonFeatures(sourceAdapter, targetAdapter),
      sourceLimitations: sourceAdapter?.getInfo?.()?.limitations || [],
      targetLimitations: targetAdapter?.getInfo?.()?.limitations || [],
      recommendedFormat: 'aip',
    };
  }

  _findCommonFeatures(adapterA, adapterB) {
    if (!adapterA || !adapterB) return [];

    const featuresA = new Set(adapterA.getInfo?.()?.supportedFeatures || []);
    const featuresB = new Set(adapterB.getInfo?.()?.supportedFeatures || []);

    return [...featuresA].filter(f => featuresB.has(f));
  }

  async _deliver(destination, nativeMessage, options) {
    const agent = this.registry.get(destination.agentId);

    if (!agent) {
      throw new AIPError(AIPErrorCode.DESTINATION_NOT_FOUND, `Agent not found: ${destination.agentId}`);
    }

    if (typeof agent.handleMessage === 'function') {
      return await agent.handleMessage(nativeMessage);
    } else if (agent.endpoint?.url) {
      if (!_fetch) {
        throw new AIPError(AIPErrorCode.FEATURE_NOT_IMPLEMENTED, 
          'HTTP delivery requires node-fetch package. Install it with: npm install node-fetch',
          { operation: '_deliver' });
      }
      return await _fetch(agent.endpoint.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nativeMessage),
      }).then(r => r.json());
    } else {
      throw new AIPError(AIPErrorCode.NO_ROUTE_AVAILABLE, 'Agent has no reachable endpoint');
    }
  }

  async _waitForResponse(messageId, timeout) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pendingResponses.delete(messageId);
        reject(new AIPError(AIPErrorCode.REQUEST_TIMEOUT, `Response timeout for message: ${messageId}`));
      }, timeout);

      const cleanup = () => {
        clearTimeout(timer);
        this.removeListener(`response:${messageId}`, onResponse);
      };

      const onResponse = (response) => {
        cleanup();
        this._pendingResponses.delete(messageId);
        resolve(response);
      };

      this._pendingResponses.set(messageId, { timer, cleanup });
      this.once(`response:${messageId}`, onResponse);
    });
  }

  _shouldRetry(error, options) {
    const retryableCategories = ['TIMEOUT_ERROR', 'RATE_LIMIT_ERROR'];
    const retryableCodes = [AIPErrorCode.REQUEST_TIMEOUT.code, AIPErrorCode.STREAM_TIMEOUT.code, 
                           AIPErrorCode.IDLE_TIMEOUT.code, AIPErrorCode.RATE_LIMIT_EXCEEDED.code,
                           AIPErrorCode.ROUTING_TIMEOUT.code];
    const currentRetry = options._retryCount || 0;

    const errorCategory = error.category || '';
    const errorCode = typeof error.code === 'number' ? error.code : parseInt(error.code) || 0;

    return (retryableCategories.includes(errorCategory) || retryableCodes.includes(errorCode)) &&
           currentRetry < this.options.retryPolicy.maxRetries;
  }

  async _retrySend(message, options, lastError) {
    const retryCount = options._retryCount || 0;
    const delay = Math.min(
      this.options.retryPolicy.backoffBase * Math.pow(2, retryCount - 1),
      this.options.retryPolicy.maxBackoff
    );

    console.log(`[AIPGateway] Retrying (${retryCount}/${this.options.retryPolicy.maxRetries}) after ${delay}ms...`);

    await new Promise(resolve => setTimeout(resolve, delay));
    return this.send(message, options);
  }

  /**
   * 获取统计信息
   *
   * @returns {Object}
   */
  getStats() {
    return {
      ...this.metrics.getStats(),
      registeredAdapters: this.adapters.size,
      registeredAgents: this.registry.count(),
      activeRoutes: this.router.routeCount,
      pendingResponses: this._pendingResponses.size,
    };
  }

  destroy() {
    if (this._destroyed) return;

    this._destroyed = true;

    let pendingCount = 0;
    for (const [messageId, { timer, cleanup }] of this._pendingResponses) {
      try {
        if (timer) clearTimeout(timer);
        if (cleanup) cleanup();
        pendingCount++;
      } catch (error) {
        console.error(`[AIPGateway] Error cleaning up pending response ${messageId}:`, error.message);
      }
    }
    this._pendingResponses.clear();

    this.adapters.clear();
    
    if (this.registry && typeof this.registry.clear === 'function') {
      this.registry.clear();
    }

    this.removeAllListeners();

    console.log(`[AIPGateway] Gateway destroyed. Cleaned up ${pendingCount} pending responses`);
  }

  get isDestroyed() {
    return this._destroyed;
  }
}

/**
 * AIPRouter - 消息路由器
 */
class AIPRouter {
  constructor(registry) {
    this.routes = [];
    this.defaultRoute = null;
    this.registry = registry;
  }

  addRoute(rule) {
    this.routes.push({
      priority: rule.priority || 0,
      match: rule.match,
      destination: rule.destination,
      transform: rule.transform || null,
    });

    this.routes.sort((a, b) => b.priority - a.priority);
    return this;
  }

  setDefault(destination) {
    this.defaultRoute = destination;
    return this;
  }

  async route(aipMessage) {
    for (const route of this.routes) {
      if (await route.match(aipMessage)) {
        let destination = route.destination;
        if (route.transform) {
          destination = await route.transform(aipMessage, destination);
        }
        return {
          matched: true,
          rule: route,
          destination,
          destinationFramework: this._detectFramework(destination),
        };
      }
    }

    if (aipMessage.header.to?.agentId && aipMessage.header.to.agentId !== '*') {
      return {
        matched: true,
        rule: { name: 'explicit' },
        destination: aipMessage.header.to,
        destinationFramework: aipMessage.header.to.framework,
      };
    }

    if (this.defaultRoute) {
      return {
        matched: true,
        rule: { name: 'default' },
        destination: this.defaultRoute,
        destinationFramework: typeof this.defaultRoute === 'string'
          ? this.defaultRoute
          : this.defaultRoute.framework,
      };
    }

    throw new AIPError(AIPErrorCode.NO_ROUTE_AVAILABLE, 'No matching route found and no default route configured');
  }

  get routeCount() {
    return this.routes.length;
  }

  _detectFramework(destination) {
    if (typeof destination === 'string') {
      const agent = this.registry?.get(destination);
      return agent?.framework || 'unknown';
    }
    return destination.framework || 'unknown';
  }
}

/**
 * AIPValidator - 消息验证器
 */
class AIPValidator {
  validate(message) {
    return AIPMessage.validate(message);
  }
}

/**
 * AgentRegistry - Agent注册中心
 */
class AgentRegistry {
  constructor() {
    this.agents = new Map();
  }

  register(agent) {
    this.agents.set(agent.id, agent);
    return agent;
  }

  get(id) {
    return this.agents.get(id) || null;
  }

  query(filter = {}) {
    let agents = Array.from(this.agents.values());

    if (filter.framework) {
      agents = agents.filter(a => a.framework === filter.framework);
    }
    if (filter.status) {
      agents = agents.filter(a => a.status === filter.status);
    }
    if (filter.capability) {
      agents = agents.filter(a =>
        a.capabilities.some(c =>
          typeof filter.capability === 'string'
            ? c.id === filter.capability || c.name === filter.capability
            : c.id === filter.capability.id
        )
      );
    }

    return agents;
  }

  count() {
    return this.agents.size;
  }

  clear() {
    this.agents.clear();
  }
}

/**
 * GatewayMetrics - 网关指标收集
 */
class GatewayMetrics {
  constructor(enabled) {
    this.enabled = enabled;
    this._metrics = {
      messagesAttempted: 0,
      messagesSucceeded: 0,
      messagesFailed: 0,
      totalDuration: 0,
      errors: {},
      byIntent: {},
      byFramework: {},
    };
  }

  increment(metric) {
    if (!this.enabled) return;
    this._metrics[metric] = (this._metrics[metric] || 0) + 1;
  }

  recordSend(data) {
    if (!this.enabled) return;

    if (data.success) {
      this._metrics.messagesSucceeded++;
    } else {
      this._metrics.messagesFailed++;
      this._metrics.errors[data.error] = (this._metrics.errors[data.error] || 0) + 1;
    }

    this._metrics.totalDuration += data.duration || 0;

    if (data.intent) {
      this._metrics.byIntent[data.intent] = (this._metrics.byIntent[data.intent] || 0) + 1;
    }
    if (data.fromFramework) {
      const key = `${data.fromFramework}→${data.toFramework}`;
      this._metrics.byFramework[key] = (this._metrics.byFramework[key] || 0) + 1;
    }
  }

  getStats() {
    return {
      ...this._metrics,
      successRate: this._metrics.messagesAttempted > 0
        ? (this._metrics.messagesSucceeded / this._metrics.messagesAttempted * 100).toFixed(2) + '%'
        : 'N/A',
      averageDuration: this._metrics.messagesSucceeded > 0
        ? Math.round(this._metrics.totalDuration / this._metrics.messagesSucceeded)
        : 0,
    };
  }
}

module.exports = {
  AIPGateway,
  AIPRouter,
  AIPValidator,
  AgentRegistry,
  GatewayMetrics,
};
