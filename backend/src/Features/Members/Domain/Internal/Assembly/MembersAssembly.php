<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Members\DataAccess\SqlMemberStore;
use Kcms\Features\Members\Domain\Internal\MemberService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Members feature (ADR 026).
 */
final class MembersAssembly
{
    private ?MemberService $members = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
    ) {}

    public function members(): MemberService
    {
        return $this->members ??= new MemberService(new SqlMemberStore($this->persistence, $this->logger), $this->clock);
    }
}
