<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * The principal lacks the permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class UploadMediaDenied implements UploadMediaFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
