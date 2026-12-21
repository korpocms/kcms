<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * Who holds the setup: the SHA-256 hash of the claim token in the
 * claimant's cookie, and the fingerprint of the code it was claimed with.
 */
final readonly class SetupClaim
{
    public function __construct(
        public string $tokenHash,
        public string $codeFingerprint,
    ) {}
}
