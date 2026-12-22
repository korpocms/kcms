<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Registration\DataAccess\DoctrineRequestRepository;
use Kcms\Features\Registration\DataAccess\DoctrineTransaction;
use Kcms\Features\Registration\DataAccess\DoctrineWork;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\Invitations;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Internal\RequestService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Registration feature (ADR 026).
 */
final readonly class RegistrationAssembly
{
    public function __construct(
        private Persistence $persistence,
        private Clock $clock,
        private LoggerInterface $logger,
        private AccountCreator $accounts,
        private Memberships $members,
        private Invitations $invitations,
    ) {}

    public function requests(): RequestService
    {
        return new RequestService(
            new DoctrineRequestRepository(new DoctrineWork($this->persistence, $this->logger)),
            new DoctrineTransaction($this->persistence, $this->logger),
            $this->accounts,
            $this->members,
            $this->invitations,
            $this->clock,
        );
    }
}
