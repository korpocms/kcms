<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Chargieren\DataAccess\SqlDateStore;
use Kcms\Features\Chargieren\Domain\Internal\DateService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Chargieren feature (ADR 026).
 */
final class ChargierenAssembly
{
    private ?DateService $dates = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
    ) {}

    public function dates(): DateService
    {
        return $this->dates ??= new DateService(new SqlDateStore($this->persistence, $this->logger), $this->clock);
    }
}
