<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Events\DataAccess\SqlEventStore;
use Kcms\Features\Events\Domain\Internal\EventService;
use Kcms\Features\Events\Domain\Internal\FeedService;
use Kcms\Features\Events\Domain\Internal\ObligationService;
use Kcms\Features\Events\Domain\Ports\EventStore;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Events feature (ADR 026).
 */
final class EventsAssembly
{
    private ?EventStore $store = null;

    private ?EventService $events = null;

    private ?ObligationService $obligations = null;

    private ?FeedService $feeds = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
    ) {}

    public function events(): EventService
    {
        return $this->events ??= new EventService($this->store(), $this->clock, $this->logger);
    }

    public function obligations(): ObligationService
    {
        return $this->obligations ??= new ObligationService($this->store());
    }

    public function feeds(): FeedService
    {
        return $this->feeds ??= new FeedService($this->store(), $this->clock);
    }

    private function store(): EventStore
    {
        return $this->store ??= new SqlEventStore($this->persistence, $this->logger);
    }
}
