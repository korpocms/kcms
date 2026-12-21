<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

/**
 * The principal lacks the permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class SetKvNumberDenied implements SetKvNumberFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
