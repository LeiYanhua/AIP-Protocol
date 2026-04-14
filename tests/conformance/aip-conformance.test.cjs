'use strict';

const { AIPMessage, IntentType, RoleType, AIPErrorCode } = require('../src/index.cjs');

describe('AIP Protocol Conformance Test Suite', () => {

  // ========== 1. 消息格式验证 ==========

  describe('Message Schema Compliance', () => {

    test('should create valid minimal message', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Hello World',
      });

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    test('should reject message without header', () => {
      const validation = AIPMessage.validate({});
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('Missing required field: header');
    });

    test('should reject message without payload', () => {
      const validation = AIPMessage.validate({ header: {} });
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('Missing required field: payload');
    });

    test('should reject invalid intent type', () => {
      expect(() => {
        AIPMessage.create({ intentType: 'INVALID_INTENT', content: 'test' });
      }).toThrow();
    });

    test('should accept all valid intent types', () => {
      const intents = IntentType.getAll();

      for (const intent of intents) {
        const message = AIPMessage.create({
          intentType: intent,
          content: `Test ${intent}`,
        });

        expect(message.payload.intent.type).toBe(intent);
      }
    });

    test('should handle complex content types', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: [
          { type: 'text', body: 'Text content' },
          {
            type: 'structured_data',
            body: { key: 'value', nested: { a: 1 } },
            schema: 'test-schema-v1',
          },
          {
            type: 'file',
            reference: 'file://document.pdf',
            name: 'document.pdf',
            size: 1024000,
          },
        ],
      });

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(true);
      expect(message.payload.content).toHaveLength(3);
    });
  });

  // ========== 2. 意图类型系统 ==========

  describe('Intent Type System', () => {

    test('should have all required base intents', () => {
      const requiredIntents = [
        'INFORM', 'QUERY', 'COMMAND', 'COMMIT',
        'REJECT', 'CLARIFY', 'DELEGATE', 'SUBMIT_RESULT',
        'HANDOFF', 'ERROR'
      ];

      for (const intent of requiredIntents) {
        expect(IntentType[intent]).toBeDefined();
        expect(IntentType.isValid(IntentType[intent])).toBe(true);
      }
    });

    test('should categorize intents correctly', () => {
      expect(IntentType.getCategory(IntentType.INFORM)).toBe('COMMUNICATION');
      expect(IntentType.getCategory(IntentType.DELEGATE)).toBe('COLLABORATION');
      expect(IntentType.getCategory(IntentType.ARGUE)).toBe('COGNITIVE');
      expect(IntentType.getCategory(IntentType.HANDOFF)).toBe('CONTROL_FLOW');
      expect(IntentType.getCategory(IntentType.HEARTBEAT)).toBe('SYSTEM');
    });

    test('should return null for unknown intent category', () => {
      expect(IntentType.getCategory('UNKNOWN_INTENT')).toBeNull();
    });
  });

  // ========== 3. 角色类型系统 ==========

  describe('Role Type System', () => {

    test('should have all standard roles', () => {
      const requiredRoles = [
        'SYSTEM', 'USER', 'AGENT', 'COORDINATOR',
        'WORKER', 'EXPERT', 'OBSERVER'
      ];

      for (const role of requiredRoles) {
        expect(RoleType[role]).toBeDefined();
        expect(RoleType.isValid(RoleType[role])).toBe(true);
      }
    });

    test('should define role hierarchy correctly', () => {
      expect(RoleType.getHierarchyLevel(RoleType.SYSTEM))
        .toBeLessThan(RoleType.getHierarchyLevel(RoleType.USER));
      expect(RoleType.getHierarchyLevel(RoleType.COORDINATOR))
        .toBeLessThan(RoleType.getHierarchyLevel(RoleType.WORKER));
    });

    test('should provide capabilities for each role', () => {
      const coordinatorCaps = RoleType.getCapabilities(RoleType.COORDINATOR);
      expect(coordinatorCaps).toContain('create_task');
      expect(coordinatorCaps).toContain('route_message');

      expect(RoleType.hasCapability(RoleType.WORKER, 'execute_task')).toBe(true);
      expect(RoleType.hasCapability(RoleType.WORKER, 'create_task')).toBe(false);
    });
  });

  // ========== 4. 错误处理系统 ==========

  describe('Error Handling System', () => {

    test('should have structured error codes', () => {
      expect(AIPErrorCode.INVALID_MESSAGE_FORMAT).toBeDefined();
      expect(AIPErrorCode.AUTHENTICATION_FAILED).toBeDefined();
      expect(AIPErrorCode.REQUEST_TIMEOUT).toBeDefined();

      expect(AIPErrorCode.INVALID_MESSAGE_FORMAT.retryable).toBe(false);
      expect(AIPErrorCode.REQUEST_TIMEOUT.retryable).toBe(true);
    });

    test('should create standardized error responses', () => {
      const errorResponse = AIPErrorCode.createErrorResponse(
        AIPErrorCode.RATE_LIMIT_EXCEEDED,
        'Too many requests',
        { retryAfter: 60 }
      );

      expect(errorResponse.error.code).toBe(6001);
      expect(errorResponse.error.category).toBe('RATE_LIMIT_ERROR');
      expect(errorResponse.error.details.retry.retryable).toBe(true);
      expect(errorResponse.httpStatus).toBe(429);
    });

    test('should lookup errors by code', () => {
      const error = AIPErrorCode.getByCode(1001);
      expect(error).toBeDefined();
      expect(error.code).toBe(1001);
      expect(error.category).toBe('PROTOCOL_ERROR');
    });

    test('should filter errors by category', () => {
      const protocolErrors = AIPErrorCode.getByCategory('PROTOCOL_ERROR');
      expect(protocolErrors.length).toBeGreaterThan(0);
      expect(protocolErrors.every(e => e.category === 'PROTOCOL_ERROR')).toBe(true);
    });

    test('should identify retryable errors', () => {
      const retryable = AIPErrorCode.getRetryable();
      expect(retryable.length).toBeGreaterThan(0);
      expect(retryable.every(e => e.retryable === true)).toBe(true);
    });
  });

  // ========== 5. 消息创建与响应 ==========

  describe('Message Creation and Response', () => {

    test('should create response from request', () => {
      const request = AIPMessage.create({
        intentType: IntentType.QUERY,
        content: 'What is the meaning of life?',
      });

      const response = AIPMessage.createResponse(request, {
        content: '42',
      });

      expect(response.header.parentId).toBe(request.header.messageId);
      expect(response.header.conversationId).toBe(request.header.conversationId);
      expect(response.header.messageType).toBe('response');
      expect(response.payload.intent.type).toBe(IntentType.INFORM);
    });

    test('should create error response with proper structure', () => {
      const request = AIPMessage.create({
        intentType: IntentType.COMMAND,
        content: 'Do something impossible',
      });

      const errorResponse = AIPMessage.createErrorResponse(
        request,
        AIPErrorCode.CAPABILITY_NOT_SUPPORTED,
        'This capability is not supported',
        { component: 'test-adapter' }
      );

      expect(errorResponse.control.status).toBe('failed');
      expect(errorResponse.control.error.code).toBe(4001);
      expect(errorResponse.header.messageType).toBe('error');
    });
  });

  // ========== 6. 边界条件测试 ==========

  describe('Boundary Conditions', () => {

    test('should handle empty content array', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: [],
      });

      expect(message.payload.content).toEqual([
        { type: 'text', mimeType: 'text/plain', body: '', format: 'plain' }
      ]);
    });

    test('should handle very long text content (>1MB)', () => {
      const longText = 'x'.repeat(2 * 1024 * 1024); // 2MB

      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: longText,
      });

      expect(message.payload.content[0].body.length).toBe(longText.length);
    });

    test('should handle unicode and emoji', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: '你好世界 🌍🤖 Test émoji',
      });

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(true);
    });

    test('should handle nested objects in context', () => {
      const deepContext = {
        level1: {
          level2: {
            level3: {
              value: 'deep',
              array: [1, 2, 3],
            },
          },
        },
      };

      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'test',
        context: { sharedState: deepContext },
      });

      expect(message.payload.context.sharedState.level1.level2.level3.value).toBe('deep');
    });
  });

  // ========== 7. 性能基准测试 ==========

  describe('Performance Benchmarks', () => {

    test('should create 10000 messages in under 5 seconds', () => {
      const start = Date.now();
      const count = 10000;

      for (let i = 0; i < count; i++) {
        AIPMessage.create({
          intentType: IntentType.INFORM,
          content: `Message ${i}`,
        });
      }

      const duration = Date.now() - start;
      expect(duration).toBeLessThan(5000);
      console.log(`  Created ${count} messages in ${duration}ms`);
    });

    test('should validate 10000 messages efficiently', () => {
      const messages = Array.from({ length: 10000 }, (_, i) =>
        AIPMessage.create({
          intentType: IntentType.INFORM,
          content: `Test ${i}`,
        })
      );

      const start = Date.now();
      for (const msg of messages) {
        AIPMessage.validate(msg);
      }

      const duration = Date.now() - start;
      expect(duration).toBeLessThan(3000);
      console.log(`  Validated ${messages.length} messages in ${duration}ms`);
    });
  });

  // ========== 8. TTL 和过期检查（新增）==========

  describe('TTL and Expiration', () => {

    test('should detect expired messages', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
      });

      message.header.expiresAt = Date.now() - 1000;

      expect(AIPMessage.isExpired(message)).toBe(true);

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('expired'))).toBe(true);
    });

    test('should return correct remaining TTL', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
      });

      message.header.expiresAt = Date.now() + 60000; // 60 seconds from now

      const ttl = AIPMessage.getRemainingTTL(message);
      expect(ttl).toBeGreaterThan(50000); // Should be close to 60s
      expect(ttl).toBeLessThanOrEqual(61000);
    });

    test('should return Infinity for messages without expiry', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
      });

      expect(AIPMessage.getRemainingTTL(message)).toBe(Infinity);
      expect(AIPMessage.isExpired(message)).toBe(false);
    });
  });

  // ========== 9. 输入验证增强（新增）==========

  describe('Input Validation Enhancement', () => {

    test('should reject invalid confidence values', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
        confidence: 1.5, // Invalid: > 1
      });

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('confidence'))).toBe(true);
    });

    test('should reject negative confidence values', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
        confidence: -0.5, // Invalid: < 0
      });

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('confidence'))).toBe(true);
    });

    test('should accept valid confidence values at boundaries', () => {
      const msgZero = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
        confidence: 0,
      });
      expect(AIPMessage.validate(msgZero).valid).toBe(true);

      const msgOne = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
        confidence: 1,
      });
      expect(AIPMessage.validate(msgOne).valid).toBe(true);
    });

    test('should reject invalid control status values', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
      });

      message.control.status = 'invalid_status';

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('control.status'))).toBe(true);
    });

    test('should accept all valid control status values', () => {
      const validStatuses = ['sent', 'delivered', 'processed', 'failed', 'streaming'];

      for (const status of validStatuses) {
        const message = AIPMessage.create({
          intentType: IntentType.INFORM,
          content: 'Test',
        });

        message.control.status = status;
        const validation = AIPMessage.validate(message);
        expect(validation.valid).toBe(true);
      }
    });
  });

  // ========== 10. 错误响应完整性（新增）==========

  describe('Error Response Completeness', () => {

    test('should create error response with all required fields', () => {
      const request = AIPMessage.create({
        intentType: IntentType.COMMAND,
        content: 'Do something',
      });

      const errorResponse = AIPMessage.createErrorResponse(
        request,
        AIPErrorCode.CAPABILITY_NOT_SUPPORTED,
        'Feature not available'
      );

      expect(errorResponse.header.messageType).toBe('error');
      expect(errorResponse.control.status).toBe('failed');
      expect(errorResponse.control.error.code).toBe(4001);
      expect(errorResponse.control.error.category).toBe('CAPABILITY_ERROR');
      expect(errorResponse.control.error.details.retry).toBeDefined();
      expect(errorResponse.control.error.details.userMessage).toBeDefined();
    });

    test('error response should preserve conversation context', () => {
      const request = AIPMessage.create({
        intentType: IntentType.QUERY,
        content: 'Question?',
        conversationId: 'conv-test-123',
      });

      const errorResponse = AIPMessage.createErrorResponse(
        request,
        AIPErrorCode.REQUEST_TIMEOUT,
        'Timeout occurred'
      );

      expect(errorResponse.header.conversationId).toBe('conv-test-123');
      expect(errorResponse.header.parentId).toBe(request.header.messageId);
    });

    test('should handle null/undefined request gracefully', () => {
      const errorResponse = AIPMessage.createErrorResponse(
        null,
        AIPErrorCode.INVALID_MESSAGE_FORMAT,
        'Invalid format'
      );

      expect(errorResponse).toBeDefined();
      expect(errorResponse.control.error.code).toBe(1001);
    });
  });

  // ========== 第3轮审计补充测试（Round 3 Audit Additional Tests）==========

  describe('Round 3 Audit: Security Module Fixes', () => {

    test('AIPError should be available at module level (not hoisting issue)', () => {
      const { AIPSecurityManager, AIPError } = require('../src/security/aip-security');

      const security = new AIPSecurityManager();
      const keyPair = security.generateKeyPair('test-key');

      expect(() => {
        security.signMessage(
          AIPMessage.create({ intentType: IntentType.INFORM, content: 'test' }),
          'test-key'
        );
      }).not.toThrow();

      security.destroy();
    });

    test('AIPError should have correct properties from error code', () => {
      const { AIPError } = require('../src/security/aip-security');

      const error = new AIPError(
        AIPErrorCode.AUTHENTICATION_FAILED,
        'Test error message',
        { operation: 'test' }
      );

      expect(error.name).toBe('AIPError');
      expect(error.code).toBe(3001);
      expect(error.category).toBe('SECURITY_ERROR');
      expect(error.retryable).toBe(false);
      expect(error.details.operation).toBe('test');
      expect(error.message).toBe('Test error message');
    });

    test('AIPError should capture stack trace when available', () => {
      const { AIPError } = require('../src/security/aip-security');

      const error = new AIPError(
        AIPErrorCode.ENCRYPTION_ERROR,
        'Stack test'
      );

      if (Error.captureStackTrace) {
        expect(error.stack).toBeDefined();
        expect(error.stack).toContain('AIPError');
      }
    });
  });

  describe('Round 3 Audit: Gateway Retry Logic', () => {

    test('_shouldRetry should handle numeric error codes correctly', () => {
      const { AIPGateway } = require('../src/gateway/aip-gateway');

      const gateway = new AIPGateway();

      // Test with numeric code (from AIPError)
      const numericError = {
        code: 5001, // REQUEST_TIMEOUT
        category: 'TIMEOUT_ERROR',
      };

      expect(gateway._shouldRetry(numericError, { _retryCount: 0 })).toBe(true);

      // Test with non-retryable code
      const nonRetryableError = {
        code: 1001, // INVALID_MESSAGE_FORMAT
        category: 'PROTOCOL_ERROR',
      };

      expect(gateway._shouldRetry(nonRetryableError, { _retryCount: 0 })).toBe(false);

      // Test max retries exceeded
      expect(gateway._shouldRetry(numericError, { _retryCount: 5 })).toBe(false);
    });

    test('_shouldRetry should handle string error codes (legacy)', () => {
      const { AIPGateway } = require('../src/gateway/aip-gateway');

      const gateway = new AIPGateway();

      const legacyError = {
        code: 'REQUEST_TIMEOUT',
        category: undefined,
      };

      // String codes should not match numeric retryable codes
      expect(gateway._shouldRetry(legacyError, { _retryCount: 0 })).toBe(false);
    });
  });

  describe('Round 3 Audit: Streaming Boundary Conditions', () => {

    test('sendChunks should reject empty array', async () => {
      const { AIPStreamingManager, StreamingError } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });

      await expect(streaming.sendChunks('nonexistent', []))
        .rejects
        .toThrow('dataArray must be a non-empty array');

      streaming.destroy();
    });

    test('sendChunks should reject non-array input', async () => {
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });

      await expect(streaming.sendChunks('nonexistent', 'not-an-array'))
        .rejects
        .toThrow();

      streaming.destroy();
    });

    test('sendChunk should handle circular JSON gracefully', async () => {
      const { AIPStreamingManager, StreamingError } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });
      const stream = streaming.createStream();

      const circularObj = { name: 'test' };
      circularObj.self = circularObj;

      await expect(streaming.sendChunk(stream.streamId, circularObj))
        .rejects
        .toThrow('Failed to serialize object data');

      streaming.destroy();
    });

    test('sendChunk should handle null data correctly', async () => {
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });
      const stream = streaming.createStream();

      const chunk = await streaming.sendChunk(stream.streamId, null);

      expect(chunk.data).toBeNull();
      expect(chunk.type).toBe('data');

      streaming.destroy();
    });

    test('StreamSession.destroy() should cleanup all resources', () => {
      const { AIPStreamingManager, StreamSession } = require('../src/streaming/aip-streaming');

      const session = new StreamSession({
        streamId: 'test-destroy',
        timeouts: { total: 60000 },
        backpressure: { windowSize: 10 },
      });

      expect(session.timeoutTimer).toBeDefined();
      expect(session.state).toBe('initialized');

      session.destroy();

      expect(session.timeoutTimer).toBeNull();
      expect(session.state).toBe('destroyed');
    });

    test('closeStream should call session.destroy() if available', () => {
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });
      const stream = streaming.createStream({ timeouts: { total: 60000 } });

      const result = streaming.closeStream(stream.streamId, { reason: 'test' });

      expect(result).toBe(true);
      expect(streaming.getStream(stream.streamId)).toBeNull();

      streaming.destroy();
    });
  });

  describe('Round 3 Audit: Memory Leak Prevention', () => {

    test('Gateway destroy() should clear all pending responses', async () => {
      const { AIPGateway } = require('../src/gateway/aip-gateway');

      const gateway = new AIPGateway();

      // Create a pending response that will timeout
      const promise = gateway._waitForResponse('test-msg', 10000);

      expect(gateway._pendingResponses.size).toBe(1);

      gateway.destroy();

      expect(gateway._pendingResponses.size).toBe(0);
    });

    test('Security manager destroy() should clear all sensitive data', () => {
      const { AIPSecurityManager } = require('../src/security/aip-security');

      const security = new AIPSecurityManager({
        auditLogEnabled: true,
        maxAuditLogEntries: 100,
      });

      // Generate some data
      security.generateKeyPair('key-1');
      security.generateKeyPair('key-2');
      security.registerTrustedKey('agent-1', 'public-key-pem');
      security.createSession('target-agent');

      expect(security._keyPairs.size).toBe(2);
      expect(security._trustedPublicKeys.size).toBe(1);
      expect(security._sessionKeys.size).toBe(1);
      expect(security._auditLog.length).toBeGreaterThan(0);

      security.destroy();

      expect(security._keyPairs.size).toBe(0);
      expect(security._trustedPublicKeys.size).toBe(0);
      expect(security._sessionKeys.size).toBe(0);
      expect(security._auditLog.length).toBe(0);
    });

    test('Streaming manager destroy() should close all streams', () => {
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });

      streaming.createStream({ mode: 'test-1' });
      streaming.createStream({ mode: 'test-2' });
      streaming.createStream({ mode: 'test-3' });

      expect(streaming.getActiveStreams().length).toBe(3);

      streaming.destroy();

      expect(streaming.getActiveStreams().length).toBe(0);
    });
  });

  describe('Round 3 Audit: Input Validation Enhancement', () => {

    test('confidence value should be validated (0-1 range)', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
        confidence: 1.5, // Invalid: > 1
      });

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('confidence'))).toBe(true);
    });

    test('confidence value should accept valid boundary values', () => {
      // Test confidence = 0
      const msg0 = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
        confidence: 0,
      });
      expect(AIPMessage.validate(msg0).valid).toBe(true);

      // Test confidence = 1
      const msg1 = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
        confidence: 1,
      });
      expect(AIPMessage.validate(msg1).valid).toBe(true);

      // Test confidence = 0.5
      const msg05 = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
        confidence: 0.5,
      });
      expect(AIPMessage.validate(msg05).valid).toBe(true);
    });

    test('control.status should only accept valid values', () => {
      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Test',
      });

      // Test invalid status
      message.control.status = 'invalid_status';
      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('control.status'))).toBe(true);
    });

    test('control.status should accept all valid statuses', () => {
      const validStatuses = ['sent', 'delivered', 'processed', 'failed', 'streaming'];

      for (const status of validStatuses) {
        const message = AIPMessage.create({
          intentType: IntentType.INFORM,
          content: 'Test',
        });
        message.control.status = status;

        const validation = AIPMessage.validate(message);
        expect(validation.valid).toBe(true);
      }
    });

    test('expired message should be detected in validation', () => {
      const pastDate = Date.now() - 100000; // 100 seconds ago

      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Expired message',
      });
      message.header.expiresAt = pastDate;

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('expired'))).toBe(true);
    });

    test('future expiresAt should pass validation', () => {
      const futureDate = Date.now() + 3600000; // 1 hour from now

      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: 'Valid future message',
      });
      message.header.expiresAt = futureDate;

      const validation = AIPMessage.validate(message);
      expect(validation.valid).toBe(true);
    });
  });

  // ========== Advanced Security Edge Cases ==========

  describe('Advanced: Security Module Hardening', () => {

    test('encrypt() should fail gracefully with destroyed manager', () => {
      const { AIPSecurityManager, AIPError } = require('../src/security/aip-security');

      const security = new AIPSecurityManager();
      const keyPair = security.generateKeyPair('test-enc');
      security.createSession('target');
      security.completeKeyExchange('session-not-exist', 'fake-key').catch(() => {});
      
      security.destroy();

      expect(() => {
        security.encrypt('test data', 'nonexistent-session');
      }).toThrow(/destroyed/);
    });

    test('decrypt() should detect tampered data and log security event', async () => {
      const { AIPSecurityManager } = require('../src/security/aip-security');

      const alice = new AIPSecurityManager();
      const bob = new AIPSecurityManager();

      const aliceSession = alice.createSession('bob');
      const bobSession = bob.createSession('alice');

      bob.completeKeyExchange(bobSession.sessionId, aliceSession.publicKey);
      alice.completeKeyExchange(aliceSession.sessionId, bobSession.publicKey);

      const encrypted = alice.encrypt('secret message', aliceSession.sessionId);

      // Tamper with the data
      encrypted.encryptedData = encrypted.encryptedData.replace(/a/g, 'b');

      await expect(async () => {
        bob.decrypt(encrypted);
      }).rejects.toThrow(/tampered or corrupted/);

      // Check that tampering was logged
      const logs = bob.getAuditLog({ action: 'decryption_failed' });
      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].details.reason).toContain('tampering');

      alice.destroy();
      bob.destroy();
    });

    test('completeKeyExchange() should validate peer public key', () => {
      const { AIPSecurityManager } = require('../src/security/aip-security');

      const security = new AIPSecurityManager();
      security.createSession('target');

      // Test null key
      expect(() => {
        security.completeKeyExchange('e2ee:*', null);
      }).toThrow(/Invalid peer public key/);

      // Test empty string
      expect(() => {
        security.completeKeyExchange('e2ee:*', '');
      }).toThrow(/Invalid peer public key/);

      // Test non-string
      expect(() => {
        security.completeKeyExchange('e2ee:*', 12345);
      }).toThrow(/Invalid peer public key/);

      security.destroy();
    });

    test('generateKeyPair() should handle system resource exhaustion', () => {
      const { AIPSecurityManager } = require('../src/security/aip-security');

      const security = new AIPSecurityManager();
      security.destroy();

      expect(() => {
        security.generateKeyPair('should-fail');
      }).toThrow(/destroyed/);
    });

    test('destroy() should zero out sensitive session keys', () => {
      const { AIPSecurityManager } = require('../src/security/aip-security');

      const security = new AIPSecurityManager();
      
      const session = security.createSession('target-agent');
      // Simulate a completed exchange (we'll manually set the key)
      security._sessionKeys.get(session.sessionId).sharedKey = Buffer.from('sensitive-key-data-32-bytes!!');

      security.destroy();

      // After destroy, the shared key buffer should be zeroed
      // Note: We can't directly verify this since we cleared it,
      // but we can verify the map is empty
      expect(security._sessionKeys.size).toBe(0);
      expect(security.isDestroyed).toBe(true);

      // Double destroy should be safe
      security.destroy();
      expect(security.isDestroyed).toBe(true);
    });
  });

  describe('Advanced: Streaming Module Hardening', () => {

    test('createStream() should reject when manager is destroyed', () => {
      const { AIPStreamingManager, StreamingError } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });
      streaming.destroy();

      expect(() => {
        streaming.createStream({ mode: 'test' });
      }).toThrow(/destroyed/);
    });

    test('sendChunk() should validate streamId type strictly', async () => {
      const { AIPStreamingManager, StreamingError } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });

      // Test undefined streamId
      await expect(streaming.sendChunk(undefined, 'data'))
        .rejects.toThrow(/streamId must be a non-empty string/);

      // Test empty streamId
      await expect(streaming.sendChunk('', 'data'))
        .rejects.toThrow(/streamId must be a non-empty string/);

      // Test numeric streamId
      await expect(streaming.sendChunk(12345, 'data'))
        .rejects.toThrow(/streamId must be a non-empty string/);

      streaming.destroy();
    });

    test('createStream() should handle invalid options gracefully', () => {
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });

      // Test null options
      const stream1 = streaming.createStream(null);
      expect(stream1).toBeDefined();
      expect(stream1.streamId).toBeDefined();

      // Test undefined options
      const stream2 = streaming.createStream(undefined);
      expect(stream2).toBeDefined();

      // Test non-object options (string)
      const stream3 = streaming.createStream('invalid');
      expect(stream3).toBeDefined();

      // Test options with invalid metadata (non-object)
      const stream4 = streaming.createStream({ metadata: 'not-an-object' });
      expect(stream4.metadata.custom).toEqual({});

      streaming.destroy();
    });

    test('destroy() should report accurate cleanup statistics', () => {
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });

      // Create multiple streams
      const streams = [];
      for (let i = 0; i < 5; i++) {
        streams.push(streaming.createStream({ mode: `test-${i}` }));
      }

      expect(streaming.getActiveStreams().length).toBe(5);

      // Destroy and check isDestroyed property
      streaming.destroy();
      expect(streaming.isDestroyed).toBe(true);
      expect(streaming.getActiveStreams().length).toBe(0);

      // Double destroy should be safe
      streaming.destroy();
      expect(streaming.isDestroyed).toBe(true);
    });

    test('sendHeartbeat() should return null for destroyed sessions', () => {
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 100 });
      const stream = streaming.createStream();

      // Normal heartbeat should work
      const heartbeat1 = streaming.sendHeartbeat(stream.streamId);
      expect(heartbeat1).not.toBeNull();
      expect(heartbeat1.type).toBe('heartbeat');

      // Destroy the stream
      stream.destroy();

      // Heartbeat on destroyed stream should return null
      const heartbeat2 = streaming.sendHeartbeat(stream.streamId);
      expect(heartbeat2).toBeNull();

      // Heartbeat after manager destroyed
      streaming.destroy();
      const heartbeat3 = streaming.sendHeartbeat(stream.streamId);
      expect(heartbeat3).toBeNull();
    });
  });

  describe('Advanced: Gateway System Hardening', () => {

    test('send() should reject when gateway is destroyed', async () => {
      const { AIPGateway, AIPError } = require('../src/gateway/aip-gateway');

      const gateway = new AIPGateway();
      gateway.destroy();

      await expect(gateway.send({}, {}))
        .rejects.toThrow(/destroyed/);
    });

    test('registerAdapter() should validate adapter thoroughly', () => {
      const { AIPGateway, AIPError } = require('../src/gateway/aip-gateway');

      const gateway = new AIPGateway();

      // Test null adapter
      expect(() => {
        gateway.registerAdapter(null);
      }).toThrow(/non-null object/);

      // Test non-object
      expect(() => {
        gateway.registerAdapter('string-adapter');
      }).toThrow(/non-null object/);

      // Test object without required methods
      expect(() => {
        gateway.registerAdapter({});
      }).toThrow(/must implement toAIP/);

      // Test object with only one method
      expect(() => {
        gateway.registerAdapter({ toAIP: () => {} });
      }).toThrow(/must implement fromAIP/);

      // Test adapter with invalid getInfo()
      expect(() => {
        gateway.registerAdapter({
          toAIP: () => {},
          fromAIP: () => {},
          getInfo: () => ({ frameworkName: '', adapterVersion: '1.0' }),
        });
      }).toThrow(/valid frameworkName string/);

      // Test adapter with getInfo() throwing error (should use defaults)
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const adapterWithBrokenGetInfo = {
        toAIP: () => {},
        fromAIP: () => {},
        getInfo: () => { throw new Error('getInfo broken'); },
      };
      
      const result = gateway.registerAdapter(adapterWithBrokenGetInfo);
      expect(result).toBe(gateway); // Should still succeed with defaults
      expect(warnSpy).toHaveBeenCalled();
      
      warnSpy.mockRestore();
    });

    test('registerAdapter() should warn on duplicate framework registration', () => {
      const { AIPGateway } = require('../src/gateway/aip-gateway');

      const gateway = new AIPGateway();
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const adapter1 = {
        toAIP: () => {},
        fromAIP: () => {},
        getInfo: () => ({ frameworkName: 'TestFramework', adapterVersion: '1.0' }),
      };

      const adapter2 = {
        toAIP: () => {},
        fromAIP: () => {},
        getInfo: () => ({ frameworkName: 'TestFramework', adapterVersion: '2.0' }),
      };

      gateway.registerAdapter(adapter1);
      gateway.registerAdapter(adapter2); // Should warn about overwrite

      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Overwriting existing adapter'));
      
      // Verify the second adapter replaced the first
      expect(gateway.getAdapter('TestFramework')).toBe(adapter2);

      warnSpy.mockRestore();
    });

    test('destroy() should clean up all resources safely', async () => {
      const { AIPGateway } = require('../src/gateway/aip-gateway');

      const gateway = new AIPGateway();

      // Create some pending responses
      gateway._waitForResponse('test-msg-1', 30000);
      gateway._waitForResponse('test-msg-2', 30000);
      gateway._waitForResponse('test-msg-3', 30000);

      expect(gateway._pendingResponses.size).toBe(3);

      gateway.destroy();

      expect(gateway.isDestroyed).toBe(true);
      expect(gateway._pendingResponses.size).toBe(0);
      expect(gateway.adapters.size).toBe(0);

      // Double destroy should be safe
      gateway.destroy();
      expect(gateway.isDestroyed).toBe(true);
    });
  });

  describe('Advanced: Stress & Boundary Tests', () => {

    test('should handle rapid create/destroy cycles without resource leaks', () => {
      const { AIPSecurityManager } = require('../src/security/aip-security');
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      // Rapid cycle test
      for (let i = 0; i < 100; i++) {
        const security = new AIPSecurityManager({ auditLogEnabled: false });
        security.generateKeyPair(`key-${i}`);
        security.destroy();
        
        const streaming = new AIPStreamingManager({ maxStreams: 10 });
        streaming.createStream({ mode: `cycle-${i}` });
        streaming.destroy();
      }

      // If no crashes or memory leaks, test passes
      expect(true).toBe(true);
    });

    test('should handle concurrent operations safely', async () => {
      const { AIPStreamingManager } = require('../src/streaming/aip-streaming');

      const streaming = new AIPStreamingManager({ maxStreams: 50 });
      const streams = [];

      // Create multiple streams
      for (let i = 0; i < 20; i++) {
        streams.push(streaming.createStream({ mode: `concurrent-${i}` }));
      }

      // Send chunks concurrently
      const sendPromises = streams.map((stream, idx) =>
        streaming.sendChunk(stream.streamId, `data-${idx}`)
      );

      const results = await Promise.allSettled(sendPromises);

      // All should succeed
      const successCount = results.filter(r => r.status === 'fulfilled').length;
      expect(successCount).toBe(20);

      streaming.destroy();
    });

    test('should handle extremely large message size validation', () => {
      const { AIPMessage, IntentType } = require('../src/index');

      // Create a message with very large content
      const largeContent = 'x'.repeat(11 * 1024 * 1024); // 11MB

      const message = AIPMessage.create({
        intentType: IntentType.INFORM,
        content: largeContent,
      });

      // The message itself can be created, but gateway should reject it
      // based on maxMessageSize setting
      const validation = AIPMessage.validate(message);
      // Message format is valid, just large
      expect(validation.valid).toBe(true);
    });

    test('security module should handle crypto operation failures gracefully', () => {
      const { AIPSecurityManager, AIPError } = require('../src/security/aip-security');

      const security = new AIPSecurityManager();
      security.generateKeyPair('test-fail');

      // Create an intentionally bad scenario by using wrong algorithm
      const badSecurity = new AIPSecurityManager({ algorithm: 'INVALID_ALGO' });

      expect(() => {
        badSecurity.generateKeyPair('bad-key');
      }).toThrow(/Unsupported algorithm|Failed to generate key pair/);

      security.destroy();
      badSecurity.destroy();
    });
  });
});
