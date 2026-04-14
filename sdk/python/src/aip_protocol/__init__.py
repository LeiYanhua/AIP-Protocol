"""
AIP Protocol - Python SDK
==========================

The Universal Language for Agent Communication.

This is the official Python implementation of the AIP (Agent Interoperability Protocol),
providing seamless cross-framework collaboration between LangChain, CrewAI, AutoGen, and more.

Version: 1.0.0
License: Dual License (MIT for individuals / Commercial for organizations)
"""

__version__ = "1.0.0"
__author__ = "AIP Protocol Team"
__email__ = "381288868@qq.com"

from aip_protocol.protocol import (
    AIPMessage,
    IntentType,
    RoleType,
    ContentBlock,
    ContentType,
    AgentIdentity,
    create_message,
)

from aip_protocol.gateway import (
    AIPGateway,
    GatewayConfig,
    create_gateway,
)

from aip_protocol.security import (
    AIPSecurityManager,
    SecurityConfig,
    SignatureAlgorithm,
)

from aip_protocol.streaming import (
    StreamSession,
    StreamMode,
)

from aip_protocol.errors import (
    AIPError,
    ValidationError,
    AuthenticationError,
    AuthorizationError,
    TransportError,
    ProtocolError,
    GatewayError,
    StreamingError,
    SecurityError,
    SystemError,
    ErrorCode,
)

__all__ = [
    # Version info
    "__version__",
    # Protocol
    "AIPMessage",
    "IntentType",
    "RoleType",
    "ContentBlock",
    "ContentType",
    "AgentIdentity",
    "create_message",
    # Gateway
    "AIPGateway",
    "GatewayConfig",
    "create_gateway",
    # Security
    "AIPSecurityManager",
    "SecurityConfig",
    "SignatureAlgorithm",
    # Streaming
    "StreamSession",
    "StreamMode",
    # Errors
    "AIPError",
    "ValidationError",
    "AuthenticationError",
    "AuthorizationError",
    "TransportError",
    "ProtocolError",
    "GatewayError",
    "StreamingError",
    "SecurityError",
    "SystemError",
    "ErrorCode",
]
