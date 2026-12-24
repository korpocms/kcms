<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The storage the Dateiablage uses.
 */
final readonly class UsageView
{
    /**
     * @param list<RootUsageView> $roots     every root by name
     * @param null|int            $freeBytes null where the host does not tell
     */
    public function __construct(
        public array $roots,
        public ?int $freeBytes,
    ) {}
}
