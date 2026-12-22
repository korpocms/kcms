<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Bierfamilie\DataAccess\SqlLeibburschStore;
use Kcms\Features\Bierfamilie\Domain\Internal\Families;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Bierfamilie feature (ADR 026).
 */
final class BierfamilieAssembly
{
    private ?Families $families = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
    ) {}

    public function families(): Families
    {
        return $this->families ??= new Families(new SqlLeibburschStore($this->persistence, $this->logger));
    }
}
