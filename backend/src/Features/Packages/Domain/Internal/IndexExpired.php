<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * The index carries an expiry that has passed.
 */
final readonly class IndexExpired implements VerifyIndexFailure
{
    public function __construct(public \DateTimeImmutable $expires) {}
}
