<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

/**
 * The principal lacks the permission to export the technical log
 * (ADR 027): a session might grant it to an anonymous principal.
 */
final readonly class ExportDenied implements ExportFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
