<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * Registers the API operations of a feature. Each feature's API entry
 * (<Feature>ApiEntry in Presentation/Api, ADR 026) implements it and
 * creates a controller only when its operation is requested.
 */
interface ApiRoutes
{
    public function registerRoutes(OperationRegistry $operations): void;
}
