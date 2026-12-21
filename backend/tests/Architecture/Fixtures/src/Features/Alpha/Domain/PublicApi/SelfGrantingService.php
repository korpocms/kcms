<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Security;

final readonly class SelfGrantingService
{
    public function __construct(private Security $security) {}

    public function edit(): void
    {
        // Forbidden: a feature lends itself permissions.
        $this->security->delegate(AlphaPermission::View, [AlphaPermission::Edit], static fn (): null => null);
    }
}
