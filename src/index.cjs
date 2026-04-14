'use strict';

const { AIPMessage } = require('./protocol/aip-message.cjs');
const IntentType = require('./protocol/aip-intent-types.cjs');
const RoleType = require('./protocol/aip-role-types.cjs');
const AIPVersionManager = require('./protocol/aip-version.cjs');

const { AIPSecurityManager } = require('./security/aip-security.cjs');
const { AIPStreamingManager, StreamChunk } = require('./streaming/aip-streaming.cjs');

const {
  AIPGateway,
  AIPRouter,
  AgentRegistry,
} = require('./gateway/aip-gateway.cjs');

const AIPErrorCode = require('./gateway/aip-error-codes.cjs');
const { IAIPAdapter, BaseAIPAdapter } = require('./adapters/i-aip-adapter.cjs');

// Advanced Security Modules
const {
  SecurityLabel,
  AccessControlMatrix,
  InformationFlowMonitor,
  CovertChannelDetector,
} = require('./security/advanced-security-policy.cjs');

const {
  TrustedPathSession,
  AuthenticationManager,
} = require('./security/advanced-trusted-path.cjs');

const {
  SecureAuditLog,
  ConfigurationManager,
} = require('./security/advanced-config-management.cjs');

module.exports = {
  Version: '1.0.0',
  Name: '@aip-protocol/core',

  // 协议核心
  AIPMessage,
  IntentType,
  RoleType,
  AIPVersionManager,
  AIPErrorCode,

  // 安全模块
  AIPSecurityManager,

  // 流式模块
  AIPStreamingManager,
  StreamChunk,

  // 网关系统
  AIPGateway,
  AIPRouter,
  AgentRegistry,

  // 适配器接口
  IAIPAdapter,
  BaseAIPAdapter,

  // ========== Advanced Security Modules ==========
  
  // 安全策略模型 (Bell-LaPadula MAC + DAC)
  SecurityLabel,
  AccessControlMatrix,
  InformationFlowMonitor,
  
  // 隐蔽信道检测
  CovertChannelDetector,

  // 可信路径与认证
  TrustedPathSession,
  AuthenticationManager,

  // 配置管理与审计
  SecureAuditLog,
  ConfigurationManager,

  // 工厂方法
  createGateway: (options = {}) => new AIPGateway(options),
  createSecurityManager: (options = {}) => new AIPSecurityManager(options),
  createStreamingManager: (options = {}) => new AIPStreamingManager(options),
  createMessage: (options) => AIPMessage.create(options),
  createResponse: (request, result) => AIPMessage.createResponse(request, result),
  createError: (request, code, message, details) =>
    AIPMessage.createErrorResponse(request, code, message, details),

  // Advanced Security 工厂方法
  createSecurityLabel: (level, categories) => new SecurityLabel(level, categories),
  createAccessControlMatrix: () => new AccessControlMatrix(),
  createInformationFlowMonitor: (options) => new InformationFlowMonitor(options),
  createCovertChannelDetector: (options) => new CovertChannelDetector(options),
  createTrustedPathSession: (options) => new TrustedPathSession(options),
  createAuthenticationManager: (options) => new AuthenticationManager(options),
  createSecureAuditLog: (options) => new SecureAuditLog(options),
  createConfigurationManager: (options) => new ConfigurationManager(options),
};
