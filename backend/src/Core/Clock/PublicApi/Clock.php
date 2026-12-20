<?php

declare(strict_types=1);

namespace Kcms\Core\Clock\PublicApi;

/**
 * The current time. Code that needs the time receives a clock instead of
 * calling time() or creating "now" itself, so tests can fix the time.
 */
interface Clock
{
    public function now(): \DateTimeImmutable;
}
