<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

interface Permission
{
    public function permissionName(): string;
}
