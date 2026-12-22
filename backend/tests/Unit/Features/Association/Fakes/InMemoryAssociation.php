<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Fakes;

use Kcms\Features\Association\Domain\Model\AssociationName;
use Kcms\Features\Association\Domain\Ports\AssociationRepository;
use Kcms\Features\Association\Domain\Ports\FindAssociationNameFailure;
use Kcms\Features\Association\Domain\Ports\SaveAssociationNameFailure;

final class InMemoryAssociation implements AssociationRepository
{
    public ?\DateTimeImmutable $updatedAt = null;

    public int $saves = 0;

    public bool $databaseFails = false;

    public function __construct(public ?string $storedName = null) {}

    #[\NoDiscard]
    public function findName(): AssociationName|FindAssociationNameFailure
    {
        return $this->databaseFails ? FindAssociationNameFailure::DatabaseFailed : new AssociationName($this->storedName);
    }

    #[\NoDiscard]
    public function saveName(?string $name, \DateTimeImmutable $updatedAt): ?SaveAssociationNameFailure
    {
        if ($this->databaseFails) {
            return SaveAssociationNameFailure::DatabaseFailed;
        }
        $this->storedName = $name;
        $this->updatedAt = $updatedAt;
        ++$this->saves;

        return null;
    }
}
