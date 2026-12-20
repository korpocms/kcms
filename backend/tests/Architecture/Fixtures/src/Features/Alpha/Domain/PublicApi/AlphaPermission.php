<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Permission;

// Allowed: enums in PublicApi need not be readonly classes.
enum AlphaPermission: string implements Permission
{
    case View = 'alpha.view';
    case Edit = 'alpha.edit';

    public function permissionName(): string
    {
        return $this->value;
    }
}
