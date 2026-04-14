"""
AIP Protocol Gateway System
===========================

The Gateway is the central routing and dispatch system for AIP messages.
It manages adapter registration, message routing, metrics, and agent discovery.
"""

from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Callable, Dict, List, Optional, Set, Tuple

from .protocol import AIPMessage, AgentIdentity, IntentType, RoleType, create_message
from .errors import (
    AIPError,
    GatewayError,
    ErrorCode,
    ValidationError,
)

logger = logging.getLogger(__name__)


@dataclass
class GatewayConfig:
    """Configuration for AIP Gateway."""
    
    enable_validation: bool = True
    enable_metrics: bool = True
    enable_logging: bool = True
    
    max_message_size: int = 64 * 1024 * 1024  # 64 MB
    max_concurrent_requests: int = 1000
    request_timeout_ms: int = 30000  # 30 seconds
    
    default_ttl: int = 3600
    retry_attempts: int = 3
    retry_delay_ms: int = 1000

    log_level: str = "INFO"


@dataclass
class RouteEntry:
    """Represents a registered route."""
    pattern: str
    adapter: "IAIPAdapter"
    priority: int = 0
    metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass
class GatewayMetrics:
    """Gateway performance metrics."""
    
    messages_sent: int = 0
    messages_received: int = 0
    messages_failed: int = 0
    messages_attempted: int = 0
    
    active_streams: int = 0
    total_streams: int = 0
    
    adapters_registered: int = 0
    routes_configured: int = 0
    
    uptime_seconds: float = 0.0
    start_time: float = field(default_factory=time.time)
    
    last_error: Optional[str] = None
    last_error_time: Optional[float] = None


class IAIPAdapter:
    """
    Abstract Adapter Interface for Framework Integration.
    
    All framework-specific adapters MUST implement this interface
    to be compatible with the AIP Gateway.
    
    Methods to implement:
        - can_handle(message) -> bool: Check if this adapter can handle the message
        - send(message) -> AIPMessage: Send message and return response
        - get_capabilities() -> List[str]: Return list of supported capabilities
        - get_framework_name() -> str: Return framework identifier
        - health_check() -> bool: Check if adapter is healthy
    """
    
    async def can_handle(self, message: AIPMessage) -> bool:
        """Check if this adapter can handle the given message."""
        raise NotImplementedError("Subclasses must implement can_handle()")
    
    async def send(self, message: AIPMessage) -> AIPMessage:
        """Send message through this adapter and return response."""
        raise NotImplementedError("Subclasses must implement send()")
    
    def get_capabilities(self) -> List[str]:
        """Return list of capabilities supported by this adapter."""
        return []
    
    def get_framework_name(self) -> str:
        """Return the framework name this adapter bridges."""
        return "unknown"
    
    async def health_check(self) -> bool:
        """Check if this adapter is operational."""
        return True
    
    async def initialize(self) -> None:
        """Initialize the adapter (called on registration)."""
        pass
    
    async def destroy(self) -> None:
        """Cleanup resources when adapter is unregistered."""
        pass


class BaseAIPAdapter(IAIPAdapter):
    """
    Base implementation of IAIPAdapter with common functionality.
    
    Subclasses only need to implement:
        - can_handle()
        - send()
    """
    
    def __init__(self, framework_name: str, capabilities: List[str] = None):
        self._framework_name = framework_name
        self._capabilities = capabilities or []
        self._initialized = False
        self._metrics = {
            "messages_processed": 0,
            "errors": 0,
            "last_activity": None
        }
    
    def get_framework_name(self) -> str:
        return self._framework_name
    
    def get_capabilities(self) -> List[str]:
        return self._capabilities.copy()
    
    async def initialize(self) -> None:
        self._initialized = True
        logger.info(f"Adapter [{self._framework_name}] initialized")
    
    async def destroy(self) -> None:
        self._initialized = False
        logger.info(f"Adapter [{self._framework_name}] destroyed")
    
    async def health_check(self) -> bool:
        return self._initialized


class AIPGateway:
    """
    AIP Protocol Gateway (Central Routing System)
    
    The Gateway is responsible for:
    - Message validation and normalization
    - Adapter registration and management
    - Message routing based on destination framework
    - Metrics collection and monitoring
    - Agent discovery and registry
    
    Usage:
        >>> gateway = create_gateway(enable_validation=True)
        >>> gateway.register_adapter(LangChainAdapter())
        >>> 
        >>> response = await gateway.send(message)
        >>> print(response.content[0].body)
    """
    
    def __init__(self, config: Optional[GatewayConfig] = None):
        self._config = config or GatewayConfig()
        self._adapters: Dict[str, IAIPAdapter] = {}
        self._routes: List[RouteEntry] = []
        self._metrics = GatewayMetrics()
        self._running = False
        
        if self._config.enable_logging:
            logging.basicConfig(
                level=getattr(logging, self._config.log_level.upper())
            )
    
    @property
    def config(self) -> GatewayConfig:
        return self._config
    
    @property
    def metrics(self) -> GatewayMetrics:
        self._metrics.uptime_seconds = time.time() - self._metrics.start_time
        return self._metrics
    
    async def start(self) -> None:
        """Start the gateway and initialize all adapters."""
        if self._running:
            logger.warning("Gateway already running")
            return
        
        logger.info("Starting AIP Gateway...")
        
        for adapter in self._adapters.values():
            try:
                await adapter.initialize()
            except Exception as e:
                logger.error(f"Failed to initialize adapter {adapter.get_framework_name()}: {e}")
                raise
        
        self._running = True
        logger.info("AIP Gateway started successfully")
    
    async def stop(self) -> None:
        """Stop the gateway and cleanup all adapters."""
        if not self._running:
            return
        
        logger.info("Stopping AIP Gateway...")
        
        for adapter in self._adapters.values():
            try:
                await adapter.destroy()
            except Exception as e:
                logger.error(f"Error destroying adapter {adapter.get_framework_name()}: {e}")
        
        self._running = False
        logger.info("AIP Gateway stopped")
    
    def register_adapter(self, adapter: IAIPAdapter, priority: int = 0) -> None:
        """
        Register an adapter with the gateway.
        
        Args:
            adapter: The adapter instance to register
            priority: Higher priority adapters are tried first
        """
        framework = adapter.get_framework_name()
        
        if framework in self._adapters:
            logger.warning(f"Replacing existing adapter for framework: {framework}")
        
        self._adapters[framework] = adapter
        self._routes.append(RouteEntry(
            pattern=framework,
            adapter=adapter,
            priority=priority
        ))
        
        self._routes.sort(key=lambda r: r.priority, reverse=True)
        self._metrics.adapters_registered = len(self._adapters)
        self._metrics.routes_configured = len(self._routes)
        
        logger.info(f"Registered adapter: {framework} (priority={priority})")
    
    def unregister_adapter(self, framework_name: str) -> bool:
        """
        Unregister an adapter by framework name.
        
        Returns:
            True if adapter was found and removed, False otherwise
        """
        if framework_name not in self._adapters:
            return False
        
        adapter = self._adapters.pop(framework_name)
        self._routes = [r for r in self._routes if r.pattern != framework_name]
        self._metrics.adapters_registered = len(self._adapters)
        self._metrics.routes_configured = len(self._routes)
        
        logger.info(f"Unregistered adapter: {framework_name}")
        return True
    
    def get_registered_frameworks(self) -> List[str]:
        """Return list of registered framework names."""
        return list(self._adapters.keys())
    
    async def discover_agents(
        self,
        framework: Optional[str] = None,
        capability: Optional[str] = None
    ) -> List[AgentIdentity]:
        """
        Discover available agents through registered adapters.
        
        Args:
            framework: Filter by specific framework (optional)
            capability: Filter by required capability (optional)
        
        Returns:
            List of discovered agent identities
        """
        agents = []
        
        for fw_name, adapter in self._adapters.items():
            if framework and fw_name != framework:
                continue
            
            if capability and capability not in adapter.get_capabilities():
                continue
            
            agents.append(AgentIdentity(
                agentId=f"agent:{fw_name}-default",
                framework=fw_name,
                capabilities=adapter.get_capabilities()
            ))
        
        return agents
    
    async def send(self, message: AIPMessage) -> AIPMessage:
        """
        Send a message through the gateway.
        
        This method will:
        1. Validate the message (if enabled)
        2. Find appropriate adapter(s)
        3. Route message to destination
        4. Collect and return response
        
        Args:
            message: The AIP message to send
        
        Returns:
            Response message from destination agent
        
        Raises:
            ValidationError: If message validation fails
            GatewayError: If no suitable adapter found or routing fails
        """
        self._metrics.messages_attempted += 1
        
        try:
            if self._config.enable_validation:
                await self._validate_message(message)
            
            adapter = await self._find_adapter(message)
            
            if adapter is None:
                error = GatewayError(
                    ErrorCode.ADAPTER_NOT_REGISTERED,
                    f"No adapter available for destination framework: {message.destination.framework}",
                    details={"destination": message.destination.model_dump()}
                )
                self._metrics.messages_failed += 1
                self._metrics.last_error = str(error)
                self._metrics.last_error_time = time.time()
                raise error
            
            self._metrics.messages_sent += 1
            
            response = await adapter.send(message)
            self._metrics.messages_received += 1
            
            return response
        
        except AIPError:
            raise
        except Exception as e:
            error = GatewayError(
                ErrorCode.ROUTING_FAILED,
                f"Unexpected error during message routing: {str(e)}",
                recoverable=True
            )
            self._metrics.messages_failed += 1
            self._metrics.last_error = str(error)
            self._metrics.last_error_time = time.time()
            raise error
    
    async def broadcast(
        self,
        message: AIPMessage,
        frameworks: Optional[List[str]] = None
    ) -> List[Tuple[str, AIPMessage]]:
        """
        Broadcast a message to multiple frameworks simultaneously.
        
        Args:
            message: The message to broadcast
            frameworks: Specific frameworks to target (None = all)
        
        Returns:
            List of (framework_name, response) tuples
        """
        # 过滤出实际注册的框架
        target_frameworks = frameworks or list(self._adapters.keys())
        valid_targets = [fw for fw in target_frameworks if fw in self._adapters]
        
        tasks = [
            self._send_to_framework(message, fw)
            for fw in valid_targets
        ]
        
        responses = await asyncio.gather(*tasks, return_exceptions=True)
        
        results = []
        for fw, response in zip(valid_targets, responses):
            if isinstance(response, AIPError):
                results.append((fw, create_message(
                    intent_type=IntentType.ERROR,
                    content=str(response),
                    source=message.destination,
                    destination=message.source,
                )))
            else:
                results.append((fw, response))
        
        return results
    
    async def _validate_message(self, message: AIPMessage) -> None:
        """Validate message format and constraints."""
        msg_size = len(message.to_json().encode('utf-8'))
        
        if msg_size > self._config.max_message_size:
            raise ValidationError(
                ErrorCode.MESSAGE_TOO_LARGE,
                f"Message size ({msg_size} bytes) exceeds maximum ({self._config.max_message_size})"
            )
        
        if message.ttl < 0 or message.ttl > 86400:
            raise ValidationError(
                ErrorCode.INVALID_FIELD_VALUE,
                f"TTL must be between 0 and 86400 seconds, got: {message.ttl}"
            )
    
    async def _find_adapter(self, message: AIPMessage) -> Optional[IAIPAdapter]:
        """Find the best adapter for handling this message."""
        dest_framework = message.destination.framework
        
        direct_match = self._adapters.get(dest_framework)
        if direct_match:
            return direct_match
        
        for route in self._routes:
            if await route.adapter.can_handle(message):
                return route.adapter
        
        return None
    
    async def _send_to_framework(
        self,
        message: AIPMessage,
        framework: str
    ) -> AIPMessage:
        """Send message to a specific framework."""
        adapter = self._adapters.get(framework)
        if not adapter:
            raise GatewayError(
                ErrorCode.ADAPTER_NOT_REGISTERED,
                f"No adapter registered for framework: {framework}"
            )
        return await adapter.send(message)


def create_gateway(**kwargs) -> AIPGateway:
    """
    Factory function to create a configured AIP Gateway.
    
    Args:
        **kwargs: Configuration options for GatewayConfig
    
    Returns:
        Configured AIPGateway instance
    
    Example:
        >>> gateway = create_gateway(
        ...     enable_validation=True,
        ...     enable_metrics=True,
        ...     max_message_size=32 * 1024 * 1024
        ... )
    """
    config = GatewayConfig(**kwargs)
    return AIPGateway(config=config)


__all__ = [
    "GatewayConfig",
    "RouteEntry",
    "GatewayMetrics",
    "IAIPAdapter",
    "BaseAIPAdapter",
    "AIPGateway",
    "create_gateway",
]
