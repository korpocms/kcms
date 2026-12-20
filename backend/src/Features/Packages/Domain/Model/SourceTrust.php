<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * What an installation trusts and remembers about one repository source
 * (ADR 016): the root key the administrator trusted, and the highest
 * sequence and key version it has accepted. A new source starts at zero.
 */
final readonly class SourceTrust
{
    /**
     * @param string $rootPublicKey Base64-encoded Ed25519 public key
     */
    public function __construct(
        public string $rootPublicKey,
        public int $highestSequence = 0,
        public int $highestKeyVersion = 0,
    ) {}
}
