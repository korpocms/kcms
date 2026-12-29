<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

/**
 * The principal lacks the permission to manage the general settings
 * (ADR 027): a session might grant it to an anonymous principal.
 */
final readonly class RemoveFaviconDenied implements RemoveFaviconFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
