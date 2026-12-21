<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

enum IndexRejected implements VerifyIndexFailure
{
    /** The stored root key of the source is not an Ed25519 public key. */
    case InvalidTrustedRootKey;

    /** The signature envelope is larger than an envelope can be. */
    case EnvelopeTooLarge;

    /** The signature envelope is not valid JSON, or nested too deeply. */
    case EnvelopeNotJson;

    /** The signature envelope is not a JSON object. */
    case EnvelopeNotObject;

    /** The envelope has a format this version does not know. */
    case UnsupportedEnvelopeFormat;

    /** The envelope lacks fields or has unknown ones. */
    case InvalidEnvelopeFields;

    /** The certificate is not a JSON object. */
    case CertificateNotObject;

    /** The certificate lacks fields or has unknown ones. */
    case InvalidCertificateFields;

    /** The key version is not a positive integer. */
    case InvalidKeyVersion;

    /** The certified public key is not canonical Base64 of an Ed25519 key. */
    case InvalidCertifiedKey;

    /** The certificate signature is not canonical Base64 of a signature. */
    case InvalidCertificateSignatureEncoding;

    /** The index signature is not canonical Base64 of a signature. */
    case InvalidIndexSignatureEncoding;

    /** The root key did not sign the signing key certificate. */
    case InvalidCertificate;

    /** The certified signing key did not sign these index bytes. */
    case InvalidSignature;

    /** The signed index is not valid JSON, or nested too deeply. */
    case IndexNotJson;

    /** The signed index is not a JSON object. */
    case IndexNotObject;

    /** The signed index has a format this version does not know. */
    case UnsupportedIndexFormat;

    /** The repository of the index is not a non-empty string. */
    case InvalidRepository;

    /** The sequence of the index is not a positive integer. */
    case InvalidSequence;

    /** The packages of the index are not a list. */
    case PackagesNotList;

    /** The expiry of the index is not an RFC 3339 UTC time. */
    case InvalidExpiry;
}
