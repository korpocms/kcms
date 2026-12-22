<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Internal\Assembly;

use Kcms\Core\Logging\PublicApi\LogReader;
use Kcms\Features\Activity\DataAccess\CoreLogEntries;
use Kcms\Features\Activity\Domain\Extensions\UserNames;
use Kcms\Features\Activity\Domain\Internal\ActorNameService;
use Kcms\Features\Activity\Domain\Internal\JsonLinesExport;
use Kcms\Features\Activity\Domain\Internal\LogService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Activity feature (ADR 026).
 */
final readonly class ActivityAssembly
{
    public function __construct(
        private LogReader $reader,
        private LoggerInterface $logger,
        private UserNames $userNames,
    ) {}

    public function log(): LogService
    {
        return new LogService(new CoreLogEntries($this->reader, $this->logger));
    }

    public function jsonLines(): JsonLinesExport
    {
        return new JsonLinesExport();
    }

    public function actorNames(): ActorNameService
    {
        return new ActorNameService($this->userNames);
    }
}
