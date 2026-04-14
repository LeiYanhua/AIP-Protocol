# AIP Protocol - Formal Grammar Specification

> **Document Type**: ABNF Formal Definition  
> **Based on**: RFC 5234 (Augmented BNF for Syntax Specifications)  
> **Protocol Version**: AIP v1.0.0  
> **Status**:   dev

---

## 1. Introduction

This document provides the **formal grammar definition** for the AIP (Agent Interoperability Protocol) using **ABNF (Augmented Backus-Naur Form)** as defined in [RFC 5234](https://tools.ietf.org/html/rfc5234).

This specification is **normative** - implementations MUST conform to this grammar to be considered compliant.

### 1.1 Terminology

The key words "**MUST**", "**MUST NOT**", "**REQUIRED**", "**SHALL**", "**SHALL NOT**",
"**SHOULD**", "**SHOULD NOT**", "**RECOMMENDED**", "**MAY**", and
"**OPTIONAL**" in this document are to be interpreted as described in
[RFC 2119](https://tools.ietf.org/html/rfc2119).

### 1.2 Notation Conventions

- `rule = definition` : Rule definition
- `*element` : Zero or more
- `n*m element` : n to m occurrences
- `[element]` : Optional (zero or one)
- `(elem1 / elem2)` : Alternative (one of)
- `"literal"` : Literal string
- `%xHH` : Hexadecimal byte value
- `; comment` : Comment

---

## 2. Core Imports

```abnf
; Import core rules from RFC 5234 Appendix B
CR              = %x0D
LF              = %x0A
CRLF            = CR LF
DIGIT           = %x30-39
ALPHA           = %x41-5A / %x61-7A
HEXDIG          = DIGIT / "A" / "B" / "C" / "D" / "E" / "F"
WSP             = SP / HTAB
SP              = %x20
HTAB            = %x09
VCHAR           = %x21-7E
DQUOTE          = %x22
```

---

## 3. Message Format (JSON-based Textual Representation)

### 3.1 Top-Level Structure

```abnf
aip-message      = envelope payload [signature]

envelope        = "{" envelope-field *("," envelope-field) "}"
payload         = "{" payload-field *("," payload-field) "}"
signature       = "{" signature-field *("," signature-field) "}"
```

### 3.2 Envelope Fields

```abnf
envelope-field  = version-field /
                  message-id-field /
                  timestamp-field /
                  source-field /
                  destination-field /
                  intent-type-field /
                  role-field /
                  metadata-field /
                  correlation-id-field /
                  reply-to-field /
                  ttl-field /
                  priority-field /
                  custom-envelope-field

version-field   = "\"version\"" ":" string-value
message-id-field = "\"messageId\"" ":" string-value
timestamp-field = "\"timestamp\"" ":" number-value
source-field    = "\"source\"" ":" agent-identity
destination-field = "\"destination\"" ":" agent-identity
intent-type-field = "\"intentType\"" ":" intent-type-value
role-field      = "\"role\"" ":" role-type-value
metadata-field  = "\"metadata\"" ":" object-value
correlation-id-field = "\"correlationId\"" ":" string-value
reply-to-field  = "\"replyTo\"" ":" string-value
ttl-field       = "\"ttl\"" ":" number-value
priority-field  = "\"priority\"" ":" priority-value
custom-envelope-field = string-value ":" value
```

### 3.3 Agent Identity

```abnf
agent-identity  = "{"
                    "\"agentId\"" ":" string-value ","
                    "\"framework\"" ":" framework-name
                    ["," "\"capabilities\"":" "[" capability *("," capability) "]"]
                  "}"

framework-name  = string-value ; e.g., "langchain", "crewai", "autogen"
capability      = string-value ; e.g., "tool-use", "code-execution"
```

### 3.4 Intent Types (28 types)

```abnf
intent-type-value = inform-intent /
                   query-intent /
                   request-intent /
                   command-intent /
                   respond-intent /
                   acknowledge-intent /
                   reject-intent /
                   negotiate-intent /
                   propose-intent /
                   commit-intent /
                   subscribe-intent /
                   unsubscribe-intent /
                   publish-intent /
                   notify-intent /
                   error-intent /
                   heartbeat-intent /
                   handshake-intent /
                   goodbye-intent /
                   redirect-intent /
                   delegate-intent /
                   escalate-intent /
                   approve-intent /
                   deny-intent /
                   cancel-intent /
                   complete-intent /
                   fail-intent /
                   progress-intent /
                   status-request-intent /
                   discovery-intent

inform-intent          = "\"INFORM\""
query-intent           = "\"QUERY\""
request-intent         = "\"REQUEST\""
command-intent         = "\"COMMAND\""
respond-intent         = "\"RESPOND\""
acknowledge-intent     = "\"ACKNOWLEDGE\""
reject-intent          = "\"REJECT\""
negotiate-intent       = "\"NEGOTIATE\""
propose-intent         = "\"PROPOSE\""
commit-intent          = "\"COMMIT\""
subscribe-intent       = "\"SUBSCRIBE\""
unsubscribe-intent     = "\"UNSUBSCRIBE\""
publish-intent         = "\"PUBLISH\""
notify-intent          = "\"NOTIFY\""
error-intent           = "\"ERROR\""
heartbeat-intent       = "\"HEARTBEAT\""
handshake-intent       = "\"HANDSHAKE\""
goodbye-intent         = "\"GOODBYE\""
redirect-intent        = "\"REDIRECT\""
delegate-intent        = "\"DELEGATE\""
escalate-intent        = "\"ESCALATE\""
approve-intent         = "\"APPROVE\""
deny-intent            = "\"DENY\""
cancel-intent          = "\"CANCEL\""
complete-intent        = "\"COMPLETE\""
fail-intent            = "\"FAIL\""
progress-intent        = "\"PROGRESS\""
status-request-intent  = "\"STATUS_REQUEST\""
discovery-intent       = "\"DISCOVERY\""
```

### 3.5 Role Types (12 types)

```abnf
role-type-value = coordinator-role /
                 executor-role /
                 observer-role /
                 mediator-role /
                 expert-role /
                 learner-role /
                 supervisor-role /
                 worker-role /
                 client-role /
                 server-role /
                 peer-role /
                 system-role

coordinator-role = "\"COORDINATOR\""
executor-role    = "\"EXECUTOR\""
observer-role    = "\"OBSERVER\""
mediator-role    = "\"MEDIATOR\""
expert-role      = "\"EXPERT\""
learner-role     = "\"LEARNER\""
supervisor-role  = "\"SUPERVISOR\""
worker-role      = "\"WORKER\""
client-role      = "\"CLIENT\""
server-role      = "\"SERVER\""
peer-role        = "\"PEER\""
system-role      = "\"SYSTEM\""
```

### 3.6 Priority Levels

```abnf
priority-value  = "\"low\"" / "\"normal\"" / "\"high\"" / "\"critical\"
```

---

## 4. Payload Structure

### 4.1 Content Blocks

```abnf
payload-field   = content-field /
                  context-field /
                  attachments-field /
                  streaming-field /
                  custom-payload-field

content-field   = "\"content\"" ":" "[" content-block *("," content-block) "]"

content-block   = "{"
                    "\"type\"" ":" content-type ","
                    "\"body\"" ":" body-value
                    ["," "\"encoding\"" ":" encoding-value]
                    [,"\"language\"" ":" language-tag]
                    ["," "\"format\"" ":" format-spec]
                    ["," "\"metadata\"" ":" object-value]
                  "}"
```

### 4.2 Content Types

```abnf
content-type    = text-content /
                  data-content /
                  structured-content /
                  media-content /
                  binary-content /
                  reference-content

text-content    = "\"text\""
data-content    = "\"data\""
structured-content = "\"structured\""
media-content   = "\"image\"" / "\"audio\"" / "\"video\"" / "\"file\""
binary-content  = "\"binary\""
reference-content = "\"reference\""
```

### 4.3 Body Values

```abnf
body-value      = string-value / number-value / boolean-value /
                  null-value / array-value / object-value
```

### 4.4 Context Field

```abnf
context-field   = "\"context\"" ":" "{"
                    [conversation-id-field]
                    [thread-id-field]
                    [parent-message-id-field]
                    [session-data-field]
                    [state-snapshot-field]
                  "}"

conversation-id-field = "\"conversationId\"" ":" string-value
thread-id-field      = "\"threadId\"" ":" string-value
parent-message-id-field = "\"parentMessageId\"" ":" string-value
session-data-field   = "\"sessionData\"" ":" object-value
state-snapshot-field = "\"stateSnapshot\"" ":" object-value
```

### 4.5 Attachments

```abnf
attachments-field = "\"attachments\"" ":" "[" attachment *("," attachment) "]"

attachment      = "{"
                    "\"id\"" ":" string-value ","
                    "\"name\"" ":" string-value ","
                    "\"type\"" ":" mime-type ","
                    "\"size\"" ":" number-value ","
                    "\"url\"" ":" uri-reference
                    [,"\"hash\"" ":" hash-value]
                    [,"\"metadata\"" ":" object-value]
                  "}"
```

### 4.6 Streaming Metadata

```abnf
streaming-field = "\"streaming\"" ":" "{"
                    "\"enabled\"" ":" boolean-value ","
                    "\"mode\"" ":" stream-mode
                    [,"\"chunkSize\"" ":" number-value]
                    [,"\"compression\"" ":" compression-algo]
                  "}"

stream-mode      = "\"sse\"" / "\"websocket\"" / "\"chunked\""
compression-algo = "\"gzip\"" / "\"brotli\"" / "\"none\""
```

---

## 5. Signature and Security

### 5.1 Signature Block

```abnf
signature-field = algorithm-field /
                  value-field /
                  key-id-field /
                  timestamp-field /
                  nonce-field /
                  certificate-chain-field /
                  custom-signature-field

algorithm-field = "\"algorithm\"" ":" sig-algorithm
value-field     = "\"value\"" ":" string-value  ; Base64URL-encoded
key-id-field    = "\"keyId\"" ":" string-value
nonce-field     = "\"nonce\"" ":" string-value
certificate-chain-field = "\"certificateChain\"" ":" "[" string-value *("," string-value) "]"
custom-signature-field = string-value ":" value
```

### 5.2 Signature Algorithms

```abnf
sig-algorithm   = ed25519-algo /
                  es256-algo /
                  rs256-algo /
                  ps256-algo /
                  hmac-sha256-algo /
                  hmac-sha512-algo

ed25519-algo    = "\"EdDSA\""  ; Ed25519 curve
es256-algo      = "\"ES256\""  ; ECDSA P-256 + SHA-256
rs256-algo      = "\"RS256\""  ; RSASSA-PKCS1-v1_5 + SHA-256
ps256-algo      = "\"PS256\""  ; RSASSA-PSS + SHA-256
hmac-sha256-algo = "\"HS256\"" ; HMAC + SHA-256
hmac-sha512-algo = "\"HS512\"" ; HMAC + SHA-512
```

---

## 6. Primitive Data Types

### 6.1 Strings

```abnf
string-value    = DQUOTE *(%x20-21 / %x23-5B / %x5D-10FFFF) DQUOTE
                ; JSON string, escaped characters allowed
```

### 6.2 Numbers

```abnf
number-value    = int-value / float-value
int-value       = ["-"] 1*DIGIT
float-value     = ["-"] 1*DIGIT "." 1*DIGIT [exponent]
exponent       = ("e" / "E") ["+" / "-"] 1*DIGIT
```

### 6.3 Booleans and Null

```abnf
boolean-value   = "\"true\"" / "\"false\""
null-value      = "\"null\""
```

### 6.4 Objects and Arrays

```abnf
object-value    = "{" [member] *("," member) "}"
member          = string-value ":" value
array-value     = "[" [value] *("," value) "]"
value           = string-value / number-value / boolean-value /
                  null-value / object-value / array-value
```

### 6.5 Special Types

```abnf
uri-reference   = scheme ":" hier-part [ "?" query ] [ "#" fragment ]
scheme          = ALPHA *( ALPHA / DIGIT / "+" / "-" / "." )
mime-type       = type "/" subtype
type            = token
subtype         = token
token           = 1*(ALPHA / DIGIT / "!" / "#" / "$" / "&" / "'" /
                         "*" / "+" / "-" / "." / "^" / "_" / "`" / "|" / "~")
language-tag    = primary-tag *("-" subtag)
primary-tag     = 1*(ALPHA)
subtag          = 1*(ALPHA / DIGIT)
hash-value      = algorithm ":" hex-digest
hex-digest      = 1*HEXDIG
format-spec     = string-value ; e.g., "markdown", "html", "json"
encoding-value  = "\"utf-8\"" / "\"utf-16\"" / "\"ascii\"" / "\"base64\""
```

---

## 7. Binary Wire Format (Future Extension)

> **Note**: This section defines the binary serialization format for AIP messages,
> intended for high-performance scenarios. This is **informational** in v1.0,
> and will become **normative** in v1.2 when Protocol Buffers support is added.

### 7.1 Frame Structure

```abnf
binary-frame    = frame-header frame-body

frame-header    = magic-bytes version-byte flags-byte
                  length-field message-type-field
                  [extension-header]

magic-bytes     = %x41.49.50  ; "AIP" in ASCII
version-byte    = %x01        ; Protocol version 1
flags-byte      = 1*8BIT      ; Bit field (see Section 7.2)
length-field    = %x00-FF %x00-FF %x00-FF %x00-FF  ; 32-bit length (big-endian)
message-type-field = type-byte
```

### 7.2 Flag Bits

```abnf
8BIT            = BIT
BIT             = "0" / "1"

; Flag byte bit layout (MSB first):
; Bit 0: Compressed (gzip/brotli)
; Bit 1: Encrypted (E2EE)
; Bit 2: Signed
; Bit 3: Streaming chunk
; Bit 4: Has extensions
; Bit 5: Acknowledgment required
; Bit 6: High priority
; Bit 7: Reserved (MUST be 0)

flag-compressed  = BIT  ; Position 0
flag-encrypted   = BIT  ; Position 1
flag-signed      = BIT  ; Position 2
flag-streaming   = BIT  ; Position 3
flag-extension   = BIT  ; Position 4
flag-ack-required = BIT ; Position 5
flag-high-priority = BIT ; Position 6
flag-reserved    = BIT  ; Position 7 (MUST be "0")
```

### 7.3 Message Type Codes

```abnf
type-byte       = %x00-FF

; Well-known message types:
; 0x01: AIP_MESSAGE (standard message)
; 0x02: AIP_STREAM_START
; 0x03: AIP_STREAM_CHUNK
; 0x04: AIP_STREAM_END
; 0x05: AIP_HEARTBEAT
; 0x06: AIP_HANDSHAKE_REQUEST
; 0x07: AIP_HANDSHAKE_RESPONSE
; 0x08: AIP_ERROR
; 0x09: AIP_ACK
; 0x0A: AIP_GOODBYE
; 0x0B-0xFF: Reserved/Extension
```

---

## 8. Error Code Space

### 8.1 Error Response Format

```abnf
error-response  = error-code error-message
                  [error-details] [error-context]

error-code      = category-code "-" specific-code
category-code   = 1*4DIGIT          ; 1000-9999
specific-code   = 3DIGIT            ; 000-999
error-message   = string-value
error-details   = object-value
error-context   = object-value
```

### 8.2 Category Codes

```abnf
; Valid categories (from aip-error-codes.cjs):
category-code   = "1000" /  ; VALIDATION
                  "2000" /  ; AUTHENTICATION
                  "3000" /  ; AUTHORIZATION
                  "4000" /  ; TRANSPORT
                  "5000" /  ; PROTOCOL
                  "6000" /  ; GATEWAY
                  "7000" /  ; STREAMING
                  "8000" /  ; SECURITY
                  "9000"     ; SYSTEM
```

---

## 9. Version Negotiation

### 9.1 Version String Format

```abnf
version-string  = major-version "." minor-version "." patch-version
                  [pre-release] [build-metadata]

major-version   = 1*DIGIT
minor-version   = 1*DIGIT
patch-version   = 1*DIGIT
pre-release    = "-" identifier *("." identifier)
build-metadata = "+" identifier *("." identifier)
identifier      = *(ALPHA / DIGIT / "-")
```

### 9.2 Compatibility Matrix

```abnf
compat-entry    = from-version "->" to-version ":" compat-level
compat-level    = "\"full\"" / "\"partial\"" / "\"none\""
from-version    = version-string
to-version      = version-string
```

---

## 10. Security Considerations (Normative Reference)

Implementers MUST adhere to the security requirements specified in:

- [SECURITY_GUIDE.md](./SECURITY_GUIDE.md) - Comprehensive security best practices
- [SECURITY_ADVISORY.md](./SECURITY_ADVISORY.md) - Vulnerability response process

### 10.1 Required Security Headers

Every AIP message SHOULD include:

1. **Signature block** (Section 5) for integrity verification
2. **TTL field** (Section 3.2) for message expiration
3. **Correlation ID** for audit trail
4. **Timestamp** for replay attack prevention

### 10.2 Cryptographic Minimums

| Algorithm | Minimum Key Size | Recommended |
|-----------|------------------|-------------|
| Ed25519 | 256 bits | ✅ Default |
| RSA | 2048 bits | 4096 bits |
| ECDSA P-256 | 256 bits | ✅ Default |
| HMAC-SHA256 | 256 bits | ✅ Default |

---

## 11. IANA Considerations

> **Note to RFC Editor**: This section should be replaced with official IANA registry entries before publication.

### 11.1 AIP Intent Type Registry

The following table establishes the initial IANA registry for AIP Intent Types.

| Value | Name | Description | Reference |
|-------|------|-------------|-----------|
| INFORM | INFORM | Share information without expectation of response | [RFC-THIS] |
| QUERY | QUERY | Request information or clarification | [RFC-THIS] |
| REQUEST | REQUEST | Ask another agent to perform an action | [RFC-THIS] |
| COMMAND | COMMAND | Direct order with authority assertion | [RFC-THIS] |
| RESPOND | RESPOND | Reply to a previous message | [RFC-THIS] |
| ACKNOWLEDGE | ACKNOWLEDGE | Confirm receipt without full processing | [RFC-THIS] |
| REJECT | REFUSE | Decline to process a request | [RFC-THIS] |
| NEGOTIATE | NEGOTIATE | Propose terms for mutual agreement | [RFC-THIS] |
| PROPOSE | PROPOSE | Suggest a plan or solution | [RFC-THIS] |
| COMMIT | COMMIT | Bind to a previously negotiated agreement | [RFC-THIS] |
| SUBSCRIBE | SUBSCRIBE | Register interest in future updates | [RFC-THIS] |
| UNSUBSCRIBE | UNSUBSCRIBE | Cancel subscription | [RFC-THIS] |
| PUBLISH | PUBLISH | Broadcast information to subscribers | [RFC-THIS] |
| NOTIFY | NOTIFY | Push unsolicited update | [RFC-THIS] |
| ERROR | ERROR | Report failure condition | [RFC-THIS] |
| HEARTBEAT | HEARTBEAT | Keep-alive signal | [RFC-THIS] |
| HANDSHAKE | HANDSHAKE | Initialize secure session | [RFC-THIS] |
| GOODBYE | GOODBYE | Terminate session gracefully | [RFC-THIS] |
| REDIRECT | REDIRECT | Point to alternative endpoint/agent | [RFC-THIS] |
| DELEGATE | DELEGATE | Transfer responsibility to another agent | [RFC-THIS] |
| ESCALATE | ESCALATE | Elevate issue to higher authority | [RFC-THIS] |
| APPROVE | APPROVE | Grant permission for action | [RFC-THIS] |
| DENY | DENY | Refuse permission | [RFC-THIS] |
| CANCEL | CANCEL | Abort ongoing operation | [RFC-THIS] |
| COMPLETE | COMPLETE | Signal successful task completion | [RFC-THIS] |
| FAIL | FAIL | Signal task failure | [RFC-THIS] |
| PROGRESS | PROGRESS | Report partial completion status | [RFC-THIS] |
| STATUS_REQUEST | STATUS_REQUEST | Query current state | [RFC-THIS] |
| DISCOVERY | DISCOVERY | Find available agents/capabilities | [RFC-THIS] |

**Registration Procedures**: 
- Values 0x0001-0x001B (current): Standards Action [RFC 8126]
- Values 0x001C-0x00FF: Expert Review
- Values 0x0100-0xFFFF: First Come First Served

### 11.2 AIP Role Type Registry

| Value | Name | Description | Reference |
|-------|------|-------------|-----------|
| COORDINATOR | COORDINATOR | Orchestrates multi-agent workflows | [RFC-THIS] |
| EXECUTOR | EXECUTOR | Performs tasks as directed | [RFC-THIS] |
| OBSERVER | OBSERVER | Monitors without active participation | [RFC-THIS] |
| MEDIATOR | MEDIATOR | Resolves conflicts between agents | [RFC-THIS] |
| EXPERT | EXPERT | Provides domain-specific knowledge | [RFC-THIS] |
| LEARNER | LEARNER | Acquires knowledge from interactions | [RFC-THIS] |
| SUPERVISOR | SUPERVISOR | Oversees and validates work quality | [RFC-THIS] |
| WORKER | WORKER | Executes sub-tasks in parallel | [RFC-THIS] |
| CLIENT | CLIENT | Initiates requests | [RFC-THIS] |
| SERVER | SERVER | Responds to requests | [RFC-THIS] |
| PEER | PEER | Equal participant in collaboration | [RFC-THIS] |
| SYSTEM | SYSTEM | Infrastructure/metadata agent | [RFC-THIS] |

**Registration Procedures**: Expert Review [RFC 8126]

### 11.3 AIP Error Category Registry

| Range | Category | Description |
|-------|----------|-------------|
| 1000-1999 | Validation | Input validation failures |
| 2000-2999 | Authentication | Identity verification issues |
| 3000-3999 | Authorization | Permission/access control |
| 4000-4999 | Transport | Network/connectivity problems |
| 5000-5999 | Protocol | Protocol-level errors |
| 6000-6999 | Gateway | Routing/dispatch issues |
| 7000-7999 | Streaming | Stream management errors |
| 8000-8999 | Security | Security policy violations |
| 9000-9999 | System | Infrastructure/internal errors |

**Registration Procedures**: Standards Action [RFC 8126]

### 11.4 AIP Transport Registry

| Value | Name | Description | Status |
|-------|------|-------------|--------|
| 0x01 | HTTP/SSE | HTTP with Server-Sent Events | Current |
| 0x02 | WebSocket | Full-duplex over WS | Current |
| 0x03 | gRPC | HTTP/2 RPC (Planned v1.1) | Reserved |
| 0x04 | QUIC | UDP-based transport (Planned v1.2) | Reserved |
| 0x05 | MQTT | IoT-friendly pub/sub (Future) | Unassigned |
| 0x06-0xFF | - | Reserved for future use | Unassigned |

**Registration Procedures**: Standards Action [RFC 8126]

---

## 12. Implementation Notes

### 12.1 Parsing Strategy

Implementations SHOULD parse AIP messages using:

1. **Schema-first validation**: Validate against JSON Schema before ABNF parsing
2. **Streaming parsing**: For large payloads, use SAX-style parsing
3. **Strict mode vs. Lenient mode**: Support both for backward compatibility

### 12.2 Serialization Order

While JSON objects are technically unordered, for **canonicalization purposes**
(digital signatures), fields MUST be serialized in the following order:

1. Envelope fields (alphabetical, except messageId first)
2. Payload fields (content first, then other fields)
3. Signature fields (algorithm first)

Example canonical form:
```json
{
  "messageId": "...",
  "correlationId": "...",
  "destination": {...},
  "intentType": "QUERY",
  "metadata": {},
  "priority": "normal",
  "replyTo": "",
  "role": "PEER",
  "source": {...},
  "timestamp": 1234567890,
  "ttl": 3600,
  "version": "1.0.0"
}
```

### 12.3 Size Limits

| Component | Maximum Size | Rationale |
|-----------|--------------|-----------|
| Total message | 64 MB | Prevent DoS |
| Content body per block | 16 MB | Memory safety |
| Attachments total | 50 MB | Bandwidth conservation |
| Header fields | 8 KB | Processing efficiency |
| String values | 1 MB | Prevent abuse |
| Array elements | 10,000 | Performance protection |

---

## 13. Test Vectors

### 13.1 Minimal Valid Message

```json
{
  "version": "1.0.0",
  "messageId": "msg_001",
  "timestamp": 1700000000000,
  "source": {
    "agentId": "agent:a",
    "framework": "test"
  },
  "destination": {
    "agentId": "agent:b",
    "framework": "test"
  },
  "intentType": "INFORM",
  "role": "PEER",
  "content": [
    {
      "type": "text",
      "body": "Hello World"
    }
  ]
}
```

**Expected behavior**: Parse successfully, all fields valid

### 13.2 Message with All Optional Fields

[See test file: tests/conformance/aip-conformance.test.cjs - Section: Full Message Validation]

### 13.3 Invalid Messages (Must Reject)

1. Missing required field (`messageId`)
2. Invalid `intentType` value (`"INVALID_TYPE"`)
3. Negative `ttl` value
4. Malformed `agentIdentity` structure
5. Exceeds size limits

---

## 14. Security Considerations (Summary)

Full security analysis is provided in [SECURITY_GUIDE.md](./SECURITY_GUIDE.md).

Key points:

1. **Message Integrity**: Digital signatures prevent tampering
2. **Confidentiality**: End-to-end encryption protects sensitive content
3. **Authentication**: Agent identity verification via signatures
4. **Authorization**: Role-based access control (RBAC)
5. **Non-repudiation**: Timestamps + signatures provide accountability
6. **Replay Protection**: TTL + unique message IDs
7. **Forward Secrecy**: Ephemeral key exchange supported

---

## 15. References

### Normative References

- [RFC 2119] Bradner, S., "Key words for use in RFCs to Indicate Requirement Levels", BCP 14, RFC 2119, March 1997.
- [RFC 5234] Crocker, D. and P. Overell, "Augmented BNF for Syntax Specifications: ABNF", STD 68, RFC 5234, January 2008.
- [RFC 8126] Cotton, M., Leiba, B., and T. Narten, "Guidelines for Writing an IANA Considerations Section in RFCs", BCP 26, RFC 8126, June 2017.
- [RFC 8259] Bray, T., "The JavaScript Object Notation (JSON) Data Interchange Format", RFC 8259, December 2017.
- [RFC 7515] Jones, M., Bradley, J., and Sakimura, N., "JSON Web Signature (JWS)", RFC 7515, May 2015.

### Informative References

- [HTTP/2] Belshe, A., Peon, R., and Thomson, M., "Hypertext Transfer Protocol Version 2 (HTTP/2)", RFC 7540, May 2015.
- [gRPC] Google, Inc., "gRPC: A high performance open-source universal RPC framework", https://grpc.io.
- [WebSocket] Fette, I. and Melnikov, A., "The WebSocket Protocol", RFC 6455, December 2011.

---

## 16. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0.0 | 2026-04-14 | AIP Team | Initial formal grammar definition |

---

**End of Document**

*This document is part of the AIP Protocol v1.0.0 specification suite.*
*Contact: 381288868@qq.com*

