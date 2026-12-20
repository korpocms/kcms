<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * Why a repository index was not accepted (ADR 016). Every case fails closed:
 * nothing from the rejected index is used or stored.
 */
enum IndexRejection: string
{
    /** The stored root key of the source is not an Ed25519 public key. */
    case InvalidTrustedRootKey = 'invalid-trusted-root-key';

    /** The signature file is not a well-formed envelope. */
    case MalformedEnvelope = 'malformed-envelope';

    /** The envelope has a format this version does not know. */
    case UnsupportedEnvelopeFormat = 'unsupported-envelope-format';

    /** The root key did not sign the signing key certificate. */
    case InvalidCertificate = 'invalid-certificate';

    /** The signing key is older than one already accepted for the source. */
    case KeyVersionRollback = 'key-version-rollback';

    /** The certified signing key did not sign these index bytes. */
    case InvalidSignature = 'invalid-signature';

    /** The signed index is not a well-formed index. */
    case MalformedIndex = 'malformed-index';

    /** The signed index has a format this version does not know. */
    case UnsupportedIndexFormat = 'unsupported-index-format';

    /** The index belongs to another repository than the source expects. */
    case RepositoryMismatch = 'repository-mismatch';

    /** The index is older than one already accepted for the source. */
    case SequenceRollback = 'sequence-rollback';

    /** The index carries an expiry that has passed. */
    case Expired = 'expired';
}
