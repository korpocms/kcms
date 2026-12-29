<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Website\DataAccess\GdMediaFiles;
use Kcms\Features\Website\DataAccess\SqlMediaStore;
use Kcms\Features\Website\DataAccess\SqlPageStore;
use Kcms\Features\Website\Domain\Internal\BlockCatalog;
use Kcms\Features\Website\Domain\Internal\BlockReferences;
use Kcms\Features\Website\Domain\Internal\BlockValidator;
use Kcms\Features\Website\Domain\Internal\MediaLibrary;
use Kcms\Features\Website\Domain\Internal\PageService;
use Kcms\Features\Website\Domain\Internal\ReferenceResolver;
use Kcms\Features\Website\Domain\Internal\ReferenceValidator;
use Kcms\Features\Website\Domain\Ports\MediaStore;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Website feature (ADR 026).
 */
final class WebsiteAssembly
{
    private ?PageService $pages = null;

    private ?MediaLibrary $media = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly string $directory,
    ) {}

    public function pages(): PageService
    {
        $catalog = new BlockCatalog();

        return $this->pages ??= new PageService(
            new SqlPageStore($this->persistence, $this->logger),
            $catalog,
            new BlockValidator($catalog),
            new ReferenceValidator(new BlockReferences($catalog), $this->mediaStore(), new SqlPageStore($this->persistence, $this->logger)),
            $this->clock,
            $this->logger,
        );
    }

    public function media(): MediaLibrary
    {
        return $this->media ??= new MediaLibrary($this->mediaStore(), new GdMediaFiles($this->directory, $this->logger), $this->clock, $this->logger);
    }

    public function references(): ReferenceResolver
    {
        return new ReferenceResolver(new BlockReferences(new BlockCatalog()), $this->mediaStore(), new SqlPageStore($this->persistence, $this->logger));
    }

    private function mediaStore(): MediaStore
    {
        return new SqlMediaStore($this->persistence, $this->logger);
    }
}
