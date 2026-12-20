<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\DataAccess;

use Kcms\Core\Database\PublicApi\Connection;
use Kcms\Core\PluginDiscovery\PublicApi\PluginRegistry;
use Kcms\Features\Alpha\Domain\Model\Member;
use Kcms\Features\Alpha\Domain\Ports\MemberRepository;

// Allowed: DataAccess → own Ports and Model.
final readonly class MemberTable implements MemberRepository
{
    public function __construct(
        // Allowed: DataAccess → data-access core PublicApi.
        public Connection $connection,
        // Forbidden: the restricted core module is not part of its layer.
        public PluginRegistry $plugins,
    ) {}

    public function find(string $name): ?Member
    {
        return null;
    }
}
