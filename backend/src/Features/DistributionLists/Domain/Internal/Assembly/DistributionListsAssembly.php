<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\DistributionLists\DataAccess\SqlListStore;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Internal\DistributionLists;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the DistributionLists feature (ADR 026).
 */
final class DistributionListsAssembly
{
    private ?DistributionLists $lists = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
        private readonly MemberFacts $facts,
    ) {}

    public function lists(): DistributionLists
    {
        return $this->lists ??= new DistributionLists(new SqlListStore($this->persistence, $this->logger), $this->facts);
    }
}
