<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * Handles one version of one API operation (ADR 032). Errors are answered
 * with a problem response (Problem::toResponse()), never thrown (ADR 037).
 */
interface OperationHandler
{
    public function handle(Request $request): Response;
}
