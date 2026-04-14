"""
AIP Protocol Error Types
========================

Defines the standardized error hierarchy for AIP protocol operations.
All errors inherit from AIPError base class.
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, Optional


class ErrorCode(int, Enum):
    """
    AIP Error Code Enumeration
    
    Organized into 9 categories with specific error codes:
    
    Category 1000-1999: Protocol Errors
    Category 2000-2999: Routing Errors
    Category 3000-3999: Security Errors
    Category 4000-4999: Capability Errors
    Category 5000-5999: Timeout Errors
    Category 6000-6999: Rate Limit Errors
    Category 7000-7999: Adapter Errors
    Category 8000-8999: Streaming Errors
    Category 9000-9999: Business Errors
    """

    # === PROTOCOL (1000-1999) ===
    INVALID_MESSAGE_FORMAT = 1001
    VERSION_INCOMPATIBLE = 1002
    MESSAGE_TOO_LARGE = 1003
    EXPIRED_MESSAGE = 1004
    INVALID_INTENT_TYPE = 1005
    MISSING_REQUIRED_FIELD = 1006

    # === ROUTING (2000-2999) ===
    DESTINATION_NOT_FOUND = 2001
    NO_ROUTE_AVAILABLE = 2002
    AGENT_OFFLINE = 2003
    ROUTING_TIMEOUT = 2004

    # === SECURITY (3000-3999) ===
    AUTHENTICATION_FAILED = 3001
    AUTHORIZATION_DENIED = 3002
    TOKEN_EXPIRED = 3003
    SIGNATURE_INVALID = 3004
    ENCRYPTION_ERROR = 3005
    SECURITY_POLICY_VIOLATION = 3006

    # === CAPABILITY (4000-4999) ===
    CAPABILITY_NOT_SUPPORTED = 4001
    CAPABILITY_NEGOTIATION_FAILED = 4002
    REQUIRED_CAPABILITY_MISSING = 4003

    # === TIMEOUT (5000-5999) ===
    REQUEST_TIMEOUT = 5001
    STREAM_TIMEOUT = 5002
    IDLE_TIMEOUT = 5003

    # === RATE LIMIT (6000-6999) ===
    RATE_LIMIT_EXCEEDED = 6001
    QUOTA_EXCEEDED = 6002
    CONCURRENT_CONNECTIONS_EXCEEDED = 6003

    # === ADAPTER (7000-7999) ===
    ADAPTER_NOT_FOUND = 7001
    CONVERSION_FAILED = 7002
    FEATURE_NOT_IMPLEMENTED = 7003
    ADAPTER_INIT_FAILED = 7004

    # === STREAMING (8000-8999) ===
    STREAM_CLOSED = 8001
    STREAM_SEQUENCE_ERROR = 8002
    STREAM_BACKPRESSURE = 8003
    STREAM_CANCELLED = 8004

    # === BUSINESS (9000-9999) ===
    BUSINESS_LOGIC_ERROR = 9001
    DATA_VALIDATION_FAILED = 9002
    RESOURCE_NOT_FOUND = 9003
    CONFLICT = 9004


class AIPError(Exception):
    """
    Base Exception for all AIP protocol errors.
    
    All AIP-specific exceptions inherit from this class,
    allowing callers to catch all AIP errors with a single except clause.
    
    Attributes:
        code: Standardized error code (e.g., "1001", "2001")
        message: Human-readable error description
        details: Additional error context (optional)
        recoverable: Whether this error is potentially recoverable
    """
    
    def __init__(
        self,
        code: Union[ErrorCode, str],
        message: str,
        details: Optional[Dict[str, Any]] = None,
        recoverable: bool = True
    ):
        super().__init__(message)
        self.code = str(code)
        self.message = message
        self.details = details or {}
        self.recoverable = recoverable

    def __str__(self) -> str:
        return f"[{self.code}] {self.message}"

    def to_dict(self) -> Dict[str, Any]:
        """Serialize error to dictionary."""
        return {
            "code": self.code,
            "message": self.message,
            "details": self.details,
            "recoverable": self.recoverable,
            "error_type": self.__class__.__name__
        }


class ValidationError(AIPError):
    """
    Validation Error (Category 1000)
    
    Raised when message format or content validation fails.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, **kwargs)


class AuthenticationError(AIPError):
    """
    Authentication Error (Category 2000)
    
    Raised when identity verification fails.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, recoverable=False, **kwargs)


class AuthorizationError(AIPError):
    """
    Authorization Error (Category 3000)
    
    Raised when permission check fails after successful authentication.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, **kwargs)


class TransportError(AIPError):
    """
    Transport Error (Category 4000)
    
    Raised when network/communication failures occur.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, **kwargs)


class ProtocolError(AIPError):
    """
    Protocol Error (Category 5000)
    
    Raised when protocol-level violations are detected.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, recoverable=False, **kwargs)


class GatewayError(AIPError):
    """
    Gateway Error (Category 6000)
    
    Raised when gateway routing/dispatch fails.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, **kwargs)


class StreamingError(AIPError):
    """
    Streaming Error (Category 7000)
    
    Raised when stream management operations fail.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, **kwargs)


class SecurityError(AIPError):
    """
    Security Error (Category 8000)
    
    Raised when security policy violations occur.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, recoverable=False, **kwargs)


class SystemError(AIPError):
    """
    System Error (Category 9000)
    
    Raised for infrastructure/internal errors.
    """
    def __init__(self, code: Union[ErrorCode, str], message: str, **kwargs):
        super().__init__(code, message, **kwargs)


__all__ = [
    "ErrorCode",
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
]
