<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * A Chargiertermin as the page of its host lists it. The day has the form
 * YYYY-MM-DD in the instance's time zone.
 */
final readonly class VisitView
{
    public function __construct(
        public string $id,
        public string $slug,
        public string $date,
        public string $name,
        public bool $isCancelled,
        public int $participantCount,
    ) {}
}
