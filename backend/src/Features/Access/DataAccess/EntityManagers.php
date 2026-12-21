<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Doctrine\ORM\EntityManagerInterface;
use Kcms\Core\Database\PublicApi\EntityManagerFailure;
use Kcms\Core\Database\PublicApi\Persistence;

/**
 * The entity manager of the repositories.
 *
 * Transitional (ADR 036): Features/Access is migrated in a later slice.
 */
final class EntityManagers
{
    private function __construct() {}

    public static function of(Persistence $persistence): EntityManagerInterface
    {
        $entityManager = $persistence->entityManager();
        if ($entityManager instanceof EntityManagerFailure) {
            // Transitional (ADR 036): Features/Access is migrated in a later slice.
            throw new \RuntimeException(sprintf('Cannot create the entity manager: %s.', $entityManager->name));
        }

        return $entityManager;
    }
}
