<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Query;
use Kcms\Features\Access\DataAccess\Entities\DeviceEntity;
use Kcms\Features\Access\DataAccess\Entities\UserEntity;
use Kcms\Features\Access\Domain\Model\Device;
use Kcms\Features\Access\Domain\Ports\ActiveDevicesFailure;
use Kcms\Features\Access\Domain\Ports\AddDeviceFailure;
use Kcms\Features\Access\Domain\Ports\DeviceRepository;
use Kcms\Features\Access\Domain\Ports\FindDeviceFailure;
use Kcms\Features\Access\Domain\Ports\RevokeDeviceFailure;
use Kcms\Features\Access\Domain\Ports\TouchDeviceFailure;

/**
 * Devices are changed by update statements, which Doctrine's loaded
 * entities do not follow, so every read refreshes them.
 */
final readonly class DoctrineDeviceRepository implements DeviceRepository
{
    public function __construct(private DoctrineWork $doctrine) {}

    #[\NoDiscard]
    public function addWithinLimit(Device $device, int $limit): ?AddDeviceFailure
    {
        $added = $this->doctrine->run('Adding a device', static fn (EntityManagerInterface $entityManager): ?AddDeviceFailure => $entityManager->wrapInTransaction(static function (EntityManagerInterface $entityManager) use ($device, $limit): ?AddDeviceFailure {
            // The lock on the account makes parallel calls count one after the other.
            $user = $entityManager->find(UserEntity::class, $device->userId, LockMode::PESSIMISTIC_WRITE);
            if (null === $user) {
                return AddDeviceFailure::UnknownUser;
            }
            $active = $entityManager->createQueryBuilder()
                ->select('COUNT(d.id)')
                ->from(DeviceEntity::class, 'd')
                ->where('d.user = :user')
                ->andWhere('d.revokedAt IS NULL')
                ->setParameter('user', $device->userId)
                ->getQuery()
                ->getSingleScalarResult()
            ;
            if ((int) $active >= $limit) {
                return AddDeviceFailure::TooManyDevices;
            }
            $entityManager->persist(new DeviceEntity($device->id, $user, $device->name, $device->passwordHash, UtcTime::toStored($device->createdAt)));
            $entityManager->flush();

            return null;
        }));

        return $added instanceof RunDoctrineWorkFailure ? AddDeviceFailure::DatabaseFailed : $added;
    }

    #[\NoDiscard]
    public function activeDevices(string $userId): ActiveDevicesFailure|array
    {
        /** @var list<DeviceEntity>|RunDoctrineWorkFailure $entities */
        $entities = $this->doctrine->run('Reading the devices of a user', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->select('d')
            ->from(DeviceEntity::class, 'd')
            ->where('d.user = :user')
            ->andWhere('d.revokedAt IS NULL')
            ->orderBy('d.createdAt', 'DESC')
            ->addOrderBy('d.id', 'ASC')
            ->setParameter('user', $userId)
            ->getQuery()
            ->setHint(Query::HINT_REFRESH, true)
            ->getResult());

        return $entities instanceof RunDoctrineWorkFailure ? ActiveDevicesFailure::DatabaseFailed : array_map(self::device(...), $entities);
    }

    #[\NoDiscard]
    public function findUnexpired(string $passwordHash, \DateTimeImmutable $now): Device|FindDeviceFailure
    {
        $entity = $this->doctrine->run('Reading a device', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->select('d')
            ->from(DeviceEntity::class, 'd')
            ->where('d.passwordHash = :hash')
            ->andWhere('d.expiresAt IS NULL OR d.expiresAt > :now')
            ->setParameter('hash', $passwordHash)
            ->setParameter('now', UtcTime::toStored($now), 'datetime_immutable')
            ->getQuery()
            ->setHint(Query::HINT_REFRESH, true)
            ->getOneOrNullResult());

        return match (true) {
            $entity instanceof RunDoctrineWorkFailure => FindDeviceFailure::DatabaseFailed,
            $entity instanceof DeviceEntity => self::device($entity),
            default => FindDeviceFailure::NotFound,
        };
    }

    #[\NoDiscard]
    public function touch(string $id, \DateTimeImmutable $lastUsedAt): ?TouchDeviceFailure
    {
        $touched = $this->doctrine->run('Touching a device', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->update(DeviceEntity::class, 'd')
            ->set('d.lastUsedAt', ':lastUsedAt')
            ->where('d.id = :id')
            ->setParameter('lastUsedAt', UtcTime::toStored($lastUsedAt), 'datetime_immutable')
            ->setParameter('id', $id)
            ->getQuery()
            ->execute());

        return $touched instanceof RunDoctrineWorkFailure ? TouchDeviceFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function revoke(string $id, string $userId, \DateTimeImmutable $revokedAt, \DateTimeImmutable $expiresAt): ?RevokeDeviceFailure
    {
        $revoked = $this->doctrine->run('Revoking a device', static fn (EntityManagerInterface $entityManager): mixed => $entityManager->createQueryBuilder()
            ->update(DeviceEntity::class, 'd')
            ->set('d.revokedAt', ':revokedAt')
            ->set('d.expiresAt', ':expiresAt')
            ->where('d.id = :id')
            ->andWhere('d.user = :user')
            ->andWhere('d.revokedAt IS NULL')
            ->setParameter('revokedAt', UtcTime::toStored($revokedAt), 'datetime_immutable')
            ->setParameter('expiresAt', UtcTime::toStored($expiresAt), 'datetime_immutable')
            ->setParameter('id', $id)
            ->setParameter('user', $userId)
            ->getQuery()
            ->execute());

        return match ($revoked) {
            RunDoctrineWorkFailure::DatabaseFailed => RevokeDeviceFailure::DatabaseFailed,
            0 => RevokeDeviceFailure::NotFound,
            default => null,
        };
    }

    private static function device(DeviceEntity $entity): Device
    {
        return new Device(
            $entity->id,
            $entity->user->id,
            $entity->name,
            $entity->passwordHash,
            UtcTime::fromStored($entity->createdAt),
            self::time($entity->lastUsedAt),
            self::time($entity->revokedAt),
            self::time($entity->expiresAt),
        );
    }

    private static function time(?\DateTimeImmutable $stored): ?\DateTimeImmutable
    {
        return null === $stored ? null : UtcTime::fromStored($stored);
    }
}
