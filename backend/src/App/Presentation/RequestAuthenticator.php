<?php

declare(strict_types=1);

namespace Kcms\App\Presentation;

use Kcms\Core\Http\PublicApi\Request;

/**
 * Resolves the principal of an API request and hands it to core Security
 * (ADR 027). App/Composition implements it with the Access facade, so the
 * router needs no feature code.
 */
interface RequestAuthenticator
{
    #[\NoDiscard]
    public function authenticate(Request $request): ?AuthenticateFailure;
}
