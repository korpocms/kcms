<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Registration\DataAccess\DoctrineRequestRepository;
use Kcms\Features\Registration\DataAccess\DoctrineTransaction;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Internal\RequestService;

/**
 * Builds the internal objects of the Registration feature (ADR 026).
 */
final readonly class RegistrationAssembly
{
    public function __construct(
        private Persistence $persistence,
        private Clock $clock,
        private AccountCreator $accounts,
        private Memberships $members,
    ) {}

    public function requests(): RequestService
    {
        return new RequestService(new DoctrineRequestRepository($this->persistence), new DoctrineTransaction($this->persistence), $this->accounts, $this->members, $this->clock);
    }
}
