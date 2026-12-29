<?php

declare(strict_types=1);

namespace Kcms\Features\Association\DataAccess;

use Doctrine\DBAL\Exception as DbalException;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Exception\ORMException;
use Kcms\Core\Database\PublicApi\EntityManagerFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Psr\Log\LoggerInterface;

/**
 * Runs the Doctrine work of the repositories. Without a configured
 * database all work fails. It logs why the entity
 * manager cannot be created and every error of Doctrine, which also
 * covers an unreachable database, and returns a failure instead.
 */
final readonly class DoctrineWork
{
    public function __construct(
        private ?Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    /**
     * @template T
     *
     * @param string                              $action what the work does, for the log, such as "Reading a user"
     * @param \Closure(EntityManagerInterface): T $work
     *
     * @return RunDoctrineWorkFailure|T
     */
    #[\NoDiscard]
    public function run(string $action, \Closure $work): mixed
    {
        if (null === $this->persistence) {
            $this->logger->error($action.' failed: no database is configured');

            return RunDoctrineWorkFailure::DatabaseFailed;
        }
        $entityManager = $this->persistence->entityManager();
        if ($entityManager instanceof EntityManagerFailure) {
            $this->logger->error($action.' failed', ['failure' => $entityManager]);

            return RunDoctrineWorkFailure::DatabaseFailed;
        }

        try {
            return $work($entityManager);
        } catch (DbalException|ORMException $e) {
            $this->logger->error($action.' failed', ['exception' => $e]);

            return RunDoctrineWorkFailure::DatabaseFailed;
        }
    }
}
