<?php

declare(strict_types=1);

namespace Kcms\Core\Database\Internal;

use Doctrine\ORM\EntityManagerInterface;

// Allowed: the core Database module uses Doctrine.
final readonly class EntityManagerFactory
{
    public function __construct(public EntityManagerInterface $entityManager) {}
}
