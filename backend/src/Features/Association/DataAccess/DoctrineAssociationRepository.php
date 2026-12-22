<?php

declare(strict_types=1);

namespace Kcms\Features\Association\DataAccess;

use Doctrine\ORM\EntityManagerInterface;
use Kcms\Features\Association\DataAccess\Entities\AssociationEntity;
use Kcms\Features\Association\Domain\Model\AssociationName;
use Kcms\Features\Association\Domain\Ports\AssociationRepository;
use Kcms\Features\Association\Domain\Ports\FindAssociationNameFailure;
use Kcms\Features\Association\Domain\Ports\SaveAssociationNameFailure;

/**
 * The association in its single row. Until the first save there is no
 * row, which reads as no name. Times are stored as UTC wall-clock values.
 */
final readonly class DoctrineAssociationRepository implements AssociationRepository
{
    public function __construct(private DoctrineWork $doctrine) {}

    #[\NoDiscard]
    public function findName(): AssociationName|FindAssociationNameFailure
    {
        $entity = $this->doctrine->run('Reading the association', static fn (EntityManagerInterface $entityManager): ?AssociationEntity => $entityManager->find(AssociationEntity::class, AssociationEntity::ID));
        if ($entity instanceof RunDoctrineWorkFailure) {
            return FindAssociationNameFailure::DatabaseFailed;
        }

        return new AssociationName($entity?->name);
    }

    #[\NoDiscard]
    public function saveName(?string $name, \DateTimeImmutable $updatedAt): ?SaveAssociationNameFailure
    {
        $updatedAt = $updatedAt->setTimezone(new \DateTimeZone('UTC'));
        $saved = $this->doctrine->run('Saving the association', static function (EntityManagerInterface $entityManager) use ($name, $updatedAt): null {
            $entity = $entityManager->find(AssociationEntity::class, AssociationEntity::ID);
            if (null === $entity) {
                $entityManager->persist(new AssociationEntity($name, $updatedAt));
            } else {
                $entity->name = $name;
                $entity->updatedAt = $updatedAt;
            }
            $entityManager->flush();

            return null;
        });

        return $saved instanceof RunDoctrineWorkFailure ? SaveAssociationNameFailure::DatabaseFailed : null;
    }
}
