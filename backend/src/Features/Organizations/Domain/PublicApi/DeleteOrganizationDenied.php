<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * The principal lacks the permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class DeleteOrganizationDenied implements DeleteOrganizationFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
