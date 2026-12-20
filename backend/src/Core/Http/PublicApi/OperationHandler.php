<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * Handles one version of one API operation (ADR 032).
 */
interface OperationHandler
{
    /**
     * @throws HttpProblem for an error response
     */
    public function handle(Request $request): Response;
}
