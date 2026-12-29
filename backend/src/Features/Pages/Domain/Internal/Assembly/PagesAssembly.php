<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Pages\DataAccess\SqlPageStore;
use Kcms\Features\Pages\Domain\Internal\PageService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Pages feature (ADR 026).
 */
final class PagesAssembly
{
    private ?PageService $pages = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
    ) {}

    public function pages(): PageService
    {
        return $this->pages ??= new PageService(new SqlPageStore($this->persistence, $this->logger));
    }
}
