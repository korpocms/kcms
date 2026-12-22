<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Files\DataAccess\ShardedFileBytes;
use Kcms\Features\Files\DataAccess\SqlNodeStore;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Internal\NodeService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Files feature (ADR 026).
 */
final class FilesAssembly
{
    private ?NodeService $nodes = null;

    /**
     * @param string $storageDirectory where the bytes of the files are kept, in persistent storage (ADR 019)
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly string $storageDirectory,
        private readonly MaintenanceLock $maintenanceLock,
    ) {}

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
}
