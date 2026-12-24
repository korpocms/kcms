<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * Adds the figures of a request to the aggregate of its hour and
 * operation (ADR 045). The kernel calls it once per request, after the
 * response has been sent.
 */
interface AggregateSink
{
    #[\NoDiscard]
    public function add(RequestMeasurement $measurement): ?AddAggregateFailure;
}
