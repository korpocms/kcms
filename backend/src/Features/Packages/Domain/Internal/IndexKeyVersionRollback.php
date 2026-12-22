<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * The signing key is older than one already accepted for the source.
 */
final readonly class IndexKeyVersionRollback implements VerifyIndexFailure
{
    public function __construct(
        public int $keyVersion,
        public int $acceptedKeyVersion,
    ) {}
}
