<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Photos\DataAccess\GdPhotoFiles;
use Kcms\Features\Photos\DataAccess\SqlPhotoStore;
use Kcms\Features\Photos\Domain\Extensions\EventDirectory;
use Kcms\Features\Photos\Domain\Extensions\PersonNames;
use Kcms\Features\Photos\Domain\Internal\PhotoLibrary;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Photos feature (ADR 026).
 */
final class PhotosAssembly
{
    private ?PhotoLibrary $library = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
        private readonly string $storageDirectory,
        private readonly EventDirectory $events,
        private readonly PersonNames $names,
    ) {}

    public function library(): PhotoLibrary
    {
        return $this->library ??= new PhotoLibrary(
            new SqlPhotoStore($this->persistence, $this->logger),
            new GdPhotoFiles($this->storageDirectory, $this->logger),
            $this->events,
            $this->names,
            $this->logger,
        );
    }
}
