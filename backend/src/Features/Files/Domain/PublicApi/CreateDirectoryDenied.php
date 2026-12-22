<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The principal may not do this (ADR 027): an anonymous one needs a
 * session, a logged-in one lacks write access or files.manage.
 */
final readonly class CreateDirectoryDenied implements CreateDirectoryFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
