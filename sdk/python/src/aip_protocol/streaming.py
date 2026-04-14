"""
AIP Protocol Streaming Support
==============================

Implements streaming communication with backpressure control.
Supports SSE (Server-Sent Events), WebSocket, and chunked modes.
"""

from __future__ import annotations

import asyncio
import json
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, AsyncIterator, Callable, Dict, List, Optional

from .protocol import AIPMessage, ContentBlock, ContentType
from .errors import (
    StreamingError,
    ErrorCode,
)


class StreamMode(str, Enum):
    """Supported streaming modes."""
    SSE = "sse"              # Server-Sent Events over HTTP
    WEBSOCKET = "websocket"   # Full-duplex WebSocket
    CHUNKED = "chunked"       # HTTP chunked transfer encoding


class StreamState(str, Enum):
    """Stream lifecycle states."""
    IDLE = "idle"
    CONNECTING = "connecting"
    OPEN = "open"
    PAUSED = "paused"
    CLOSING = "closing"
    CLOSED = "closed"
    ERROR = "error"


@dataclass
class StreamConfig:
    """Configuration for stream sessions."""
    
    mode: StreamMode = StreamMode.SSE
    chunk_size: int = 4096          # bytes per chunk
    max_buffer_size: int = 1024 * 1024  # 1 MB buffer
    backpressure_threshold: float = 0.8  # 80% buffer utilization triggers backpressure
    heartbeat_interval_ms: int = 30000  # 30 seconds
    idle_timeout_ms: int = 120000     # 2 minutes
    compression: Optional[str] = None  # gzip | brotli


@dataclass
class StreamChunk:
    """A single chunk in a stream."""
    
    index: int
    data: Any
    timestamp: int = field(default_factory=lambda: int(time.time() * 1000))
    is_final: bool = False
    metadata: Optional[Dict[str, Any]] = None
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "index": self.index,
            "data": self.data,
            "timestamp": self.timestamp,
            "is_final": self.is_final,
            "metadata": self.metadata or {}
        }


@dataclass
class StreamMetrics:
    """Metrics for a stream session."""
    
    chunks_sent: int = 0
    chunks_received: int = 0
    bytes_transferred: int = 0
    start_time: float = field(default_factory=time.time)
    last_activity_time: float = field(default_factory=time.time)
    backpressure_events: int = 0
    errors: int = 0
    
    @property
    def duration_seconds(self) -> float:
        return time.time() - self.start_time
    
    @property
    def throughput_bps(self) -> float:
        if self.duration_seconds == 0:
            return 0.0
        return self.bytes_transferred / self.duration_seconds


class StreamSession:
    """
    AIP Stream Session Manager
    
    Manages the lifecycle of a streaming session including:
    - Connection establishment and teardown
    - Backpressure control
    - Chunk serialization/deserialization
    - Heartbeat management
    - Error handling and recovery
    
    Usage:
        >>> session = StreamSession(config=StreamConfig(mode=StreamMode.SSE))
        >>> await session.open()
        >>> 
        >>> async for chunk in session.receive():
        ...     process(chunk)
        >>> 
        >>> await session.close()
    """
    
    def __init__(
        self,
        config: Optional[StreamConfig] = None,
        message: Optional[AIPMessage] = None
    ):
        self._config = config or StreamConfig()
        self._message = message
        self._state = StreamState.IDLE
        self._metrics = StreamMetrics()
        self._buffer: List[StreamChunk] = []
        self._queue: asyncio.Queue[StreamChunk] = asyncio.Queue(maxsize=1000)
        self._listeners: List[Callable[[StreamChunk], None]] = []
        self._heartbeat_task: Optional[asyncio.Task] = None
        self._idle_timeout_task: Optional[asyncio.Task] = None
        self._closed_event = asyncio.Event()
    
    @property
    def state(self) -> StreamState:
        return self._state
    
    @property
    def metrics(self) -> StreamMetrics:
        return self._metrics
    
    @property
    def is_open(self) -> bool:
        return self._state == StreamState.OPEN
    
    async def open(self) -> None:
        """Open the streaming session."""
        if self._state != StreamState.IDLE:
            raise StreamingError(
                ErrorCode.STREAM_ALREADY_EXISTS,
                f"Cannot open stream in state: {self._state}"
            )
        
        self._state = StreamState.CONNECTING
        
        try:
            await self._on_connect()
            
            self._state = StreamState.OPEN
            self._metrics.start_time = time.time()
            
            self._heartbeat_task = asyncio.create_task(self._heartbeat_loop())
            self._idle_timeout_task = asyncio.create_task(self._idle_timeout_loop())
            
        except Exception as e:
            self._state = StreamState.ERROR
            raise StreamingError(
                ErrorCode.CONNECTION_FAILED,
                f"Failed to open stream: {str(e)}"
            )
    
    async def close(self) -> None:
        """Gracefully close the streaming session."""
        if self._state in (StreamState.CLOSED, StreamState.IDLE):
            return
        
        self._state = StreamState.CLOSING
        
        if self._heartbeat_task:
            self._heartbeat_task.cancel()
            try:
                await self._heartbeat_task
            except asyncio.CancelledError:
                pass
        
        if self._idle_timeout_task:
            self._idle_timeout_task.cancel()
            try:
                await self._idle_timeout_task
            except asyncio.CancelledError:
                pass
        
        final_chunk = StreamChunk(
            index=len(self._buffer),
            data=None,
            is_final=True
        )
        
        try:
            await self._queue.put(final_chunk)
        except asyncio.QueueFull:
            pass
        
        await self._on_disconnect()
        
        self._state = StreamState.CLOSED
        self._closed_event.set()
    
    async def send(self, data: Any) -> None:
        """
        Send data through the stream.
        
        Args:
            data: Data to send (will be wrapped in StreamChunk)
        """
        if not self.is_open:
            raise StreamingError(
                ErrorCode.STREAM_CLOSED,
                f"Cannot send on closed stream (state: {self._state})"
            )
        
        await self._check_backpressure()
        
        chunk = StreamChunk(
            index=len(self._buffer),
            data=data
        )
        
        self._buffer.append(chunk)
        self._metrics.chunks_sent += 1
        self._metrics.bytes_transferred += len(json.dumps(data).encode('utf-8'))
        self._metrics.last_activity_time = time.time()
        
        await self._queue.put(chunk)
        
        for listener in self._listeners:
            try:
                listener(chunk)
            except Exception:
                pass
    
    async def receive(self) -> AsyncIterator[StreamChunk]:
        """
        Receive data from the stream as an async iterator.
        
        Yields:
            StreamChunk objects until stream closes
        """
        while True:
            try:
                chunk = await asyncio.wait_for(
                    self._queue.get(),
                    timeout=self._config.idle_timeout_ms / 1000
                )
                
                self._metrics.chunks_received += 1
                self._metrics.last_activity_time = time.time()
                
                yield chunk
                
                if chunk.is_final:
                    break
                    
            except asyncio.TimeoutError:
                raise StreamingError(
                    ErrorCode.STREAM_TIMEOUT,
                    f"Stream idle timeout ({self._config.idle_timeout_ms}ms)"
                )
    
    def on_chunk(self, callback: Callable[[StreamChunk], None]) -> None:
        """Register a callback for incoming chunks."""
        self._listeners.append(callback)
    
    async def pause(self) -> None:
        """Pause the stream (sender side)."""
        if self._state == StreamState.OPEN:
            self._state = StreamState.PAUSED
    
    async def resume(self) -> None:
        """Resume a paused stream."""
        if self._state == StreamState.PAUSED:
            self._state = StreamState.OPEN
    
    async def wait_closed(self) -> None:
        """Wait until the stream is fully closed."""
        await self._closed_event.wait()
    
    async def _check_backpressure(self) -> None:
        """Check and apply backpressure if needed."""
        # Calculate actual buffer size in bytes
        buffer_size_bytes = sum(len(json.dumps(chunk.data).encode('utf-8')) for chunk in self._buffer)
        buffer_usage = buffer_size_bytes / self._config.max_buffer_size
        
        if buffer_usage > self._config.backpressure_threshold:
            self._metrics.backpressure_events += 1
            
            if self._state == StreamState.OPEN:
                self._state = StreamState.PAUSED
                
                await asyncio.sleep(0.05 * buffer_usage)
                
                # Recalculate after sleep
                buffer_size_bytes = sum(len(json.dumps(chunk.data).encode('utf-8')) for chunk in self._buffer)
                if buffer_size_bytes < self._config.max_buffer_size * 0.5:
                    self._state = StreamState.OPEN
    
    async def _heartbeat_loop(self) -> None:
        """Send periodic heartbeats."""
        interval = self._config.heartbeat_interval_ms / 1000
        
        while self._state == StreamState.OPEN:
            await asyncio.sleep(interval)
            
            if self._state == StreamState.OPEN:
                try:
                    # 创建心跳消息，添加必填的 source 和 destination
                    from .protocol import AgentIdentity
                    heartbeat = AIPMessage(
                        intent_type="HEARTBEAT",
                        content=[ContentBlock(type=ContentType.TEXT, body="ping")],
                        source=AgentIdentity(
                            agent_id="agent:stream-heartbeat",
                            framework="aip-streaming"
                        ),
                        destination=AgentIdentity(
                            agent_id="agent:stream-peer",
                            framework="aip-streaming"
                        )
                    )
                    await self.send(heartbeat.to_dict())
                except Exception:
                    pass
    
    async def _idle_timeout_loop(self) -> None:
        """Monitor for idle timeout."""
        timeout = self._config.idle_timeout_ms / 1000
        
        while self._state == StreamState.OPEN:
            await asyncio.sleep(timeout / 2)
            
            if self._state == StreamState.OPEN:
                idle_time = time.time() - self._metrics.last_activity_time
                
                if idle_time > timeout:
                    await self.close()
                    break
    
    async def _on_connect(self) -> None:
        """Called when stream connection is established."""
        pass
    
    async def _on_disconnect(self) -> None:
        """Called when stream connection is torn down."""
        pass


__all__ = [
    "StreamMode",
    "StreamState",
    "StreamConfig",
    "StreamChunk",
    "StreamMetrics",
    "StreamSession",
]
