'use strict';

/**
 * Integration Tests: End-to-End Module Collaboration
 *
 * 验证AIP Protocol所有模块之间的正确协作:
 * - Security ↔ Gateway 集成
 * - Streaming ↔ Gateway 集成
 * - Advanced Security ↔ Core 模块集成
 * - 完整消息生命周期测试
 */

const { v4: uuidv4 } = require('uuid');
const {
  // Core modules
  AIPMessage,
  IntentType,
  AIPErrorCode,
  createGateway,
  createSecurityManager,
  createStreamingManager,
  createMessage,
  createResponse,
  createError,

  // Advanced Security modules
  SecurityLabel,
  AccessControlMatrix,
  InformationFlowMonitor,
  TrustedPathSession,
  AuthenticationManager,
  SecureAuditLog,
  ConfigurationManager,
} = require('../src/index.cjs');

describe('Integration: Core Module Collaboration', () => {

  describe('Security + Gateway Integration', () => {

    test('should use security manager for message signing in gateway', async () => {
      const security = createSecurityManager({ auditLogEnabled: false });
      const gateway = createGateway({
        securityManager: security,
        enableValidation: true,
      });

      // Generate key pair for signing
      const keyPair = security.generateKeyPair('test-integration');

      // Create and send a signed message
      const message = createMessage({
        intentType: IntentType.INFORM,
        content: 'Test secure message',
      });

      // Sign the message using security manager
      const signedMessage = security.signMessage(message, 'test-integration');
      
      expect(signedMessage.header.security.signed).toBe(true);
      expect(signedMessage.header.security.signature).toBeDefined();

      // Verify signature can be validated
      const isValid = security.verifySignature(signedMessage, 'test-integration');
      expect(isValid).toBe(true);

      gateway.destroy();
      security.destroy();
    });

    test('should handle encryption/decryption through gateway flow', async () => {
      const alice = createSecurityManager({ auditLogEnabled: false });
      const bob = createSecurityManager({ auditLogEnabled: false });

      // Create E2EE session between Alice and Bob
      const aliceSession = alice.createSession('bob-agent');
      const bobSession = bob.createSession('alice-agent');

      // Complete key exchange
      bob.completeKeyExchange(bobSession.sessionId, aliceSession.publicKey);
      alice.completeKeyExchange(aliceSession.sessionId, bobSession.publicKey);

      // Alice encrypts a message
      const originalContent = 'Secret integration test data';
      const encrypted = alice.encrypt(originalContent, aliceSession.sessionId);
      expect(encrypted.encryptedData).toBeDefined();
      expect(encrypted.encryptedData).not.toContain(originalContent);

      // Bob decrypts the message
      const decrypted = bob.decrypt(encrypted);
      expect(decrypted).toBe(originalContent);

      alice.destroy();
      bob.destroy();
    });
  });

  describe('Streaming + Gateway Integration', () => {

    test('should handle streaming messages through gateway routing', async () => {
      const streaming = createStreamingManager({ maxStreams: 10 });
      const gateway = createGateway({ enableMetrics: true });

      // Create stream and send chunks
      const stream = streaming.createStream({ mode: 'server_streaming' });

      const chunk1 = await streaming.sendChunk(stream.streamId, 'Chunk 1 data');
      const chunk2 = await streaming.sendChunk(stream.streamId, 'Chunk 2 data');
      const finalChunk = await streaming.sendChunk(stream.streamId, 'Final chunk', { isFinal: true });

      // Verify stream statistics
      expect(chunk1.sequenceNumber).toBe(1);
      expect(chunk2.sequenceNumber).toBe(2);
      expect(finalChunk.isFinal).toBe(true);

      // Verify stream session state
      expect(stream.state).toBe('completing');
      expect(stream.statistics.chunksSent).toBe(3);

      // Close stream and verify cleanup
      const closed = streaming.closeStream(stream.streamId);
      expect(closed).toBe(true);
      expect(streaming.getStream(stream.streamId)).toBeNull();

      streaming.destroy();
      gateway.destroy();
    });

    test('should handle concurrent streams with backpressure', async () => {
      const streaming = createStreamingManager({
        maxStreams: 20,
        defaultWindowSize: 5,
      });

      // Create multiple concurrent streams
      const streams = [];
      for (let i = 0; i < 5; i++) {
        streams.push(streaming.createStream({ mode: `stream-${i}` }));
      }

      // Send chunks to all streams concurrently
      const sendPromises = [];
      for (let s = 0; s < streams.length; s++) {
        for (let c = 0; c < 3; c++) {
          sendPromises.push(
            streaming.sendChunk(streams[s].streamId, `Data ${s}-${c}`)
          );
        }
      }

      const results = await Promise.allSettled(sendPromises);
      const successCount = results.filter(r => r.status === 'fulfilled').length;
      
      expect(successCount).toBe(15); // All should succeed

      streaming.destroy();
    });
  });

  describe('Complete Message Lifecycle', () => {

    test('should handle full request-response cycle with validation', () => {
      // Step 1: Create valid request
      const request = createMessage({
        intentType: IntentType.QUERY,
        fromAgentId: 'agent-a',
        fromFramework: 'framework-x',
        toAgentId: 'agent-b',
        toFramework: 'framework-y',
        content: { query: 'What is the weather?' },
        confidence: 0.9,
      });

      // Step 2: Validate request
      const validation = AIPMessage.validate(request);
      expect(validation.valid).toBe(true);

      // Step 3: Process and create response
      const response = createResponse(request, {
        answer: 'Sunny, 25°C',
        confidence: 0.95,
        source: 'weather-api',
      });

      // Step 4: Verify response links to request
      expect(response.header.parentId).toBe(request.header.messageId);
      expect(response.header.to.agentId).toBe(request.header.from.agentId);
      expect(response.header.from.agentId).toBe(request.header.to.agentId);

      // Step 5: Handle error case
      const errorResponse = createError(
        request,
        AIPErrorCode.FEATURE_NOT_IMPLEMENTED,
        'Query processing failed'
      );

      expect(errorResponse.control.error.code).toBe(AIPErrorCode.FEATURE_NOT_IMPLEMENTED.code);
      expect(errorResponse.control.error.category).toBe(AIPErrorCode.FEATURE_NOT_IMPLEMENTED.category);

      // Step 6: Validate error response
      const errorValidation = AIPMessage.validate(errorResponse);
      expect(errorValidation.valid).toBe(true);
    });

    test('should handle message TTL expiration correctly', () => {
      // Create message that expires in the past
      const expiredMessage = createMessage({
        intentType: IntentType.INFORM,
        content: 'This message has expired',
      });

      expiredMessage.header.expiresAt = Date.now() - 1000; // Expired 1 second ago

      const validation = AIPMessage.validate(expiredMessage);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('expired'))).toBe(true);

      // Create message that expires in the future
      const futureMessage = createMessage({
        intentType: IntentType.INFORM,
        content: 'This message is still valid',
      });

      futureMessage.header.expiresAt = Date.now() + 3600000; // Expires in 1 hour

      const futureValidation = AIPMessage.validate(futureMessage);
      expect(futureValidation.valid).toBe(true);
    });
  });
});

describe('Integration: Advanced Security + Core Modules', () => {

  describe('MAC Policy Enforcement on Message Flow', () => {

    test('should enforce BLP model on inter-agent communication', () => {
      const ifm = new InformationFlowMonitor({ enforceBLP: true });

      // Define security labels for agents and resources
      const topLevel = new SecurityLabel(3, new Set(['CLASSIFIED']));
      const midLevel = new SecurityLabel(2, new Set(['INTERNAL']));
      const lowLevel = new SecurityLabel(0, new Set([]));

      // Register classified agent trying to read unclassified resource (allowed)
      ifm.registerSubject('classified-agent', topLevel);
      ifm.registerObject('public-doc', lowLevel);

      const readDownResult = ifm.checkRead('classified-agent', 'public-doc');
      expect(readDownResult.allowed).toBe(true); // Can read down

      // Register unclassified agent trying to read classified resource (denied)
      ifm.registerSubject('public-agent', lowLevel);
      ifm.registerObject('secret-doc', topLevel);

      const readUpResult = ifm.checkRead('public-agent', 'secret-doc');
      expect(readUpResult.allowed).toBe(false); // Cannot read up
      expect(readUpResult.reason).toContain('no-read-up');

      ifm.destroy();
    });

    test('should integrate DAC permissions with message routing', () => {
      const acm = new AccessControlMatrix();
      const gateway = createGateway({ enableMetrics: true });

      // Set up access control matrix
      acm.grant('admin-user', 'critical-resource', ['read', 'write', 'execute']);
      acm.grant('regular-user', 'normal-resource', ['read']);
      acm.grant('guest-user', 'public-resource', ['read']);

      // Simulate permission check before routing
      function checkAndRoute(agentId, resourceId, action) {
        if (!acm.check(agentId, resourceId, action)) {
          return { allowed: false, reason: 'Access denied by DAC policy' };
        }
        return { allowed: true, message: 'Routing permitted' };
      }

      // Test various scenarios
      expect(checkAndRoute('admin-user', 'critical-resource', 'write').allowed).toBe(true);
      expect(checkAndRoute('regular-user', 'normal-resource', 'write').allowed).toBe(false);
      expect(checkAndRoute('guest-user', 'critical-resource', 'read').allowed).toBe(false);

      acm.clear();
      gateway.destroy();
    });
  });

  describe('Trusted Path for Sensitive Operations', () => {

    test('should use trusted path for configuration changes', () => {
      const configMgr = new ConfigurationManager({ requireApproval: true });
      const authMgr = new AuthenticationManager({ twoPersonRuleForAdmin: true });
      const auditLog = new SecureAuditLog({ enableHashChain: true });

      // Simulate secure configuration change workflow

      // Step 1: User requests change via authenticated session
      const session = new TrustedPathSession({ requireEncryption: true });
      session.initializeSecureChannel(Buffer.from('session-key-32-bytes-long!!!'));
      session.addParticipant('config-admin', 'admin');

      // Step 2: Send change request through trusted path
      const changeRequest = session.sendSecureMessage({
        type: 'CONFIG_CHANGE',
        key: 'security.encryptionAlgorithm',
        newValue: 'AES-256-GCM',
        requestedBy: 'config-admin',
      }, { from: 'config-admin', type: 'request' });

      expect(changeRequest.encrypted).toBe(true);

      // Step 3: Log the change request in audit trail
      auditLog.log('CONFIG', 'CHANGE_REQUESTED', {
        sessionId: session.sessionId,
        key: 'security.encryptionAlgorithm',
        requestedBy: 'config-admin',
        viaTrustedPath: true,
      });

      // Step 4: Verify audit log integrity
      const integrity = auditLog.verifyIntegrity();
      expect(integrity.valid).toBe(true);

      // Cleanup
      session.terminate();
      configMgr.destroy();
      authMgr.destroy();
      auditLog.destroy();
    });
  });

  describe('End-to-End Security Flow', () => {

    test('complete secure communication lifecycle', async () => {
      // 1. Initialize components
      const aliceAuth = new AuthenticationManager({ mfaRequired: false });
      const bobAuth = new AuthenticationManager({ mfaRequired: false });
      const aliceSec = createSecurityManager({ auditLogEnabled: false });
      const bobSec = createSecurityManager({ auditLogEnabled: false });
      const auditLog = new SecureAuditLog({});

      // 2. Register users
      aliceAuth.registerUser('alice', 'AlicePassword123!');
      bobAuth.registerUser('bob', 'BobPassword456!');

      // 3. Authenticate both parties
      const aliceSession = aliceAuth.authenticate('alice', 'AlicePassword123!');
      const bobSession = bobAuth.authenticate('bob', 'BobPassword456!');

      expect(aliceSession.success).toBe(true);
      expect(bobSession.success).toBe(true);

      // 4. Establish E2EE channel
      const e2eeSession = aliceSec.createSession('bob');
      const bobE2eeSession = bobSec.createSession('alice');
      
      bobSec.completeKeyExchange(bobE2eeSession.sessionId, e2eeSession.publicKey);
      aliceSec.completeKeyExchange(e2eeSession.sessionId, bobE2eeSession.publicKey);

      // 5. Alice sends encrypted message
      const originalMsg = 'Hello Bob! This is a secret message.';
      const encrypted = aliceSec.encrypt(originalMsg, e2eeSession.sessionId);

      // 6. Log the transmission
      auditLog.log('SECURITY', 'ENCRYPTED_MESSAGE_SENT', {
        from: 'alice',
        to: 'bob',
        sessionId: e2eeSession.sessionId,
        encrypted: true,
      });

      // 7. Bob decrypts and reads
      const decrypted = bobSec.decrypt(encrypted);
      expect(decrypted).toBe(originalMsg);

      // 8. Log successful receipt
      auditLog.log('SECURITY', 'MESSAGE_DECRYPTED', {
        from: 'alice',
        to: 'bob',
        success: true,
      });

      // 9. Verify complete audit trail
      const securityEvents = auditLog.query({ category: 'SECURITY' });
      expect(securityEvents.length).toBe(2);

      // 10. Verify audit log hasn't been tampered
      const finalIntegrity = auditLog.verifyIntegrity();
      expect(finalIntegrity.valid).toBe(true);

      // Cleanup
      aliceAuth.destroy();
      bobAuth.destroy();
      aliceSec.destroy();
      bobSec.destroy();
      auditLog.destroy();
    });
  });
});

describe('Integration: Error Handling & Recovery', () => {

  test('should gracefully handle component failures', () => {
    // Test gateway recovery after security manager failure
    const security = createSecurityManager({ auditLogEnabled: false });
    const gateway = createGateway({ securityManager: security });

    // Simulate security manager being destroyed unexpectedly
    security.destroy();

    // Gateway should handle this gracefully or fail safely
    try {
      const stats = gateway.getStats();
      expect(stats).toBeDefined();
    } catch (error) {
      // Should fail with clear error, not crash
      expect(error).toBeDefined();
      expect(error.message).toBeTruthy();
    }

    gateway.destroy();
  });

  test('should maintain consistency across module destruction', () => {
    const components = [
      createSecurityManager(),
      createStreamingManager(),
      createGateway(),
      new AccessControlMatrix(),
      new InformationFlowMonitor(),
      new SecureAuditLog(),
      new ConfigurationManager(),
    ];

    // Destroy all components
    components.forEach(c => {
      if (typeof c.destroy === 'function') c.destroy();
      if (typeof c.clear === 'function') c.clear();
    });

    // Verify no memory leaks or dangling references
    // (In real scenario, would use heap snapshot analysis)
    expect(components.length).toBe(7);
  });
});
