<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'access_group_permission')]
class GroupPermissionEntity
{
    public function __construct(
        #[ORM\Id]
        #[ORM\Column(name: 'group_ref', type: Types::STRING, length: 160)]
        public string $groupReference,
        #[ORM\Id]
        #[ORM\Column(type: Types::STRING, length: 160)]
        public string $permission,
    ) {}
}
