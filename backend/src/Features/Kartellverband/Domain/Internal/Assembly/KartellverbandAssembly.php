<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Kartellverband\DataAccess\SqlKvMembershipStore;
use Kcms\Features\Kartellverband\Domain\Internal\KvNumbers;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Kartellverband feature (ADR 026).
 */
final class KartellverbandAssembly
{
    private ?KvNumbers $numbers = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
    ) {}

    public function numbers(): KvNumbers
    {
        return $this->numbers ??= new KvNumbers(new SqlKvMembershipStore($this->persistence, $this->logger));
    }
}
