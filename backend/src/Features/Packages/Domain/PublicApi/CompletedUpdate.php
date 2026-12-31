<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * An update that was installed.
 */
final readonly class CompletedUpdate
{
    public function __construct(
        public string $version,
        public \DateTimeImmutable $at,
    ) {}
}
