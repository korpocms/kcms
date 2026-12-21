<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\DataAccess;

use Doctrine\Common\Collections\Criteria;
use Doctrine\Common\Collections\Order;
use Doctrine\ORM\EntityManagerInterface;
use Kcms\Core\Database\PublicApi\EntityManagerFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Registration\DataAccess\Entities\RequestEntity;
use Kcms\Features\Registration\Domain\Model\RegistrationRequest;
use Kcms\Features\Registration\Domain\Ports\RequestRepository;

/**
 * Times are stored as UTC wall-clock values and read back as UTC,
 * whatever time zone the host configures.
 */
final readonly class DoctrineRequestRepository implements RequestRepository
{
    private const array PENDING = ['acceptedAt' => null, 'archivedAt' => null];

    public function __construct(private Persistence $persistence) {}

    public function add(RegistrationRequest $request): void
    {
        $entityManager = $this->entityManager();
        $entityManager->persist(new RequestEntity(
            $request->id,
            $request->email,
            $request->firstName,
            $request->lastName,
            $request->birthday,
            self::stored($request->createdAt),
        ));
        $entityManager->flush();
    }

    public function pendingById(string $id): ?RegistrationRequest
    {
        $entity = $this->entityManager()->getRepository(RequestEntity::class)->findOneBy(['id' => $id] + self::PENDING);

        return null === $entity ? null : self::toModel($entity);
    }

    public function pending(): array
    {
        return array_map(self::toModel(...), $this->entityManager()->getRepository(RequestEntity::class)->findBy(self::PENDING, ['createdAt' => 'ASC']));
    }

    public function archived(): array
    {
        $archived = Criteria::create()->where(Criteria::expr()->neq('archivedAt', null))->orderBy(['archivedAt' => Order::Descending]);

        return array_values(array_map(self::toModel(...), $this->entityManager()->getRepository(RequestEntity::class)->matching($archived)->toArray()));
    }

    public function markAccepted(string $id, \DateTimeImmutable $acceptedAt): void
    {
        $this->change($id, static function (RequestEntity $entity) use ($acceptedAt): void { $entity->acceptedAt = self::stored($acceptedAt); });
    }

    public function markArchived(string $id, \DateTimeImmutable $archivedAt): void
    {
        $this->change($id, static function (RequestEntity $entity) use ($archivedAt): void { $entity->archivedAt = self::stored($archivedAt); });
    }

    public function archivedById(string $id): ?RegistrationRequest
    {
        $entity = $this->entityManager()->getRepository(RequestEntity::class)->findOneBy(['id' => $id, 'acceptedAt' => null]);

        return null === $entity?->archivedAt ? null : self::toModel($entity);
    }

    public function markRestored(string $id): void
    {
        $this->change($id, static function (RequestEntity $entity): void { $entity->archivedAt = null; });
    }

    /**
     * @param \Closure(RequestEntity): void $change
     */
    private function change(string $id, \Closure $change): void
    {
        $entityManager = $this->entityManager();
        $entity = $entityManager->find(RequestEntity::class, $id);
        if (null !== $entity) {
            $change($entity);
            $entityManager->flush();
        }
    }

    private function entityManager(): EntityManagerInterface
    {
        $entityManager = $this->persistence->entityManager();
        if ($entityManager instanceof EntityManagerFailure) {
            // Transitional (ADR 037): Features/Registration is migrated in a later slice.
            throw new \RuntimeException(sprintf('Cannot create the entity manager: %s.', $entityManager->name));
        }

        return $entityManager;
    }

    private static function stored(\DateTimeImmutable $time): \DateTimeImmutable
    {
        return $time->setTimezone(new \DateTimeZone('UTC'));
    }

    private static function toModel(RequestEntity $entity): RegistrationRequest
    {
        $utc = new \DateTimeZone('UTC');

        return new RegistrationRequest(
            $entity->id,
            $entity->email,
            $entity->firstName,
            $entity->lastName,
            new \DateTimeImmutable($entity->birthday->format('Y-m-d'), $utc),
            new \DateTimeImmutable($entity->createdAt->format('Y-m-d H:i:s'), $utc),
            null === $entity->archivedAt ? null : new \DateTimeImmutable($entity->archivedAt->format('Y-m-d H:i:s'), $utc),
        );
    }
}
