<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Alpha\Domain\PublicApi\AlphaPermission;

final readonly class AlphaRenameWorkflow
{
    public function __construct(private Security $security) {}

    public function rename(): void
    {
        // Allowed: an app workflow lends permissions.
        $this->security->delegate(AlphaPermission::View, [AlphaPermission::Edit], static fn (): null => null);
    }
}
