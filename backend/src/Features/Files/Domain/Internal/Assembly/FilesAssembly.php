<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\GroupDirectory;
use Kcms\Features\Files\DataAccess\ShardedFileBytes;
use Kcms\Features\Files\DataAccess\SqlNodeStore;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\Internal\ActivityService;
use Kcms\Features\Files\Domain\Internal\ChangeService;
use Kcms\Features\Files\Domain\Internal\FileSearch;
use Kcms\Features\Files\Domain\Internal\GrantService;
use Kcms\Features\Files\Domain\Internal\NodeService;
use Kcms\Features\Files\Domain\Internal\OperationsService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Files feature (ADR 026).
 */
final class FilesAssembly
{
    private ?NodeService $nodes = null;

    private ?GrantService $grants = null;

    private ?ChangeService $changes = null;

    private ?OperationsService $operations = null;

    /**
     * @param string $storageDirectory where the bytes of the files are kept, in persistent storage (ADR 019)
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly string $storageDirectory,
        private readonly MaintenanceLock $maintenanceLock,
        private readonly GroupDirectory $groups,
        private readonly PersonNames $personNames,
    ) {}

    public function search(): FileSearch
    {
        return new FileSearch(new SqlNodeStore($this->persistence, $this->logger), $this->personNames, $this->logger);
    }

    public function nodes(): NodeService
    {
        return $this->nodes ??= new NodeService(
            new SqlNodeStore($this->persistence, $this->logger),
            new ShardedFileBytes($this->storageDirectory, $this->logger),
            $this->maintenanceLock,
            $this->clock,
            $this->logger,
        );
    }

    public function grants(): GrantService
    {
        $store = new SqlNodeStore($this->persistence, $this->logger);

        return $this->grants ??= new GrantService($store, $this->nodes(), new ActivityService($store, $this->clock), $this->groups);
    }

    public function changes(): ChangeService
    {
        $store = new SqlNodeStore($this->persistence, $this->logger);

        return $this->changes ??= new ChangeService(
            $store,
            new ShardedFileBytes($this->storageDirectory, $this->logger),
            $this->maintenanceLock,
            new ActivityService($store, $this->clock),
            $this->groups,
            $this->clock,
            $this->logger,
        );
    }

    public function operations(): OperationsService
    {
        return $this->operations ??= new OperationsService(
            new SqlNodeStore($this->persistence, $this->logger),
            new ShardedFileBytes($this->storageDirectory, $this->logger),
            $this->clock,
            $this->logger,
        );
    }
}
