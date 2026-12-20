<?php

declare(strict_types=1);

namespace Kcms\Features\Beta\Domain\Internal;

use Doctrine\ORM\EntityManagerInterface;

// Forbidden: Doctrine outside DataAccess and core Database (ARCH-19).
final readonly class BetaQuery
{
    public function __construct(public EntityManagerInterface $entityManager) {}
}
