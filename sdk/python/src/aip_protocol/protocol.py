"""
AIP Protocol Core Types and Message Format
==========================================

This module defines the core data structures for AIP messages,
including intent types, role types, and the message format itself.

All types are implemented using Pydantic v2 for validation and serialization.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional, Union

from pydantic import BaseModel, Field, field_validator


class IntentType(str, Enum):
    """
    AIP Intent Type Enumeration
    
    Defines 28 standard interaction patterns between agents.
    Each intent represents a specific communication purpose.
    
    Categories:
    - Informational: INFORM, QUERY, NOTIFY, DISCOVERY
    - Action-oriented: REQUEST, COMMAND, DELEGATE, ESCALATE
    - Response: RESPOND, ACKNOWLEDGE, REJECT, APPROVE, DENY
    - Negotiation: NEGOTIATE, PROPOSE, COMMIT
    - Lifecycle: SUBSCRIBE, UNSUBSCRIBE, PUBLISH, HANDSHAKE, GOODBYE
    - Control: CANCEL, COMPLETE, FAIL, PROGRESS, STATUS_REQUEST
    - Error: ERROR
    - System: HEARTBEAT, REDIRECT
    """

    # Informational Intents (4)
    INFORM = "INFORM"
    QUERY = "QUERY"
    NOTIFY = "NOTIFY"
    DISCOVERY = "DISCOVERY"

    # Action Intents (4)
    REQUEST = "REQUEST"
    COMMAND = "COMMAND"
    DELEGATE = "DELEGATE"
    ESCALATE = "ESCALATE"

    # Response Intents (5)
    RESPOND = "RESPOND"
    ACKNOWLEDGE = "ACKNOWLEDGE"
    REJECT = "REJECT"
    APPROVE = "APPROVE"
    DENY = "DENY"

    # Negotiation Intents (3)
    NEGOTIATE = "NEGOTIATE"
    PROPOSE = "PROPOSE"
    COMMIT = "COMMIT"

    # Lifecycle Intents (5)
    SUBSCRIBE = "SUBSCRIBE"
    UNSUBSCRIBE = "UNSUBSCRIBE"
    PUBLISH = "PUBLISH"
    HANDSHAKE = "HANDSHAKE"
    GOODBYE = "GOODBYE"

    # Control Intents (5)
    CANCEL = "CANCEL"
    COMPLETE = "COMPLETE"
    FAIL = "FAIL"
    PROGRESS = "PROGRESS"
    STATUS_REQUEST = "STATUS_REQUEST"

    # Error & System (2)
    ERROR = "ERROR"
    HEARTBEAT = "HEARTBEAT"
    REDIRECT = "REDIRECT"


class RoleType(str, Enum):
    """
    AIP Role Type Enumeration
    
    Defines 12 standardized agent roles with hierarchy and capabilities.
    
    Hierarchy:
    Level 1 (Strategic): COORDINATOR, SUPERVISOR
    Level 2 (Tactical): MEDIATOR, EXPERT
    Level 3 (Operational): EXECUTOR, WORKER, CLIENT, SERVER, PEER
    Level 4 (Special): OBSERVER, LEARNER, SYSTEM
    """

    # Strategic Roles (2)
    COORDINATOR = "COORDINATOR"      # Orchestrates multi-agent workflows
    SUPERVISOR = "SUPERVISOR"        # Oversees and validates work quality

    # Tactical Roles (2)
    MEDIATOR = "MEDIATOR"            # Resolves conflicts between agents
    EXPERT = "EXPERT"                # Provides domain-specific knowledge

    # Operational Roles (5)
    EXECUTOR = "EXECUTOR"            # Performs tasks as directed
    WORKER = "WORKER"                # Executes sub-tasks in parallel
    CLIENT = "CLIENT"                # Initiates requests
    SERVER = "SERVER"                # Responds to requests
    PEER = "PEER"                    # Equal participant in collaboration

    # Special Roles (3)
    OBSERVER = "OBSERVER"            # Monitors without active participation
    LEARNER = "LEARNER"              # Acquires knowledge from interactions
    SYSTEM = "SYSTEM"                # Infrastructure/metadata agent


class ContentType(str, Enum):
    """Content block type enumeration."""
    TEXT = "text"
    DATA = "data"
    STRUCTURED = "structured"
    IMAGE = "image"
    AUDIO = "audio"
    VIDEO = "video"
    FILE = "file"
    BINARY = "binary"
    REFERENCE = "reference"


class Priority(str, Enum):
    """Message priority levels."""
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    CRITICAL = "critical"


class AgentIdentity(BaseModel):
    """
    Agent Identity Model
    
    Identifies an agent with its unique ID, framework, and capabilities.
    
    Attributes:
        agent_id: Unique identifier for this agent (format: "agent:<name>")
        framework: Framework name (e.g., "langchain", "crewai", "autogen")
        capabilities: List of supported capabilities (optional)
    """
    agent_id: str = Field(..., alias="agentId", min_length=1, max_length=256)
    framework: str = Field(..., min_length=1, max_length=64)
    capabilities: Optional[List[str]] = None

    model_config = {"populate_by_name": True}


class ContentBlock(BaseModel):
    """
    Content Block Model
    
    Represents a single piece of content within a message payload.
    
    Attributes:
        type: Content type (text, image, data, etc.)
        body: The actual content (string, number, object, or array)
        encoding: Character encoding (default: utf-8)
        language: Language tag for text content (optional)
        format: Format specification (e.g., "markdown", "json") (optional)
        metadata: Additional metadata for this block (optional)
    """
    type: ContentType = ContentType.TEXT
    body: Any
    encoding: str = "utf-8"
    language: Optional[str] = None
    format: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class Attachment(BaseModel):
    """
    Attachment Model
    
    Represents a file or binary attachment in a message.
    
    Attributes:
        id: Unique attachment ID
        name: File name
        type: MIME type
        size: File size in bytes
        url: URL to retrieve the file
        hash: Content hash for integrity verification (optional)
        metadata: Additional metadata (optional)
    """
    id: str
    name: str
    type: str  # MIME type
    size: int = Field(..., ge=0)
    url: str
    hash: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class Context(BaseModel):
    """
    Message Context Model
    
    Provides conversation context and state information.
    
    Attributes:
        conversation_id: Unique conversation identifier (optional)
        thread_id: Thread within conversation (optional)
        parent_message_id: Parent message for threading (optional)
        session_data: Session-specific data (optional)
        state_snapshot: Current state snapshot (optional)
    """
    conversation_id: Optional[str] = Field(None, alias="conversationId")
    thread_id: Optional[str] = Field(None, alias="threadId")
    parent_message_id: Optional[str] = Field(None, alias="parentMessageId")
    session_data: Optional[Dict[str, Any]] = Field(None, alias="sessionData")
    state_snapshot: Optional[Dict[str, Any]] = Field(None, alias="stateSnapshot")

    model_config = {"populate_by_name": True}


class StreamingConfig(BaseModel):
    """
    Streaming Configuration Model
    
    Configures streaming behavior for the message.
    
    Attributes:
        enabled: Whether streaming is enabled
        mode: Stream mode (sse, websocket, chunked)
        chunk_size: Size of each chunk in bytes (optional)
        compression: Compression algorithm (optional)
    """
    enabled: bool = False
    mode: str = "sse"  # sse | websocket | chunked
    chunk_size: Optional[int] = Field(None, ge=64, le=65536)
    compression: Optional[str] = None  # gzip | brotli | None


class Signature(BaseModel):
    """
    Signature Block Model
    
    Provides cryptographic signature for message integrity and authentication.
    
    Attributes:
        algorithm: Signing algorithm (EdDSA, ES256, RS256, etc.)
        value: Base64URL-encoded signature value
        key_id: Identifier of the signing key (optional)
        timestamp: When the signature was created (optional)
        nonce: Random nonce for replay protection (optional)
        certificate_chain: X.509 certificate chain (optional)
    """
    algorithm: str
    value: str
    key_id: Optional[str] = Field(None, alias="keyId")
    timestamp: Optional[int] = None
    nonce: Optional[str] = None
    certificate_chain: Optional[List[str]] = Field(None, alias="certificateChain")

    model_config = {"populate_by_name": True}


class AIPMessage(BaseModel):
    """
    AIP Message Model (Core Protocol Definition)
    
    This is the universal message format for agent interoperability.
    All agents MUST use this format when communicating via AIP.
    
    Structure:
    ┌─────────────────────────────────────────────┐
    │              ENVELOPE                       │
    │  version | messageId | timestamp | source   │
    │  destination | intentType | role | ...       │
    ├─────────────────────────────────────────────┤
    │              PAYLOAD                        │
    │  content[] | context | attachments | stream  │
    ├─────────────────────────────────────────────┤
    │           SIGNATURE (optional)               │
    │  algorithm | value | keyId | ...             │
    └─────────────────────────────────────────────┘
    
    Attributes:
        version: Protocol version string (e.g., "1.0.0")
        message_id: Unique message identifier (UUID v4)
        timestamp: Unix timestamp in milliseconds
        source: Sender's agent identity
        destination: Recipient's agent identity
        intent_type: Purpose of this message (26 types)
        role: Sender's role in this interaction (12 types)
        priority: Message processing priority
        correlation_id: For request-response pairing (optional)
        reply_to: Original message ID being replied to (optional)
        ttl: Time-to-live in seconds (default: 3600)
        metadata: Custom metadata key-value pairs (optional)
        content: List of content blocks
        context: Conversation context (optional)
        attachments: List of file attachments (optional)
        streaming: Streaming configuration (optional)
        signature: Cryptographic signature (optional)
    
    Example:
        >>> msg = create_message(
        ...     intent_type=IntentType.QUERY,
        ...     content="Analyze this document",
        ...     source=AgentIdentity(agentId="agent:a", framework="langchain"),
        ...     destination=AgentIdentity(agentId="agent:b", framework="crewai"),
        ... )
        >>> print(msg.message_id)
        msg_abc123...
    """
    # === ENVELOPE (Required) ===
    version: str = "1.0.0"
    message_id: str = Field(default_factory=lambda: f"msg_{uuid.uuid4().hex[:12]}", alias="messageId")
    timestamp: int = Field(default_factory=lambda: int(datetime.now(timezone.utc).timestamp() * 1000))
    source: AgentIdentity
    destination: AgentIdentity
    intent_type: IntentType = Field(..., alias="intentType")
    role: RoleType = RoleType.PEER

    # === ENVELOPE (Optional) ===
    priority: Priority = Priority.NORMAL
    correlation_id: Optional[str] = Field(None, alias="correlationId")
    reply_to: Optional[str] = Field(None, alias="replyTo")
    ttl: int = Field(default=3600, ge=0, le=86400)
    metadata: Optional[Dict[str, Any]] = None

    # === PAYLOAD ===
    content: List[ContentBlock] = Field(default_factory=list)
    context: Optional[Context] = None
    attachments: Optional[List[Attachment]] = None
    streaming: Optional[StreamingConfig] = None

    # === SIGNATURE (Optional) ===
    signature: Optional[Signature] = None

    model_config = {
        "populate_by_name": True,
        "json_schema_extra": {
            "examples": [
                {
                    "version": "1.0.0",
                    "messageId": "msg_abc123def456",
                    "timestamp": 1700000000000,
                    "source": {
                        "agentId": "agent:analyzer",
                        "framework": "langchain",
                        "capabilities": ["tool-use", "code-execution"]
                    },
                    "destination": {
                        "agentId": "agent:writer",
                        "framework": "crewai"
                    },
                    "intentType": "QUERY",
                    "role": "COORDINATOR",
                    "priority": "normal",
                    "content": [
                        {
                            "type": "text",
                            "body": "Please analyze the attached document",
                            "language": "en",
                            "format": "plain-text"
                        }
                    ],
                    "context": {
                        "conversationId": "conv_123",
                        "threadId": "thread_456"
                    }
                }
            ]
        }
    }

    @field_validator("content", mode="before")
    @classmethod
    def validate_content(cls, v):
        """Convert single content block to list."""
        if isinstance(v, dict) or isinstance(v, str):
            return [v]
        return v

    def model_post_init(self, __context: Any) -> None:
        """Post-initialization validation."""
        if not self.content:
            self.content = [ContentBlock(type=ContentType.TEXT, body="")]

    def to_dict(self) -> Dict[str, Any]:
        """Serialize message to dictionary."""
        return self.model_dump(by_alias=True)

    def to_json(self, **kwargs) -> str:
        """Serialize message to JSON string."""
        return self.model_dump_json(by_alias=True, **kwargs)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "AIPMessage":
        """Deserialize message from dictionary."""
        return cls.model_validate(data)

    @classmethod
    def from_json(cls, json_str: str) -> "AIPMessage":
        """Deserialize message from JSON string."""
        return cls.model_validate_json(json_str)

    def copy_with(self, **changes) -> "AIPMessage":
        """Create a copy with modifications (useful for replies)."""
        return self.model_copy(update=changes)


def create_message(
    intent_type: Union[IntentType, str],
    content: Union[str, Dict[str, Any], ContentBlock, List[ContentBlock]],
    *,
    source: Optional[AgentIdentity] = None,
    destination: Optional[AgentIdentity] = None,
    role: RoleType = RoleType.PEER,
    priority: Priority = Priority.NORMAL,
    **kwargs
) -> AIPMessage:
    """
    Factory function to create AIP messages conveniently.
    
    Args:
        intent_type: The purpose/type of this message
        content: Message content (string, dict, ContentBlock, or list)
        source: Sender's identity (auto-generated if not provided)
        destination: Recipient's identity (required for sending)
        role: Sender's role in this interaction
        priority: Processing priority level
        **kwargs: Additional message fields
    
    Returns:
        A fully constructed AIPMessage instance
    
    Example:
        >>> from aip_protocol import create_message, IntentType, AgentIdentity
        >>> 
        >>> msg = create_message(
        ...     intent_type=IntentType.INFORM,
        ...     content="Hello from Python!",
        ...     source=AgentIdentity(agentId="agent:py", framework="custom"),
        ...     destination=AgentIdentity(agentId="agent:js", framework="aip-js"),
        ... )
        >>> print(msg.to_json())
    """
    if isinstance(intent_type, str):
        intent_type = IntentType(intent_type.upper())

    if isinstance(content, str):
        content_blocks = [ContentBlock(type=ContentType.TEXT, body=content)]
    elif isinstance(content, dict):
        content_blocks = [ContentBlock(**content)]
    elif isinstance(content, ContentBlock):
        content_blocks = [content]
    elif isinstance(content, list):
        content_blocks = content
    else:
        raise ValueError(f"Unsupported content type: {type(content)}")

    if source is None:
        source = AgentIdentity(
            agentId=f"agent:unknown_{uuid.uuid4().hex[:8]}",
            framework="unknown"
        )

    if destination is None:
        destination = AgentIdentity(
            agentId=f"agent:unknown_{uuid.uuid4().hex[:8]}",
            framework="unknown"
        )

    return AIPMessage(
        intent_type=intent_type,
        content=content_blocks,
        source=source,
        destination=destination,
        role=role,
        priority=priority,
        **kwargs
    )


__all__ = [
    "IntentType",
    "RoleType",
    "ContentType",
    "Priority",
    "AgentIdentity",
    "ContentBlock",
    "Attachment",
    "Context",
    "StreamingConfig",
    "Signature",
    "AIPMessage",
    "create_message",
]
