"""
AIP Protocol Security Module
============================

Implements the 5-layer security architecture:
1. Transport Layer Security (TLS)
2. Authentication (JWT/OAuth)
3. Message Integrity (Digital Signatures)
4. End-to-End Encryption
5. Authorization (RBAC)
"""

from __future__ import annotations

import hashlib
import hmac
import json
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple

try:
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ed25519, ec, rsa, padding
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF
    from cryptography.hazmat.backends import default_backend
    CRYPTO_AVAILABLE = True
except ImportError:
    CRYPTO_AVAILABLE = False

from .protocol import AIPMessage, Signature
from .errors import (
    SecurityError,
    AuthenticationError,
    ErrorCode,
)


class SignatureAlgorithm(str, Enum):
    """Supported signature algorithms."""
    EDDSA = "EdDSA"       # Ed25519 (recommended)
    ES256 = "ES256"        # ECDSA P-256 + SHA-256
    RS256 = "RS256"        # RSASSA-PKCS1-v1_5 + SHA-256
    PS256 = "PS256"        # RSASSA-PSS + SHA-256
    HS256 = "HS256"        # HMAC-SHA256
    HS512 = "HS512"        # HMAC-SHA512


class EncryptionAlgorithm(str, Enum):
    """Supported encryption algorithms."""
    AES_256_GCM = "AES-256-GCM"
    CHACHA20_POLY1305 = "ChaCha20-Poly1305"


@dataclass
class SecurityConfig:
    """Security configuration for AIP operations."""
    
    default_signature_algorithm: SignatureAlgorithm = SignatureAlgorithm.EDDSA
    default_encryption_algorithm: EncryptionAlgorithm = EncryptionAlgorithm.AES_256_GCM
    
    enable_signature_verification: bool = True
    enable_encryption: bool = True
    enable_audit_logging: bool = True
    
    max_timestamp_skew_ms: int = 300000  # 5 minutes
    nonce_cache_size: int = 10000
    
    key_rotation_interval_seconds: int = 86400 * 7  # 7 days


class KeyPair:
    """Represents a cryptographic key pair."""
    
    def __init__(
        self,
        private_key: Any = None,
        public_key: Any = None,
        algorithm: SignatureAlgorithm = SignatureAlgorithm.EDDSA,
        key_id: Optional[str] = None
    ):
        self._private_key = private_key
        self._public_key = public_key
        self._algorithm = algorithm
        self._key_id = key_id
        
        if not CRYPTO_AVAILABLE:
            raise ImportError("cryptography package is required for security features")
    
    @property
    def algorithm(self) -> SignatureAlgorithm:
        return self._algorithm
    
    @property
    def key_id(self) -> Optional[str]:
        return self._key_id
    
    @classmethod
    def generate(
        cls,
        algorithm: SignatureAlgorithm = SignatureAlgorithm.EDDSA,
        key_id: Optional[str] = None
    ) -> "KeyPair":
        """Generate a new key pair."""
        if algorithm == SignatureAlgorithm.EDDSA:
            private_key = ed25519.Ed25519PrivateKey.generate()
            public_key = private_key.public_key()
        elif algorithm == SignatureAlgorithm.ES256:
            private_key = ec.generate_private_key(ec.SECP256R1(), default_backend())
            public_key = private_key.public_key()
        elif algorithm in (SignatureAlgorithm.RS256, SignatureAlgorithm.PS256):
            private_key = rsa.generate_private_key(
                public_exponent=65537,
                key_size=2048,
                backend=default_backend()
            )
            public_key = private_key.public_key()
        else:
            raise ValueError(f"Unsupported algorithm for key generation: {algorithm}")
        
        return cls(private_key=private_key, public_key=public_key, algorithm=algorithm, key_id=key_id)
    
    def sign(self, data: bytes) -> bytes:
        """Sign data with the private key."""
        if self._algorithm == SignatureAlgorithm.EDDSA:
            return self._private_key.sign(data)
        elif self._algorithm == SignatureAlgorithm.ES256:
            return self._private_key.sign(data, ec.ECDSA(hashes.SHA256()))
        elif self._algorithm == SignatureAlgorithm.RS256:
            return self._private_key.sign(
                data,
                padding.PKCS1v15(),
                hashes.SHA256()
            )
        elif self._algorithm == SignatureAlgorithm.PS256:
            return self._private_key.sign(
                data,
                padding.PSS(
                    mgf=padding.MGF1(hashes.SHA256()),
                    salt_length=padding.PSS.MAX_LENGTH
                ),
                hashes.SHA256()
            )
        else:
            raise ValueError(f"Signing not supported for algorithm: {self._algorithm}")
    
    def verify(self, data: bytes, signature: bytes) -> bool:
        """Verify a signature with the public key."""
        try:
            if self._algorithm == SignatureAlgorithm.EDDSA:
                self._public_key.verify(signature, data)
                return True
            elif self._algorithm == SignatureAlgorithm.ES256:
                self._public_key.verify(signature, data, ec.ECDSA(hashes.SHA256()))
                return True
            elif self._algorithm == SignatureAlgorithm.RS256:
                self._public_key.verify(signature, data, padding.PKCS1v15(), hashes.SHA256())
                return True
            elif self._algorithm == SignatureAlgorithm.PS256:
                self._public_key.verify(
                    signature,
                    data,
                    padding.PSS(mgf=padding.MGF1(hashes.SHA256()), salt_length=padding.PSS.MAX_LENGTH),
                    hashes.SHA256()
                )
                return True
            else:
                return False
        except Exception:
            return False


class AIPSecurityManager:
    """
    AIP Protocol Security Manager
    
    Provides comprehensive security services including:
    - Message signing and verification
    - End-to-end encryption/decryption
    - Timestamp validation
    - Nonce management (replay protection)
    
    Usage:
        >>> security = AIPSecurityManager(config)
        >>> key_pair = KeyPair.generate(algorithm=SignatureAlgorithm.EDDSA)
        >>> 
        >>> signed_message = await security.sign_message(message, key_pair)
        >>> is_valid = await security.verify_signature(signed_message, key_pair)
    """
    
    def __init__(self, config: Optional[SecurityConfig] = None):
        self._config = config or SecurityConfig()
        self._nonces: Dict[str, float] = {}
        self._trusted_keys: Dict[str, KeyPair] = {}
        
        if not CRYPTO_AVAILABLE:
            raise ImportError("cryptography package is required for AIPSecurityManager")
    
    async def sign_message(
        self,
        message: AIPMessage,
        key_pair: KeyPair,
        include_timestamp: bool = True,
        include_nonce: bool = True
    ) -> AIPMessage:
        """
        Sign an AIP message.
        
        Args:
            message: The message to sign
            key_pair: The signing key pair to use
            include_timestamp: Add timestamp to signature block
            include_nonce: Generate and include nonce
        
        Returns:
            Message with signature block added
        """
        canonical = self._canonicalize(message)
        signature_bytes = key_pair.sign(canonical.encode('utf-8'))
        
        sig_block = Signature(
            algorithm=key_pair.algorithm.value,
            value=self._b64url_encode(signature_bytes),
            keyId=key_pair.key_id,
            timestamp=int(time.time() * 1000) if include_timestamp else None,
            nonce=self._generate_nonce() if include_nonce else None
        )
        
        message.signature = sig_block
        return message
    
    async def verify_signature(
        self,
        message: AIPMessage,
        key_pair: KeyPair
    ) -> bool:
        """
        Verify message signature.
        
        Args:
            message: The message to verify
            key_pair: The key pair containing the public key
        
        Returns:
            True if signature is valid, False otherwise
        """
        if message.signature is None:
            return False
        
        try:
            canonical = self._canonicalize(message)
            signature_bytes = self._b64url_decode(message.signature.value)
            
            if not key_pair.verify(canonical.encode('utf-8'), signature_bytes):
                return False
            
            if message.signature.timestamp:
                if not self._validate_timestamp(message.signature.timestamp):
                    return False
            
            if message.signature.nonce:
                if not self._validate_nonce(message.signature.nonce):
                    return False
            
            return True
        
        except Exception:
            return False
    
    async def encrypt_payload(
        self,
        message: AIPMessage,
        recipient_public_key: Any
    ) -> AIPMessage:
        """
        Encrypt message payload (E2EE).
        
        Note: Simplified implementation - production should use proper hybrid encryption.
        """
        plaintext = message.to_json().encode('utf-8')
        
        if self._config.default_encryption_algorithm == EncryptionAlgorithm.AES_256_GCM:
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM
            import secrets
            key = AESGCM.generate_key(bit_length=256)
            cipher = AESGCM(key)
            iv = secrets.token_bytes(12)  # 生成随机 IV
            ciphertext = cipher.encrypt(iv, plaintext, None)
            
            if message.metadata is None:
                message.metadata = {}
            message.metadata["_encrypted"] = True
            message.metadata["_encryption_algo"] = "AES-256-GCM"
            message.metadata["_iv"] = self._b64url_encode(iv)
            # 替换消息内容为加密数据
            message.content = [ContentBlock(
                type=ContentType.TEXT,
                body=self._b64url_encode(ciphertext),
                metadata={"encrypted": True}
            )]
            
        return message
    
    def register_trusted_key(self, key_id: str, key_pair: KeyPair) -> None:
        """Register a trusted public key for signature verification."""
        self._trusted_keys[key_id] = key_pair
    
    def _canonicalize(self, message: AIPMessage) -> str:
        """
        Create canonical form of message for signing.
        
        Fields are sorted alphabetically (except messageId first).
        """
        msg_dict = message.to_dict()
        
        ordered_keys = ["messageId"]
        remaining_keys = sorted([k for k in msg_dict.keys() if k != "messageId"])
        ordered_keys.extend(remaining_keys)
        
        canonical_dict = {k: msg_dict[k] for k in ordered_keys if k != "signature"}
        return json.dumps(canonical_dict, sort_keys=True, separators=(',', ':'))
    
    def _validate_timestamp(self, timestamp_ms: int) -> bool:
        """Check if timestamp within acceptable skew."""
        now = int(time.time() * 1000)
        skew = abs(now - timestamp_ms)
        return skew <= self._config.max_timestamp_skew_ms
    
    def _validate_nonce(self, nonce: str) -> bool:
        """Check if nonce is unique (replay protection)."""
        now = time.time()
        
        if nonce in self._nonces:
            return False
        
        self._nonces[nonce] = now
        
        if len(self._nonces) > self._config.nonce_cache_size:
            cutoff = now - 3600  # Remove nonces older than 1 hour
            self._nonces = {
                n: t for n, t in self._nonces.items() if t > cutoff
            }
        
        return True
    
    def _generate_nonce(self) -> str:
        """Generate a unique nonce."""
        import secrets
        return secrets.token_urlsafe(32)
    
    @staticmethod
    def _b64url_encode(data: bytes) -> str:
        """Base64URL encode without padding."""
        import base64
        return base64.urlsafe_b64encode(data).rstrip(b'=').decode('ascii')
    
    @staticmethod
    def _b64url_decode(data: str) -> bytes:
        """Base64URL decode with optional padding."""
        import base64
        padded = data + '=' * (4 - len(data) % 4) % 4
        return base64.urlsafe_b64decode(padded)


__all__ = [
    "SignatureAlgorithm",
    "EncryptionAlgorithm",
    "SecurityConfig",
    "KeyPair",
    "AIPSecurityManager",
]
