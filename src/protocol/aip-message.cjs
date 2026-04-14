'use strict';

const { v4: uuidv4 } = require('uuid');
const IntentType = require('./aip-intent-types.cjs');
const RoleType = require('./aip-role-types.cjs');
const AIPErrorCode = require('../gateway/aip-error-codes.cjs');

/**
 * AIPMessage - AIP 通用消息格式 (Universal Message Format)
 *
 * 这是所有Agent框架之间的"通用语言"
 * 无论你用什么框架, 最终都要转换成这个格式来通信
 *
 * @module AIPProtocol
 * @version 1.0.0
 * @license Dual License: MIT (individuals) / Commercial (organizations)
 */

const AIPMessage = {
  /**
   * 协议版本
   */
  VERSION: '1.0.0',

  /**
   * 消息类型枚举
   */
  MessageType: {
    REQUEST: 'request',
    RESPONSE: 'response',
    EVENT: 'event',
    ERROR: 'error',
    STREAM_CHUNK: 'stream_chunk',
    STREAM_START: 'stream_start',
    STREAM_END: 'stream_end',
  },

  /**
   * 内容类型枚举
   */
  ContentType: {
    TEXT: 'text',
    IMAGE: 'image',
    AUDIO: 'audio',
    VIDEO: 'video',
    FILE: 'file',
    STRUCTURED_DATA: 'structured_data',
  },

  /**
   * 创建标准的AIP消息
   *
   * @param {Object} options - 消息选项
   * @param {string} options.intentType - 意图类型 (见 IntentType)
   * @param {string} [options.fromAgentId] - 发送方Agent ID
   * @param {string} [options.fromFramework] - 发送方框架
   * @param {string} [options.toAgentId] - 接收方Agent ID (*表示广播)
   * @param {string} [options.toFramework] - 接收方框架
   * @param {string|Object} options.content - 消息内容
   * @param {Object} [options.context] - 上下文信息
   * @param {Array} [options.capabilities] - 能力声明
   * @param {Object} [options.security] - 安全配置
   * @returns {Object} 标准化的AIP消息
   */
  create(options) {
    const {
      intentType,
      fromAgentId = `agent:${uuidv4().substring(0, 8)}`,
      fromFramework = 'unknown',
      toAgentId = '*',
      toFramework = '*',
      content,
      context = {},
      capabilities = {},
      security = {},
      conversationId,
      parentId = null,
      metadata = {},
    } = options;

    if (!intentType || !IntentType.isValid(intentType)) {
      const validTypes = IntentType.getAll();
      throw new AIPError(
        AIPErrorCode.INVALID_INTENT_TYPE,
        `Invalid intent type: ${intentType}. Valid types: ${validTypes.join(', ')}`,
        { providedValue: intentType }
      );
    }

    const messageId = uuidv4();
    const timestamp = Date.now();

    return {
      header: {
        messageId,
        conversationId: conversationId || uuidv4(),
        parentId,
        timestamp,
        expiresAt: null,

        from: {
          agentId: fromAgentId,
          framework: fromFramework,
          orgId: metadata.orgId || '',
          instanceId: metadata.instanceId || `${fromAgentId}-${timestamp}`,
        },

        to: {
          agentId: toAgentId,
          framework: toFramework,
        },

        protocolVersion: this.VERSION,
        messageType: this.MessageType.REQUEST,

        security: {
          signed: security.signed !== undefined ? security.signed : false,
          encrypted: security.encrypted !== undefined ? security.encrypted : false,
          signature: security.signature || null,
          integrity: security.integrity || null,
          authentication: security.authentication || null,
        },

        metadata: {
          priority: metadata.priority || 'normal',
          requiresAck: metadata.requiresAck !== undefined ? metadata.requiresAck : true,
          correlationId: metadata.correlationId || uuidv4(),
          traceId: metadata.traceId || uuidv4(),
          ...metadata,
        },
      },

      payload: {
        intent: {
          type: intentType,
          confidence: options.confidence || 1.0,
          naturalLanguage: options.naturalLanguage || '',
          structured: options.structured || {},
        },

        content: this._normalizeContent(content),

        context: {
          summary: context.summary || '',
          sharedState: context.sharedState || {},
          references: context.references || [],
          ...context,
        },

        capabilities: {
          offered: capabilities.offered || [],
          requested: capabilities.requested || [],
          ...capabilities,
        },
      },

      control: {
        status: 'sent',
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
    };
  },

  /**
   * 创建响应消息
   *
   * @param {Object} requestMessage - 原始请求消息
   * @param {Object} result - 响应结果
   * @param {string} [result.content] - 响应内容
   * @param {Object} [result.context] - 响应上下文
   * @param {number} [result.confidence] - 置信度
   * @returns {Object} AIP响应消息
   */
  createResponse(requestMessage, result = {}) {
    return {
      header: {
        messageId: uuidv4(),
        conversationId: requestMessage.header.conversationId,
        parentId: requestMessage.header.messageId,
        timestamp: Date.now(),

        from: {
          agentId: requestMessage.header.to.agentId,
          framework: requestMessage.header.to.framework,
        },

        to: {
          agentId: requestMessage.header.from.agentId,
          framework: requestMessage.header.from.framework,
        },

        protocolVersion: this.VERSION,
        messageType: this.MessageType.RESPONSE,

        security: requestMessage.header.security,

        metadata: {
          ...requestMessage.header.metadata,
          correlationId: requestMessage.header.metadata.correlationId,
        },
      },

      payload: {
        intent: {
          type: IntentType.INFORM,
          confidence: result.confidence || 1.0,
          naturalLanguage: typeof result.content === 'string' ? result.content : '',
          structured: {},
        },

        content: this._normalizeContent(result.content || ''),

        context: {
          ...requestMessage.payload.context,
          ...(result.context || {}),
        },

        capabilities: {
          offered: [],
          requested: [],
        },
      },

      control: {
        status: 'processed',
        error: null,
        streaming: { enabled: false },
        ack: { required: false },
      },
    };
  },

  /**
   * 创建错误响应
   *
   * @param {Object} requestMessage - 原始请求
   * @param {Object} errorCode - 错误码对象 (来自 AIPErrorCode)
   * @param {string} message - 错误消息
   * @param {Object} [details] - 详细信息
   * @returns {Object} AIP错误消息
   */
  createErrorResponse(requestMessage, errorCode, message, details = {}) {
    return {
      header: {
        messageId: uuidv4(),
        conversationId: requestMessage?.header?.conversationId || uuidv4(),
        parentId: requestMessage?.header?.messageId || null,
        timestamp: Date.now(),

        from: requestMessage?.header?.to || { agentId: 'system', framework: 'aip-core' },
        to: requestMessage?.header?.from || { agentId: '*', framework: '*' },

        protocolVersion: this.VERSION,
        messageType: this.MessageType.ERROR,

        metadata: {
          ...requestMessage?.header?.metadata,
        },
      },

      payload: {
        intent: { type: IntentType.ERROR },
        content: [{ type: this.ContentType.TEXT, body: message }],
        context: {},
        capabilities: {},
      },

      control: {
        status: 'failed',
        error: {
          code: errorCode.code,
          category: errorCode.category,
          message,
          details: {
            location: {
              component: details.component || 'unknown',
              operation: details.operation || 'unknown',
            },
            retry: {
              retryable: errorCode.retryable,
              retryAfter: details.retryAfter || null,
              retryStrategy: this._suggestRetryStrategy(errorCode),
              maxRetries: details.maxRetries || 3,
            },
            userMessage: {
              en: message,
              zh: message,
            },
            causeChain: details.causeChain || [],
            ...details,
          },
        },
        streaming: { enabled: false },
        ack: { required: false },
      },
    };
  },

  /**
   * 验证消息格式是否符合AIP规范
   *
   * @param {Object} message - 待验证的消息
   * @returns {{ valid: boolean, errors: Array<string> }} 验证结果
   */
  validate(message) {
    const errors = [];

    if (!message || typeof message !== 'object') {
      return { valid: false, errors: ['Message must be an object'] };
    }

    const { header, payload, control } = message;

    if (!header) errors.push('Missing required field: header');
    else {
      if (!header.messageId) errors.push('Missing required field: header.messageId');
      if (!header.conversationId) errors.push('Missing required field: header.conversationId');
      if (!header.timestamp) errors.push('Missing required field: header.timestamp');
      if (!header.from) errors.push('Missing required field: header.from');
      else {
        if (!header.from.agentId) errors.push('Missing required field: header.from.agentId');
        if (!header.from.framework) errors.push('Missing required field: header.from.framework');
      }
      if (!header.to) errors.push('Missing required field: header.to');
      if (!header.protocolVersion) errors.push('Missing required field: header.protocolVersion');
      if (!header.messageType) errors.push('Missing required field: header.messageType');

      if (header.messageType && !Object.values(this.MessageType).includes(header.messageType)) {
        errors.push(`Invalid messageType: ${header.messageType}`);
      }

      if (header.expiresAt && header.expiresAt < Date.now()) {
        errors.push(`Message has expired (expiresAt: ${new Date(header.expiresAt).toISOString()})`);
      }
    }

    if (!payload) errors.push('Missing required field: payload');
    else {
      if (!payload.intent) errors.push('Missing required field: payload.intent');
      else if (!payload.intent.type || !IntentType.isValid(payload.intent.type)) {
        errors.push(`Invalid or missing intent.type: ${payload.intent?.type}`);
      }
      if (!Array.isArray(payload.content)) errors.push('payload.content must be an array');

      if (payload.intent.confidence !== undefined && 
          (typeof payload.intent.confidence !== 'number' || 
           payload.intent.confidence < 0 || 
           payload.intent.confidence > 1)) {
        errors.push('intent.confidence must be a number between 0 and 1');
      }
    }

    if (!control) errors.push('Missing required field: control');
    else {
      const validStatuses = ['sent', 'delivered', 'processed', 'failed', 'streaming'];
      if (control.status && !validStatuses.includes(control.status)) {
        errors.push(`Invalid control.status: ${control.status}. Must be one of: ${validStatuses.join(', ')}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  },

  /**
   * 检查消息是否已过期
   *
   * @param {Object} message - AIP消息
   * @returns {boolean} 是否已过期
   */
  isExpired(message) {
    if (!message?.header?.expiresAt) return false;
    return message.header.expiresAt < Date.now();
  },

  /**
   * 获取消息剩余生存时间（毫秒）
   *
   * @param {Object} message - AIP消息
   * @returns {number} 剩余时间（ms），永不过期返回 Infinity
   */
  getRemainingTTL(message) {
    if (!message?.header?.expiresAt) return Infinity;
    return Math.max(0, message.header.expiresAt - Date.now());
  },

  /**
   * 标准化内容格式
   * @private
   */
  _normalizeContent(content) {
    if (Array.isArray(content)) {
      if (content.length === 0) {
        return [{
          type: this.ContentType.TEXT,
          mimeType: 'text/plain',
          body: '',
          format: 'plain',
        }];
      }
      return content.map(item => this._normalizeContentItem(item));
    }

    if (typeof content === 'string') {
      return [{
        type: this.ContentType.TEXT,
        mimeType: 'text/plain',
        body: content,
        format: 'plain',
      }];
    }

    if (content && typeof content === 'object') {
      return [this._normalizeContentItem(content)];
    }

    // 处理 null/undefined，转换为空字符串
    if (content === null || content === undefined) {
      return [{
        type: this.ContentType.TEXT,
        mimeType: 'text/plain',
        body: '',
        format: 'plain',
      }];
    }

    return [{
      type: this.ContentType.TEXT,
      mimeType: 'text/plain',
      body: String(content),
      format: 'plain',
    }];
  },

  /**
   * 标准化单个内容项
   * @private
   */
  _normalizeContentItem(item) {
    const defaults = {
      type: this.ContentType.TEXT,
      mimeType: 'application/octet-stream',
      body: null,
      format: null,
    };

    if (typeof item === 'string') {
      return { ...defaults, type: this.ContentType.TEXT, mimeType: 'text/plain', body: item, format: 'plain' };
    }

    return { ...defaults, ...item };
  },

  /**
   * 建议重试策略
   * @private
   */
  _suggestRetryStrategy(errorCode) {
    if (!errorCode.retryable) return null;

    const strategies = {
      TIMEOUT_ERROR: 'exponential_backoff',
      RATE_LIMIT_ERROR: 'fixed_delay_with_jitter',
      ROUTING_ERROR: 'failover_to_backup',
      AGENT_OFFLINE: 'delayed_retry',
    };

    return strategies[errorCode.category] || 'immediate';
  },
};

// 从 aip-security.cjs 导入 AIPError，避免重复定义
const { AIPError } = require('../security/aip-security.cjs');

module.exports = {
  AIPMessage,
  AIPError,
};
