<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The principal is anonymous, when it is true, or may read the items but
 * not change them: that needs write access to the directory each item is
 * in, or files.manage for a root (ADR 040).
 */
final readonly class PreviewDeleteDenied implements PreviewDeleteFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
