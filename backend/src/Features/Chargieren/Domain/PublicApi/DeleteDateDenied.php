<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * The principal lacks the permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class DeleteDateDenied implements DeleteDateFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
