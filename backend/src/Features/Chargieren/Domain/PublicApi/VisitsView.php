<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * Every Chargiertermin of a host.
 */
final readonly class VisitsView
{
    /**
     * @param list<VisitView> $visits newest first
     */
    public function __construct(
        public string $timeZone,
        public array $visits,
    ) {}
}
