<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Ports;

use Kcms\Features\Association\Domain\Model\AssociationName;

/**
 * The stored information about the association.
 */
interface AssociationRepository
{
    #[\NoDiscard]
    public function findName(): AssociationName|FindAssociationNameFailure;

    #[\NoDiscard]
    public function saveName(?string $name, \DateTimeImmutable $updatedAt): ?SaveAssociationNameFailure;
}
