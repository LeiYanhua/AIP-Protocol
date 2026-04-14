'use strict';

/**
 * AIP Error Codes - AIP 标准错误码体系
 *
 * 设计原则:
 * 1. 分类清晰 - 按错误来源分类
 * 2. 可操作 - 每个错误都有明确的处理建议
 * 3. 可扩展 - 预留自定义错误空间
 *
 * 错误码格式: XXXX
 * - 1xxx: 协议层错误
 * - 2xxx: 路由层错误
 * - 3xxx: 安全层错误
 * - 4xxx: 能力层错误
 * - 5xxx: 超时错误
 * - 6xxx: 限流错误
 * - 7xxx: 适配器错误
 * - 8xxx: 流式通信错误
 * - 9xxx: 应用层/业务错误
 *
 * @module AIPErrorCode
 * @version 1.0.0
 */

const AIPErrorCode = {
  // ===== 协议层 (1xxx) =====

  /**
   * 无效的消息格式
   */
  INVALID_MESSAGE_FORMAT: {
    code: 1001,
    category: 'PROTOCOL_ERROR',
    retryable: false,
    httpStatus: 400,
    message: 'Message format does not conform to AIP specification',
  },

  /**
   * 版本不兼容
   */
  VERSION_INCOMPATIBLE: {
    code: 1002,
    category: 'PROTOCOL_ERROR',
    retryable: false,
    httpStatus: 406,
    message: 'Protocol version is not compatible between sender and receiver',
  },

  /**
   * 消息过大
   */
  MESSAGE_TOO_LARGE: {
    code: 1003,
    category: 'PROTOCOL_ERROR',
    retryable: false,
    httpStatus: 413,
    message: 'Message size exceeds maximum allowed limit',
  },

  /**
   * 消息已过期
   */
  EXPIRED_MESSAGE: {
    code: 1004,
    category: 'PROTOCOL_ERROR',
    retryable: false,
    httpStatus: 410,
    message: 'Message has exceeded its expiration time',
  },

  /**
   * 无效的意图类型
   */
  INVALID_INTENT_TYPE: {
    code: 1005,
    category: 'PROTOCOL_ERROR',
    retryable: false,
    httpStatus: 400,
    message: 'Intent type is not recognized or not allowed in current context',
  },

  /**
   * 缺少必需字段
   */
  MISSING_REQUIRED_FIELD: {
    code: 1006,
    category: 'PROTOCOL_ERROR',
    retryable: false,
    httpStatus: 400,
    message: 'One or more required fields are missing from the message',
  },

  // ===== 路由层 (2xxx) =====

  /**
   * 目标未找到
   */
  DESTINATION_NOT_FOUND: {
    code: 2001,
    category: 'ROUTING_ERROR',
    retryable: false,
    httpStatus: 404,
    message: 'Target agent or service not found',
  },

  /**
   * 无可用路由
   */
  NO_ROUTE_AVAILABLE: {
    code: 2002,
    category: 'ROUTING_ERROR',
    retryable: false,
    httpStatus: 503,
    message: 'No route available to reach the destination',
  },

  /**
   * Agent离线
   */
  AGENT_OFFLINE: {
    code: 2003,
    category: 'ROUTING_ERROR',
    retryable: true,
    httpStatus: 503,
    message: 'Target agent is currently offline or unreachable',
  },

  /**
   * 路由超时
   */
  ROUTING_TIMEOUT: {
    code: 2004,
    category: 'ROUTING_ERROR',
    retryable: true,
    httpStatus: 504,
    message: 'Routing decision took too long',
  },

  // ===== 安全层 (3xxx) =====

  /**
   * 认证失败
   */
  AUTHENTICATION_FAILED: {
    code: 3001,
    category: 'SECURITY_ERROR',
    retryable: false,
    httpStatus: 401,
    message: 'Authentication failed: invalid or missing credentials',
  },

  /**
   * 授权被拒绝
   */
  AUTHORIZATION_DENIED: {
    code: 3002,
    category: 'SECURITY_ERROR',
    retryable: false,
    httpStatus: 403,
    message: 'Authorization denied: insufficient permissions for this operation',
  },

  /**
   * Token已过期
   */
  TOKEN_EXPIRED: {
    code: 3003,
    category: 'SECURITY_ERROR',
    retryable: true,
    httpStatus: 401,
    message: 'Authentication token has expired',
  },

  /**
   * 签名无效
   */
  SIGNATURE_INVALID: {
    code: 3004,
    category: 'SECURITY_ERROR',
    retryable: false,
    httpStatus: 401,
    message: 'Message signature verification failed',
  },

  /**
   * 加密解密失败
   */
  ENCRYPTION_ERROR: {
    code: 3005,
    category: 'SECURITY_ERROR',
    retryable: false,
    httpStatus: 422,
    message: 'Failed to encrypt or decrypt message content',
  },

  /**
   * 安全策略违规
   */
  SECURITY_POLICY_VIOLATION: {
    code: 3006,
    category: 'SECURITY_ERROR',
    retryable: false,
    httpStatus: 403,
    message: 'Operation violates security policy',
  },

  // ===== 能力层 (4xxx) =====

  /**
   * 能力不支持
   */
  CAPABILITY_NOT_SUPPORTED: {
    code: 4001,
    category: 'CAPABILITY_ERROR',
    retryable: false,
    httpStatus: 400,
    message: 'Requested capability is not supported by target agent',
  },

  /**
   * 能力协商失败
   */
  CAPABILITY_NEGOTIATION_FAILED: {
    code: 4002,
    category: 'CAPABILITY_ERROR',
    retryable: false,
    httpStatus: 406,
    message: 'Failed to negotiate common capabilities between sender and receiver',
  },

  /**
   * 缺少必需能力
   */
  REQUIRED_CAPABILITY_MISSING: {
    code: 4003,
    category: 'CAPABILITY_ERROR',
    retryable: false,
    httpStatus: 400,
    message: 'Target agent lacks required capability to process request',
  },

  // ===== 超时 (5xxx) =====

  /**
   * 请求超时
   */
  REQUEST_TIMEOUT: {
    code: 5001,
    category: 'TIMEOUT_ERROR',
    retryable: true,
    httpStatus: 504,
    message: 'Request processing exceeded timeout limit',
  },

  /**
   * 流式传输超时
   */
  STREAM_TIMEOUT: {
    code: 5002,
    category: 'TIMEOUT_ERROR',
    retryable: false,
    httpStatus: 504,
    message: 'Stream operation timed out',
  },

  /**
   * 空闲超时（长时间无数据）
   */
  IDLE_TIMEOUT: {
    code: 5003,
    category: 'TIMEOUT_ERROR',
    retryable: true,
    httpStatus: 504,
    message: 'Connection idle timeout: no data received within threshold',
  },

  // ===== 限流 (6xxx) =====

  /**
   * 请求频率超限
   */
  RATE_LIMIT_EXCEEDED: {
    code: 6001,
    category: 'RATE_LIMIT_ERROR',
    retryable: true,
    httpStatus: 429,
    message: 'Too many requests: rate limit exceeded',
  },

  /**
   * 配额用尽
   */
  QUOTA_EXCEEDED: {
    code: 6002,
    category: 'RATE_LIMIT_ERROR',
    retryable: false,
    httpStatus: 429,
    message: 'Resource quota has been exhausted',
  },

  /**
   * 并发连接数超限
   */
  CONCURRENT_CONNECTIONS_EXCEEDED: {
    code: 6003,
    category: 'RATE_LIMIT_ERROR',
    retryable: true,
    httpStatus: 503,
    message: 'Maximum number of concurrent connections reached',
  },

  // ===== 适配器 (7xxx) =====

  /**
   * 适配器未找到
   */
  ADAPTER_NOT_FOUND: {
    code: 7001,
    category: 'FRAMEWORK_ADAPTER_ERROR',
    retryable: false,
    httpStatus: 500,
    message: 'No adapter found for specified framework',
  },

  /**
   * 消息转换失败
   */
  CONVERSION_FAILED: {
    code: 7002,
    category: 'FRAMEWORK_ADAPTER_ERROR',
    retryable: false,
    httpStatus: 500,
    message: 'Failed to convert message between AIP and native format',
  },

  /**
   * 功能未实现
   */
  FEATURE_NOT_IMPLEMENTED: {
    code: 7003,
    category: 'FRAMEWORK_ADAPTER_ERROR',
    retryable: false,
    httpStatus: 501,
    message: 'Requested feature is not implemented in current adapter version',
  },

  /**
   * 适配器初始化失败
   */
  ADAPTER_INIT_FAILED: {
    code: 7004,
    category: 'FRAMEWORK_ADAPTER_ERROR',
    retryable: true,
    httpStatus: 500,
    message: 'Adapter initialization failed',
  },

  // ===== 流式通信 (8xxx) =====

  /**
   * 流已关闭
   */
  STREAM_CLOSED: {
    code: 8001,
    category: 'STREAM_ERROR',
    retryable: false,
    httpStatus: 499,
    message: 'Stream was closed before completion',
  },

  /**
   * 流序列号错误
   */
  STREAM_SEQUENCE_ERROR: {
    code: 8002,
    category: 'STREAM_ERROR',
    retryable: false,
    httpStatus: 422,
    message: 'Stream chunk sequence number error: missing or out-of-order chunks',
  },

  /**
   * 流背压触发
   */
  STREAM_BACKPRESSURE: {
    code: 8003,
    category: 'STREAM_ERROR',
    retryable: true,
    httpStatus: 503,
    message: 'Stream backpressure triggered: consumer cannot keep up',
  },

  /**
   * 流取消
   */
  STREAM_CANCELLED: {
    code: 8004,
    category: 'STREAM_ERROR',
    retryable: false,
    httpStatus: 499,
    message: 'Stream was cancelled by sender or receiver',
  },

  // ===== 应用层/业务 (9xxx) =====

  /**
   * 业务逻辑错误（通用）
   */
  BUSINESS_LOGIC_ERROR: {
    code: 9001,
    category: 'BUSINESS_ERROR',
    retryable: false,
    httpStatus: 422,
    message: 'Business logic error occurred during processing',
  },

  /**
   * 数据验证失败
   */
  DATA_VALIDATION_FAILED: {
    code: 9002,
    category: 'BUSINESS_ERROR',
    retryable: false,
    httpStatus: 422,
    message: 'Data validation failed: input does not meet requirements',
  },

  /**
   * 资源不存在
   */
  RESOURCE_NOT_FOUND: {
    code: 9003,
    category: 'BUSINESS_ERROR',
    retryable: false,
    httpStatus: 404,
    message: 'Requested resource does not exist',
  },

  /**
   * 冲突（并发修改等）
   */
  CONFLICT: {
    code: 9004,
    category: 'BUSINESS_ERROR',
    retryable: true,
    httpStatus: 409,
    message: 'Conflict detected: resource state has been modified by another operation',
  },
};

/**
 * 根据错误码获取错误定义
 * @param {number|string} code - 错误码
 * @returns {Object|null} 错误定义对象
 */
AIPErrorCode.getByCode = function(code) {
  const codeStr = String(code);
  return Object.values(this).find(err => err.code === parseInt(codeStr)) || null;
};

/**
 * 根据类别获取所有错误码
 * @param {string} category - 错误类别
 * @returns {Array<Object>} 该类别的所有错误定义
 */
AIPErrorCode.getByCategory = function(category) {
  return Object.values(this).filter(err => err.category === category);
};

/**
 * 获取所有可重试的错误码
 * @returns {Array<Object>} 所有可重试的错误定义
 */
AIPErrorCode.getRetryable = function() {
  return Object.values(this).filter(err => err.retryable);
};

/**
 * 创建标准化的错误响应对象
 * @param {Object} errorCode - 错误码定义
 * @param {string} [message] - 自定义消息（可选）
 * @param {Object} [details] - 额外详情（可选）
 * @returns {Object} 标准化错误响应
 */
AIPErrorCode.createErrorResponse = function(errorCode, message, details = {}) {
  return {
    error: {
      code: errorCode.code,
      category: errorCode.category,
      message: message || errorCode.message,

      details: {
        location: {
          component: details.component || 'unknown',
          framework: details.framework || 'unknown',
          operation: details.operation || 'unknown',
        },

        retry: {
          retryable: errorCode.retryable,
          retryAfter: details.retryAfter || null,
          maxRetries: details.maxRetries || 3,
        },

        userMessage: {
          en: message || errorCode.message,
          zh: message || errorCode.message,
        },

        timestamp: Date.now(),
        requestId: details.requestId || null,
        correlationId: details.correlationId || null,
        ...details,
      },
    },

    httpStatus: errorCode.httpStatus,
  };
};

module.exports = AIPErrorCode;
