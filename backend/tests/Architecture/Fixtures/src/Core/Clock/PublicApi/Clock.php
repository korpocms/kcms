<?php

declare(strict_types=1);

namespace Kcms\Core\Clock\PublicApi;

interface Clock
{
    public function now(): \DateTimeImmutable;
}
