// Type definitions for @aip-protocol/core
// Version: 1.0.0

export interface AIPHeader {
  messageId: string;
  conversationId: string;
  parentId: string | null;
  timestamp: number;
  expiresAt: number | null;

  from: AIPIdentity;
  to: AIPRecipient;

  protocolVersion: string;
  messageType: AIPMessageType;

  security: AIPSecurityInfo;
  metadata: AIPMetadata;
}

export interface AIPIdentity {
  agentId: string;
  framework: string;
  orgId: string;
  instanceId: string;
}

export interface AIPRecipient {
  agentId: string;
  framework: string;
}

export type AIPMessageType = 'request' | 'response' | 'event' | 'error' | 'stream_chunk' | 'stream_start' | 'stream_end';

export interface AIPSecurityInfo {
  signed: boolean;
  encrypted: boolean;
  signature: string | null;
  integrity?: AIPIntegrityInfo | null;
  authentication?: AIPAuthenticationInfo | null;
}

export interface AIPIntegrityInfo {
  algorithm: string;
  signature: string;
  signedFields: string[];
  timestamp: number;
  nonce: string;
}

export interface AIPAuthenticationInfo {
  token: string;
  scheme: string;
  issuer: string;
  expiresAt: number;
}

export interface AIPMetadata {
  priority: 'low' | 'normal' | 'high' | 'critical';
  requiresAck: boolean;
  correlationId: string;
  traceId: string;
}

export interface AIPIntent {
  type: IntentTypeValue;
  confidence: number;
  naturalLanguage: string;
  structured: Record<string, unknown>;
}

export interface AIPContentItem {
  type: 'text' | 'image' | 'audio' | 'video' | 'file' | 'structured_data';
  mimeType: string;
  body: string | object | null;
  format?: string | null;
  schema?: string;
  reference?: string;
  name?: string;
  size?: number;
  hash?: string;
}

export interface AIPContext {
  summary: string;
  sharedState: Record<string, unknown>;
  references: AIPReference[];
}

export interface AIPReference {
  uri: string;
  relevance?: number;
  metadata?: Record<string, unknown>;
}

export interface AIPCapability {
  id: string;
  name: string;
  description?: string;
  version?: string;
  deprecation?: string | null;
  experimental?: boolean;
  since?: string;
  inputSchema?: unknown;
  outputSchema?: unknown;
}

export interface AIPCapabilities {
  offered: AIPCapability[];
  requested: Array<AIPCapability & { required?: boolean }>;
}

export interface AIPPayload {
  intent: AIPIntent;
  content: AIPContentItem[];
  context: AIPContext;
  capabilities: AIPCapabilities;
}

export interface AIPControlStatus {
  status: 'sent' | 'delivered' | 'processed' | 'failed' | 'streaming';
  error: AIPErrorInfo | null;
  streaming: AIPStreamingState;
  ack: AIPAckState;
}

export interface AIPStreamingState {
  enabled: boolean;
  chunkCount: number;
  totalChunks: number | null;
}

export interface AIPAckState {
  required: boolean;
  receivedAt: number | null;
  processedAt: number | null;
}

export interface AIPErrorInfo {
  code: number;
  category: string;
  message: string;
  details: AIPErrorDetails;
}

export interface AIPErrorDetails {
  location: ErrorLocation;
  retry: RetryInfo;
  userMessage: Record<string, string>;
  causeChain: unknown[];
  timestamp: number;
  requestId?: string | null;
  correlationId?: string | null;
  [key: string]: unknown;
}

export interface ErrorLocation {
  component: string;
  framework?: string;
  operation: string;
}

export interface RetryInfo {
  retryable: boolean;
  retryAfter: number | null;
  maxRetries: number;
  strategy?: string;
}

export interface AIPMessage {
  header: AIPHeader;
  payload: AIPPayload;
  control: AIPControlStatus;
}

export type IntentTypeValue =
  | 'inform'
  | 'query'
  | 'command'
  | 'commit'
  | 'reject'
  | 'clarify'
  | 'delegate'
  | 'accept_task'
  | 'progress'
  | 'submit_result'
  | 'request_help'
  | 'provide_help'
  | 'argue'
  | 'challenge'
  | 'agree'
  | 'synthesize'
  | 'vote'
  | 'handoff'
  | 'request_takeover'
  | 'abort'
  | 'suspend'
  | 'resume'
  | 'heartbeat'
  | 'discover'
  | 'register'
  | 'error';

export type RoleTypeValue =
  | 'system'
  | 'user'
  | 'assistant'
  | 'agent'
  | 'coordinator'
  | 'worker'
  | 'reviewer'
  | 'expert'
  | 'delegator'
  | 'observer'
  | 'mediator'
  | 'arbitrator';

export interface CreateMessageOptions {
  intentType: IntentTypeValue;
  fromAgentId?: string;
  fromFramework?: string;
  toAgentId?: string;
  toFramework?: string;
  content: string | object | AIPContentItem[];
  context?: Partial<AIPContext>;
  capabilities?: Partial<AIPCapabilities>;
  security?: Partial<AIPSecurityInfo>;
  conversationId?: string;
  parentId?: string | null;
  confidence?: number;
  naturalLanguage?: string;
  structured?: Record<string, unknown>;
  metadata?: Partial<AIPMetadata>;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface GatewayOptions {
  enableValidation?: boolean;
  enableMetrics?: boolean;
  enableTracing?: boolean;
  defaultMessageTTL?: number;
  maxMessageSize?: number;
  retryPolicy?: {
    maxRetries?: number;
    backoffBase?: number;
    maxBackoff?: number;
  };
  securityManager?: AIPSecurityManager;
}

export interface SecurityOptions {
  algorithm?: 'ED25519' | 'RSA';
  hashAlgorithm?: string;
  encryptionAlgorithm?: string;
  keyExchangeAlgorithm?: string;
  jwtAlgorithm?: string;
  jwtExpiry?: number;
  tokenRefreshBuffer?: number;
  auditLogEnabled?: boolean;
  maxAuditLogEntries?: number;
  auditRetentionDays?: number;
  auditCleanupInterval?: number;
  authorizationPolicies?: AuthorizationPolicy[];
}

export interface AuthorizationPolicy {
  name: string;
  roles?: string[];
  resources?: string[];
  actions?: string[];
  conditions?: Record<string, unknown>;
}

export interface KeyPairInfo {
  keyId: string;
  publicKey: string;
  privateKey: string;
  createdAt: number;
  algorithm: string;
}

export interface SessionInfo {
  sessionId: string;
  targetAgentId: string;
  publicKey: string;
  privateKey: string;
  createdAt: number;
  establishedAt?: number;
  sharedKey?: Buffer;
}

export interface EncryptedData {
  encryptedData: string;
  iv: string;
  authTag: string;
  algorithm: string;
  sessionId: string;
}

export interface StreamingOptions {
  maxStreams?: number;
  maxStreamDuration?: number;
  maxChunkSize?: number;
  heartbeatInterval?: number;
  defaultWindowSize?: number;
  idleTimeout?: number;
  compressionEnabled?: boolean;
}

export interface StreamSessionOptions {
  streamId?: string;
  parentId?: string | null;
  mode?: 'server_streaming' | 'client_streaming' | 'bidi';
  contentType?: string;
  compression?: boolean;
  timeouts?: {
    chunkInterval?: number | null;
    idle?: number;
    total?: number;
  };
  backpressure?: {
    windowSize?: number;
    ackRequired?: boolean;
    lastAckedSequence?: number;
  };
  metadata?: Record<string, unknown>;
  createdBy?: string;
  targetAgent?: string;
  correlationId?: string;
}

export interface StreamChunkOptions {
  streamId: string;
  sequenceNumber: number;
  timestamp: number;
  type?: 'data' | 'heartbeat' | 'error' | 'control';
  data?: string | null;
  length?: number;
  encoding?: string;
  isFinal?: boolean;
  isFirst?: boolean;
  metadata?: Record<string, unknown>;
}

export interface AgentConfig {
  id: string;
  name?: string;
  framework: string;
  endpoint?: { url: string; [key: string]: unknown };
  nativeCapabilities?: unknown[];
  orgId?: string;
  metadata?: Record<string, unknown>;
}

export interface SendOptions {
  sourceFramework?: string;
  to?: { agentId: string; framework?: string };
  expectReply?: boolean;
  timeout?: number;
  responseFormat?: 'aip' | 'native';
  conversationId?: string;
  priority?: AIPMetadata['priority'];
}

export interface BroadcastResult {
  total: number;
  successful: number;
  failed: number;
  results: Array<{
    recipient: string;
    status: 'fulfilled' | 'rejected';
    value: unknown;
  }>;
}

export interface GatewayStats {
  messagesAttempted: number;
  messagesSucceeded: number;
  messagesFailed: number;
  totalDuration: number;
  errors: Record<string, number>;
  byIntent: Record<string, number>;
  byFramework: Record<string, number>;
  successRate: string;
  averageDuration: number;
  activeStreams?: number;
  registeredAdapters?: number;
  registeredAgents?: number;
  activeRoutes?: number;
}

export interface AdapterInfo {
  frameworkName: string;
  frameworkVersion: string;
  adapterVersion: string;
  supportedFeatures: string[];
  limitations: string[];
}

export interface NativeMessage {
  [key: string]: unknown;
}

export interface ConversionContext {
  messageId?: string;
  conversationId?: string;
  agentId?: string;
  orgId?: string;
  instanceId?: string;
  to?: AIPRecipient;
  security?: AIPSecurityInfo;
  priority?: AIPMetadata['priority'];
  correlationId?: string;
  traceId?: string;
  sharedState?: Record<string, unknown>;
  references?: AIPReference[];
  negotiation?: NegotiationResult;
  targetAgent?: unknown;
}

export interface NegotiationResult {
  commonFeatures: string[];
  sourceLimitations: string[];
  targetLimitations: string[];
  recommendedFormat: string;
}

export interface HandoffResult {
  success: boolean;
  method: string;
  transferredContext?: unknown;
  newConversationId?: string;
}

// ========== Advanced Security Model Types ==========

export type SecurityLevel = 0 | 1 | 2 | 3;

export const SecurityLevels: {
  readonly UNCLASSIFIED: 0;
  readonly CONFIDENTIAL: 1;
  readonly SECRET: 2;
  readonly TOP_SECRET: 3;
};

export interface ISecurityLabel {
  level: SecurityLevel;
  categories: Set<string>;
  created: number;
  id: string;
  
  dominates(other: ISecurityLabel): boolean;
  equals(other: ISecurityLabel): boolean;
  isDisjoint(other: ISecurityLabel): boolean;
  toJSON(): object;
}

export interface IAccessControlMatrix {
  grant(subjectId: string, objectId: string, permissions: string[]): void;
  revoke(subjectId: string, objectId: string, permissions?: string[]): boolean;
  check(subjectId: string, objectId: string, permission: string): boolean;
  getCapabilities(subjectId: string): Map<string, Set<string>>;
  getACL(objectId: string): Map<string, Set<string>>;
  clear(): void;
  exportAudit(): Array<{
    subjectId: string;
    objectId: string;
    permissions: string[];
    timestamp: number;
  }>;
}

export interface IInformationFlowMonitor {
  registerSubject(subjectId: string, label: ISecurityLabel): void;
  registerObject(objectId: string, label: ISecurityLabel): void;
  checkRead(subjectId: string, objectId: string): { allowed: boolean; reason?: string };
  checkWrite(subjectId: string, objectId: string): { allowed: boolean; reason?: string };
  getViolations(filter?: {
    type?: string;
    subjectId?: string;
    since?: number;
  }): Array<{
    type: string;
    rule: string;
    subjectId: string;
    subjectLevel: number;
    objectId: string;
    objectLevel: number;
    timestamp: number;
  }>;
  getFlowHistory(limit?: number): Array<object>;
  destroy(): void;
  getStatistics(): {
    totalFlows: number;
    totalViolations: number;
    readViolations: number;
    writeViolations: number;
    activeSubjects: number;
    activeObjects: number;
    blpEnforced: boolean;
    bibaEnforced: boolean;
  };
}

export interface ICovertChannelDetector {
  recordTiming(operationId: string, startTime: number): void;
  recordStorageState(resourceId: string, state: unknown): void;
  getDetectedChannels(): Array<{
    type: 'TIMING_CHANNEL' | 'STORAGE_CHANNEL';
    resourceId?: string;
    operationId?: string;
    detectedAt: number;
    severity: 'HIGH' | 'MEDIUM' | 'LOW';
    bandwidthEstimate: string;
    details: Record<string, unknown>;
  }>;
  getStatistics(): {
    timingOperationsAnalyzed: number;
    storageResourcesMonitored: number;
    channelsDetected: number;
    timingChannels: number;
    storageChannels: number;
    highSeverityChannels: number;
  };
  destroy(): void;
}

export interface ITrustedPathSessionOptions {
  sessionTimeout?: number;
  maxInactivity?: number;
  maxParticipants?: number;
  requireEncryption?: boolean;
}

export interface ITrustedPathSession {
  readonly sessionId: string;
  readonly state: 'initialized' | 'active' | 'locked' | 'terminated';
  
  initializeSecureChannel(keyMaterial: Buffer): boolean;
  addParticipant(participantId: string, role?: string, securityLabel?: ISecurityLabel): void;
  sendSecureMessage(message: unknown, options?: {
    from?: string;
    to?: string;
    type?: string;
  }): object;
  receiveSecureMessage(encryptedPackage: object): object;
  lock(): void;
  unlock(participantId: string, credential: string): void;
  terminate(reason?: string): void;
  getInfo(): {
    sessionId: string;
    state: string;
    createdAt: number;
    lastActivityAt: number;
    participantsCount: number;
    messagesSent: number;
    messagesReceived: number;
    encrypted: boolean;
    auditLogSize: number;
  };
  getAuditLog(): Array<object>;
}

export interface IAuthenticationManagerOptions {
  maxFailedAttempts?: number;
  lockoutDuration?: number;
  mfaRequired?: boolean;
  twoPersonRuleForAdmin?: boolean;
  passwordMinLength?: number;
  passwordHistorySize?: number;
  sessionTimeout?: number;
}

export interface IAuthenticationManager {
  registerUser(userId: string, password: string, factors?: {
    totpSecret?: string;
    hardwareToken?: string;
    biometricTemplate?: string;
  }): void;
  authenticate(userId: string, password: string, mfaFactors?: {
    totpCode?: string;
  }): {
    success: boolean;
    session?: ITrustedPathSession;
    reason?: string;
  };
  requestDualAuthentication(initiatorId: string, operation: string, details?: object): string | null;
  approveDualAuthentication(operationId: string, approverId: string): { approved: boolean; reason?: string };
  terminateSession(sessionId: string): void;
  getStatistics(): {
    registeredUsers: number;
    activeSessions: number;
    pendingDualAuthOperations: number;
    lockedAccounts: number;
    totalAuditEntries: number;
  };
  getAuditLog(limit?: number): Array<object>;
  destroy(): void;
}

export interface ISecureAuditLogOptions {
  maxEntries?: number;
  enableHashChain?: boolean;
  enableSigning?: boolean;
  signingKey?: string | Buffer;
}

export interface IAuditEntry {
  id: string;
  timestamp: number;
  category: string;
  action: string;
  details: Record<string, unknown>;
  sequenceNumber: number;
  hash?: string;
  previousHash?: string;
  signature?: string;
}

export interface ISecureAuditLog {
  log(category: string, action: string, details?: Record<string, unknown>): IAuditEntry;
  query(filter?: {
    category?: string | string[];
    action?: string | string[];
    subjectId?: string;
    since?: number;
    until?: number;
    orderBy?: string;
    order?: 'desc' | 'asc';
    limit?: number;
    offset?: number;
  }): IAuditEntry[];
  verifyIntegrity(): {
    valid: boolean;
    totalEntries: number;
    verifiedEntries: number;
    issues: Array<{
      index: number;
      issue: string;
      expected?: string;
      actual?: string;
      entryId?: string;
    }>;
  };
  export(options?: object): {
    version: string;
    exportedAt: number;
    totalEntries: number;
    exportedEntries: number;
    integrityHash: string;
    entries: IAuditEntry[];
  };
  getStatistics(): {
    totalEntries: number;
    categories: number;
    actions: number;
    subjects: number;
    lastEntryTimestamp: number | null;
    firstEntryTimestamp: number | null;
    integrityVerified: boolean;
  };
  destroy(): void;
}

export interface IConfigurationManagerOptions {
  requireApproval?: boolean;
  approvalRequiredFor?: string[];
  maxVersions?: number;
  autoBackup?: boolean;
}

export interface IConfigurationChangeRequest {
  changeId: string;
  key: string;
  currentValue: unknown;
  requestedValue: unknown;
  metadata: {
    requestedBy: string;
    reason: string;
    impactAnalysis: string;
    priority: string;
    createdAt: number;
  };
  status: 'pending_approval' | 'approved' | 'rejected' | 'expired';
  approvedBy: string | null;
  approvedAt: number | null;
}

export interface IConfigurationManager {
  get(key?: string): unknown;
  requestChange(key: string, newValue: unknown, metadata?: {
    requestedBy?: string;
    reason?: string;
    impactAnalysis?: string;
    priority?: string;
  }): IConfigurationChangeRequest;
  approveChange(changeId: string, approverId: string): { success: boolean; reason?: string };
  rejectChange(changeId: string, rejectorId: string, reason?: string): boolean;
  rollback(targetVersion: number, rolledBackBy: string): { success: boolean; reason?: string };
  validateIntegrity(): { valid: boolean; issues: Array<{ type: string; expected: string; actual: string; message: string }> };
  getVersionHistory(limit?: number): Array<{
    version: number;
    timestamp: number;
    changeId: string;
    changedBy: string;
    checksum: string;
  }>;
  getPendingChanges(): IConfigurationChangeRequest[];
  getStatistics(): {
    currentVersion: number;
    totalVersions: number;
    pendingChanges: number;
    configKeys: number;
    auditStats: ReturnType<ISecureAuditLog['getStatistics']>;
  };
  exportFullBackup(): object;
  destroy(): void;
}
