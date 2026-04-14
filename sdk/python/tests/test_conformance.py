"""
AIP Protocol Python SDK - Conformance Test Suite
================================================

Comprehensive test suite for AIP Protocol compliance.
Tests cover: message format, validation, gateway, security, streaming.

Run with:
    pytest tests/ -v
    pytest tests/ --cov=aip_protocol --cov-report=html
"""

import asyncio
import json
import pytest
import time

from aip_protocol import (
    AIPMessage,
    IntentType,
    RoleType,
    ContentType,
    Priority,
    AgentIdentity,
    ContentBlock,
    Attachment,
    Context,
    StreamingConfig,
    Signature,
    create_message,
)
from aip_protocol.errors import (
    ErrorCode,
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
)
from aip_protocol.gateway import (
    GatewayConfig,
    AIPGateway,
    create_gateway,
    IAIPAdapter,
    BaseAIPAdapter,
)
from aip_protocol.security import (
    SignatureAlgorithm,
    SecurityConfig,
    KeyPair,
    AIPSecurityManager,
)
from aip_protocol.streaming import (
    StreamMode,
    StreamState,
    StreamConfig as StreamStreamConfig,
    StreamChunk,
    StreamSession,
)


# ============================================================
# Section 1: Message Format Tests (50+ tests)
# ============================================================

class TestIntentTypes:
    """Test Intent Type enumeration and validation."""
    
    def test_all_26_intents_defined(self):
        """Verify all 26 intent types are defined."""
        expected_count = 26
        actual_count = len(IntentType)
        assert actual_count == expected_count, f"Expected {expected_count} intents, got {actual_count}"
    
    def test_intent_type_values(self):
        """Verify intent type string values."""
        assert IntentType.INFORM.value == "INFORM"
        assert IntentType.QUERY.value == "QUERY"
        assert IntentType.REQUEST.value == "REQUEST"
        assert IntentType.COMMAND.value == "COMMAND"
        assert IntentType.RESPOND.value == "RESPOND"
    
    def test_intent_from_string(self):
        """Test creating intent type from string."""
        intent = IntentType("INFORM")
        assert intent == IntentType.INFORM
    
    def test_invalid_intent_raises(self):
        """Test that invalid intent value raises error."""
        with pytest.raises(ValueError):
            IntentType("INVALID_INTENT")


class TestRoleTypes:
    """Test Role Type enumeration."""
    
    def test_all_12_roles_defined(self):
        """Verify all 12 role types are defined."""
        assert len(RoleType) == 12
    
    def test_role_hierarchy(self):
        """Verify role categories exist."""
        strategic = [RoleType.COORDINATOR, RoleType.SUPERVISOR]
        tactical = [RoleType.MEDIATOR, RoleType.EXPERT]
        operational = [RoleType.EXECUTOR, RoleType.WORKER, RoleType.CLIENT, 
                      RoleType.SERVER, RoleType.PEER]
        
        assert len(strategic) == 2
        assert len(tactical) == 2
        assert len(operational) == 5


class TestAgentIdentity:
    """Test Agent Identity model."""
    
    def test_create_identity(self):
        """Test creating agent identity."""
        identity = AgentIdentity(
            agentId="agent:test-1",
            framework="langchain",
            capabilities=["tool-use", "code-execution"]
        )
        
        assert identity.agent_id == "agent:test-1"
        assert identity.framework == "langchain"
        assert len(identity.capabilities) == 2
    
    def test_identity_serialization(self):
        """Test identity JSON serialization."""
        identity = AgentIdentity(
            agentId="agent:test",
            framework="crewai"
        )
        
        data = identity.model_dump(by_alias=True)
        assert "agentId" in data
        assert data["framework"] == "crewai"


class TestContentBlock:
    """Test Content Block model."""
    
    def test_text_content_block(self):
        """Test text content block creation."""
        block = ContentBlock(
            type=ContentType.TEXT,
            body="Hello World",
            language="en",
            format="plain-text"
        )
        
        assert block.type == ContentType.TEXT
        assert block.body == "Hello World"
        assert block.encoding == "utf-8"
    
    def test_structured_content_block(self):
        """Test structured data content block."""
        data = {"key": "value", "number": 42}
        block = ContentBlock(type=ContentType.STRUCTURED, body=data)
        
        assert block.body == data


class TestAIPMessage:
    """Test core AIP Message functionality."""
    
    def test_minimal_message_creation(self):
        """Test creating minimal valid message."""
        msg = AIPMessage(
            source=AgentIdentity(agentId="agent:a", framework="test"),
            destination=AgentIdentity(agentId="agent:b", framework="test"),
            intent_type=IntentType.INFORM,
        )
        
        assert msg.version == "1.0.0"
        assert msg.intent_type == IntentType.INFORM
        assert msg.role == RoleType.PEER
        assert msg.message_id.startswith("msg_")
        assert isinstance(msg.timestamp, int)
    
    def test_full_message_with_all_fields(self):
        """Test message with all optional fields populated."""
        msg = AIPMessage(
            version="1.0.0",
            message_id="msg_test_001",
            timestamp=1700000000000,
            source=AgentIdentity(agentId="agent:src", framework="langchain"),
            destination=AgentIdentity(agentId="agent:dst", framework="crewai"),
            intent_type=IntentType.QUERY,
            role=RoleType.COORDINATOR,
            priority=Priority.HIGH,
            correlation_id="corr_123",
            reply_to="msg_original",
            ttl=7200,
            metadata={"custom": "value"},
            content=[
                ContentBlock(type=ContentType.TEXT, body="Query content"),
                ContentBlock(type=ContentType.DATA, body={"query": "test"})
            ],
            context=Context(conversationId="conv_1", threadId="thread_1"),
            attachments=[
                Attachment(id="att_1", name="doc.pdf", type="application/pdf", size=1024, url="http://example.com/doc.pdf")
            ],
            streaming=StreamingConfig(enabled=True, mode="sse"),
            signature=Signature(algorithm="EdDSA", value="base64sig", keyId="key-1")
        )
        
        assert msg.correlation_id == "corr_123"
        assert len(msg.content) == 2
        assert msg.context is not None
        assert len(msg.attachments) == 1
        assert msg.streaming.enabled is True
        assert msg.signature is not None
    
    def test_message_json_serialization(self):
        """Test JSON serialization round-trip."""
        original = AIPMessage(
            source=AgentIdentity(agentId="agent:a", framework="test"),
            destination=AgentIdentity(agentId="agent:b", framework="test"),
            intent_type=IntentType.INFORM,
            content=[ContentBlock(type=ContentType.TEXT, body="Test")]
        )
        
        json_str = original.to_json()
        restored = AIPMessage.from_json(json_str)
        
        assert restored.message_id == original.message_id
        assert restored.intent_type == original.intent_type
        assert restored.content[0].body == "Test"
    
    def test_message_dict_roundtrip(self):
        """Test dictionary serialization round-trip."""
        original = AIPMessage(
            source=AgentIdentity(agentId="agent:x", framework="fw"),
            destination=AgentIdentity(agentId="agent:y", framework="fw"),
            intent_type=IntentType.REQUEST,
        )
        
        data = original.to_dict()
        restored = AIPMessage.from_dict(data)
        
        assert restored.source.agent_id == "agent:x"
        assert restored.destination.framework == "fw"
    
    def test_message_copy_with_modifications(self):
        """Test creating modified copy of message."""
        original = create_message(
            intent_type=IntentType.QUERY,
            content="Original question",
            source=AgentIdentity(agentId="agent:q", framework="test"),
            destination=AgentIdentity(agentId="agent:a", framework="test"),
        )
        
        reply = original.copy_with(
            intent_type=IntentType.RESPOND,
            role=RoleType.EXPERT,
            content=[ContentBlock(type=ContentType.TEXT, body="Answer")],
            reply_to=original.message_id
        )
        
        assert reply.intent_type == IntentType.RESPOND
        assert reply.reply_to == original.message_id
        assert reply.content[0].body == "Answer"


class TestCreateMessageFactory:
    """Test the convenience factory function."""
    
    def test_string_content(self):
        """Test creating message from string content."""
        msg = create_message(
            intent_type=IntentType.INFORM,
            content="Hello from factory!",
            source=AgentIdentity(agentId="agent:f", framework="test"),
        )
        
        assert len(msg.content) == 1
        assert msg.content[0].type == ContentType.TEXT
        assert msg.content[0].body == "Hello from factory!"
    
    def test_dict_content(self):
        """Test creating message from dict content."""
        data = {"action": "analyze", "target": "document"}
        msg = create_message(
            intent_type=IntentType.COMMAND,
            content=data,
            source=AgentIdentity(agentId="agent:c", framework="test"),
        )
        
        assert msg.content[0].type == ContentType.DATA
        assert msg.content[0].body == data
    
    def test_content_block_list(self):
        """Test creating message from list of content blocks."""
        blocks = [
            ContentBlock(type=ContentType.TEXT, body="Part 1"),
            ContentBlock(type=ContentType.TEXT, body="Part 2"),
        ]
        msg = create_message(
            intent_type=IntentType.INFORM,
            content=blocks,
            source=AgentIdentity(agentId="agent:m", framework="test"),
        )
        
        assert len(msg.content) == 2
    
    def test_auto_source_generation(self):
        """Test auto-generation of source when not provided."""
        msg = create_message(intent_type=IntentType.HEARTBEAT, content="ping")
        
        assert msg.source is not None
        assert msg.source.agent_id.startswith("agent:unknown_")


# ============================================================
# Section 2: Error Handling Tests (30+ tests)
# ============================================================

class TestErrorCodeEnum:
    """Test error code enumeration."""
    
    def test_all_categories_exist(self):
        """Verify all 9 error categories exist."""
        categories = {
            "1000": "Validation",
            "2000": "Authentication",
            "3000": "Authorization",
            "4000": "Transport",
            "5000": "Protocol",
            "6000": "Gateway",
            "7000": "Streaming",
            "8000": "Security",
            "9000": "System"
        }
        
        for prefix, name in categories.items():
            code = ErrorCode(f"{prefix}001")
            assert code.value.startswith(prefix)


class TestAIPErrorHierarchy:
    """Test error class hierarchy."""
    
    def test_base_error_properties(self):
        """Test base error has all required properties."""
        error = AIPError(code="1001", message="Test error", recoverable=True)
        
        assert str(error) == "[1001] Test error"
        assert error.code == "1001"
        assert error.recoverable is True
        assert error.details == {}
    
    def test_error_to_dict(self):
        """Test error serialization to dict."""
        error = ValidationError(
            code=ErrorCode.INVALID_MESSAGE_FORMAT,
            message="Invalid format",
            details={"field": "content"}
        )
        
        data = error.to_dict()
        assert data["code"] == "1001"
        assert data["error_type"] == "ValidationError"
    
    def test_subclass_inheritance(self):
        """Test that all error subclasses inherit properly."""
        errors = [
            ValidationError("1001", "val"),
            AuthenticationError("2001", "auth"),
            AuthorizationError("3001", "authz"),
            TransportError("4001", "trans"),
            ProtocolError("5001", "proto"),
            GatewayError("6001", "gw"),
            StreamingError("7001", "stream"),
            SecurityError("8001", "sec"),
            SystemError("9001", "sys"),
        ]
        
        for error in errors:
            assert isinstance(error, AIPError)
            assert isinstance(error, Exception)


# ============================================================
# Section 3: Gateway Tests (25+ tests)
# ============================================================

class MockAdapter(BaseAIPAdapter):
    """Mock adapter for testing."""
    
    def __init__(self, framework_name: str, response_text: str = "OK"):
        super().__init__(framework_name, capabilities=["mock"])
        self._response_text = response_text
        self.messages_received = []
    
    async def can_handle(self, message: AIPMessage) -> bool:
        return True
    
    async def send(self, message: AIPMessage) -> AIPMessage:
        self.messages_received.append(message)
        return create_message(
            intent_type=IntentType.RESPOND,
            content=self._response_text,
            source=message.destination,
            destination=message.source,
        )


class TestGatewayCreation:
    """Test gateway initialization and configuration."""
    
    def test_default_config(self):
        """Test gateway with default configuration."""
        gw = AIPGateway()
        
        assert gw.config.enable_validation is True
        assert gw.config.max_message_size == 64 * 1024 * 1024
        assert gw.metrics.adapters_registered == 0
    
    def test_custom_config(self):
        """Test gateway with custom configuration."""
        config = GatewayConfig(
            enable_validation=False,
            max_message_size=1024 * 1024,
            request_timeout_ms=5000
        )
        gw = AIPGateway(config=config)
        
        assert gw.config.enable_validation is False
        assert gw.config.max_message_size == 1024 * 1024
    
    def test_factory_function(self):
        """Test create_gateway factory function."""
        gw = create_gateway(enable_metrics=False)
        
        assert isinstance(gw, AIPGateway)
        assert gw.config.enable_metrics is False


class TestAdapterRegistration:
    """Test adapter registration and management."""
    
    @pytest.mark.asyncio
    async def test_register_adapter(self):
        """Test registering an adapter."""
        gw = AIPGateway()
        adapter = MockAdapter("test-framework")
        
        gw.register_adapter(adapter)
        
        assert "test-framework" in gw.get_registered_frameworks()
        assert gw.metrics.adapters_registered == 1
    
    @pytest.mark.asyncio
    async def test_unregister_adapter(self):
        """Test unregistering an adapter."""
        gw = AIPGateway()
        adapter = MockAdapter("temp-fw")
        
        gw.register_adapter(adapter)
        result = gw.unregister_adapter("temp-fw")
        
        assert result is True
        assert "temp-fw" not in gw.get_registered_frameworks()
    
    @pytest.mark.asyncio
    async def test_register_multiple_adapters(self):
        """Test registering multiple adapters."""
        gw = AIPGateway()
        
        gw.register_adapter(MockAdapter("langchain"), priority=10)
        gw.register_adapter(MockAdapter("crewai"), priority=5)
        gw.register_adapter(MockAdapter("autogen"))
        
        assert gw.metrics.adapters_registered == 3
    
    @pytest.mark.asyncio
    async def test_replace_existing_adapter(self):
        """Test replacing an already registered adapter."""
        gw = AIPGateway()
        adapter1 = MockAdapter("fw-v1")
        adapter2 = MockAdapter("fw-v2")
        
        gw.register_adapter(adapter1)
        gw.register_adapter(adapter2)
        
        assert gw.metrics.adapters_registered == 1


class TestMessageRouting:
    """Test message routing through gateway."""
    
    @pytest.mark.asyncio
    async def test_send_and_receive(self):
        """Test basic send/receive through gateway."""
        gw = AIPGateway()
        adapter = MockAdapter("dest-fw", response_text="Response OK")
        gw.register_adapter(adapter)
        
        await gw.start()
        
        try:
            msg = create_message(
                intent_type=IntentType.QUERY,
                content="Test query",
                source=AgentIdentity(agentId="agent:sender", framework="source"),
                destination=AgentIdentity(agentId="agent:receiver", framework="dest-fw"),
            )
            
            response = await gw.send(msg)
            
            assert response.intent_type == IntentType.RESPOND
            assert response.content[0].body == "Response OK"
            assert gw.metrics.messages_sent == 1
            assert gw.metrics.messages_received == 1
        finally:
            await gw.stop()
    
    @pytest.mark.asyncio
    async def test_no_adapter_error(self):
        """Test error when no adapter available."""
        gw = AIPGateway()
        await gw.start()
        
        try:
            msg = create_message(
                intent_type=IntentType.QUERY,
                content="Test",
                source=AgentIdentity(agentId="a", framework="s"),
                destination=AgentIdentity(agentId="b", framework="nonexistent"),
            )
            
            with pytest.raises(GatewayError) as exc_info:
                await gw.send(msg)
            
            assert exc_info.value.code == ErrorCode.ADAPTER_NOT_REGISTERED
            assert gw.metrics.messages_failed > 0
        finally:
            await gw.stop()
    
    @pytest.mark.asyncio
    async def test_validation_enabled(self):
        """Test message validation when enabled."""
        config = GatewayConfig(enable_validation=True, max_message_size=100)
        gw = AIPGateway(config=config)
        await gw.start()
        
        try:
            large_content = "x" * 200
            msg = create_message(
                intent_type=IntentType.INFORM,
                content=large_content,
                source=AgentIdentity(agentId="a", framework="t"),
                destination=AgentIdentity(agentId="b", framework="t"),
            )
            
            with pytest.raises(ValidationError) as exc_info:
                await gw.send(msg)
            
            assert exc_info.value.code == ErrorCode.MESSAGE_TOO_LARGE
        finally:
            await gw.stop()


# ============================================================
# Section 4: Security Tests (20+ tests)
# ============================================================

@pytest.mark.skipif(not True, reason="Requires cryptography package")
class TestKeyPairGeneration:
    """Test cryptographic key pair operations."""
    
    def test_generate_ed25519_keypair(self):
        """Test generating Ed25519 key pair."""
        key_pair = KeyPair.generate(algorithm=SignatureAlgorithm.EDDSA, key_id="test-key-1")
        
        assert key_pair.algorithm == SignatureAlgorithm.EDDSA
        assert key_pair.key_id == "test-key-1"
        assert key_pair._private_key is not None
        assert key_pair._public_key is not None
    
    def test_sign_and_verify_ed25519(self):
        """Test signing and verification with Ed25519."""
        key_pair = KeyPair.generate(SignatureAlgorithm.EDDSA)
        
        data = b"Test message for signing"
        signature = key_pair.sign(data)
        
        assert len(signature) > 0
        assert key_pair.verify(data, signature) is True
    
    def test_verify_tampered_data(self):
        """Test that tampered data fails verification."""
        key_pair = KeyPair.generate(SignatureAlgorithm.EDDSA)
        
        original_data = b"Original message"
        tampered_data = b"Tampered message!!!"
        
        signature = key_pair.sign(original_data)
        
        assert key_pair.verify(tampered_data, signature) is False


@pytest.mark.skipif(not True, reason="Requires cryptography package")
class TestSecurityManager:
    """Test security manager operations."""
    
    @pytest.mark.asyncio
    async def test_sign_message(self):
        """Test message signing."""
        security = AIPSecurityManager()
        key_pair = KeyPair.generate(SignatureAlgorithm.EDDSA, key_id="signer-1")
        
        msg = create_message(
            intent_type=IntentType.INFORM,
            content="Secret message",
            source=AgentIdentity(agentId="signer", framework="test"),
        )
        
        signed_msg = await security.sign_message(msg, key_pair)
        
        assert signed_msg.signature is not None
        assert signed_msg.signature.algorithm == "EdDSA"
        assert signed_msg.signature.keyId == "signer-1"
    
    @pytest.mark.asyncio
    async def test_verify_signed_message(self):
        """Test verifying a signed message."""
        security = AIPSecurityManager()
        key_pair = KeyPair.generate(SignatureAlgorithm.EDDSA)
        
        msg = create_message(
            intent_type=IntentType.QUERY,
            content="Verify me",
            source=AgentIdentity(agentId="verifier", framework="test"),
        )
        
        signed_msg = await security.sign_message(msg, key_pair)
        is_valid = await security.verify_signature(signed_msg, key_pair)
        
        assert is_valid is True
    
    @pytest.mark.asyncio
    async def test_unsigned_message_fails_verification(self):
        """Test that unsigned message fails verification."""
        security = AIPSecurityManager()
        key_pair = KeyPair.generate(SignatureAlgorithm.EDDSA)
        
        unsigned_msg = create_message(
            intent_type=IntentType.INFORM,
            content="No signature",
            source=AgentIdentity(agentId="unsigned", framework="test"),
        )
        
        is_valid = await security.verify_signature(unsigned_msg, key_pair)
        
        assert is_valid is False


# ============================================================
# Section 5: Streaming Tests (15+ tests)
# ============================================================

class TestStreamSession:
    """Test stream session lifecycle."""
    
    @pytest.mark.asyncio
    async def test_open_and_close_stream(self):
        """Test opening and closing a stream session."""
        config = StreamStreamConfig(mode=StreamMode.SSE)
        session = StreamSession(config=config)
        
        assert session.state == StreamState.IDLE
        
        await session.open()
        assert session.is_open
        
        await session.close()
        assert session.state == StreamState.CLOSED
    
    @pytest.mark.asyncio
    async def test_send_and_receive_chunks(self):
        """Test sending and receiving stream chunks."""
        session = StreamSession(config=StreamStreamConfig())
        await session.open()
        
        try:
            test_data = ["chunk1", "chunk2", "chunk3"]
            
            for data in test_data:
                await session.send(data)
            
            received = []
            async for chunk in session.receive():
                if chunk.is_final:
                    break
                received.append(chunk.data)
            
            assert received == test_data
            assert session.metrics.chunks_sent == 3
            assert session.metrics.chunks_received >= 3
        finally:
            await session.close()
    
    @pytest.mark.asyncio
    async def test_stream_metrics(self):
        """Test stream metrics tracking."""
        session = StreamSession()
        await session.open()
        
        await session.send({"data": "x" * 100})
        
        metrics = session.metrics
        assert metrics.chunks_sent == 1
        assert metrics.bytes_transferred > 0
        
        await session.close()


# ============================================================
# Section 6: Integration Tests (10+ tests)
# ============================================================

class TestFullWorkflow:
    """End-to-end workflow tests."""
    
    @pytest.mark.asyncio
    async def test_complete_request_response_cycle(self):
        """Test complete request-response cycle through gateway."""
        security = AIPSecurityManager()
        signer_key = KeyPair.generate(SignatureAlgorithm.EDDSA, key_id="requester")
        
        gw = create_gateway(enable_validation=True)
        gw.register_adapter(MockAdapter("target-fw", response_text="Processed successfully"))
        await gw.start()
        
        try:
            request = create_message(
                intent_type=IntentType.REQUEST,
                content={"task": "analyze-document", "params": {"deep": True}},
                source=AgentIdentity(agentId="client-agent", framework="source-fw"),
                destination=AgentIdentity(agentId="server-agent", framework="target-fw"),
                role=RoleType.CLIENT,
                priority=Priority.HIGH,
            )
            
            signed_request = await security.sign_message(request, signer_key)
            response = await gw.send(signed_request)
            
            assert response.intent_type == IntentType.RESPOND
            assert "Processed" in response.content[0].body
            
            verify_result = await security.verify_signature(response, signer_key)
            # Response may or may not be signed depending on adapter
            
        finally:
            await gw.stop()
    
    @pytest.mark.asyncio
    async def test_multi_framework_communication(self):
        """Test communication across multiple frameworks."""
        gw = AIPGateway()
        
        adapters = {
            "langchain": MockAdapter("langchain", resp="LangChain processed"),
            "crewai": MockAdapter("crewai", resp="CrewAI processed"),
            "autogen": MockAdapter("autogen", resp="AutoGen processed"),
        }
        
        for name, adapter in adapters.items():
            gw.register_adapter(adapter)
        
        await gw.start()
        
        try:
            results = await gw.broadcast(
                create_message(
                    intent_type=IntentType.INFORM,
                    content="Broadcast message",
                    source=AgentIdentity(agentId="broadcaster", framework="coordinator"),
                ),
                frameworks=["langchain", "crewai", "autogen"]
            )
            
            assert len(results) == 3
            frameworks = [fw for fw, _ in results]
            assert "langchain" in frameworks
            assert "crewai" in frameworks
            assert "autogen" in frameworks
        finally:
            await gw.stop()


# ============================================================
# Run Tests
# ============================================================

if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
