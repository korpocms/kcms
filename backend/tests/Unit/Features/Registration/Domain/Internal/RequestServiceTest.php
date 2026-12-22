<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Registration\Domain\Internal;

use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberRefused;
use Kcms\Features\Registration\Domain\Extensions\Invitation;
use Kcms\Features\Registration\Domain\Extensions\InvitationProblem;
use Kcms\Features\Registration\Domain\Extensions\Invitations;
use Kcms\Features\Registration\Domain\Extensions\InvitationStatus;
use Kcms\Features\Registration\Domain\Extensions\InviteFailure;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\MailAvailability;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Internal\Acceptance;
use Kcms\Features\Registration\Domain\Internal\ArchiveFailure;
use Kcms\Features\Registration\Domain\Internal\CreateRefused;
use Kcms\Features\Registration\Domain\Internal\RequestService;
use Kcms\Features\Registration\Domain\Internal\RestoreFailure;
use Kcms\Features\Registration\Domain\Internal\SubmitFailure;
use Kcms\Features\Registration\Domain\Model\RegistrationRequest;
use Kcms\Features\Registration\Domain\Ports\BeginTransactionFailure;
use Kcms\Features\Registration\Domain\Ports\CommitTransactionFailure;
use Kcms\Features\Registration\Domain\Ports\Transaction;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Registration\Fakes\InMemoryRequests;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class RequestServiceTest extends TestCase
{
    private InMemoryRequests $requests;

    /** @var list<string> */
    private array $created = [];

    private bool $refuseMember = false;

    private bool $failInvitation = false;

    /** @var list<string> the calls on the transaction and the invitations, in order */
    private array $transaction = [];

    private RequestService $service;

    protected function setUp(): void
    {
        $this->requests = new InMemoryRequests();
        $test = $this;
        $accounts = new class($test) implements AccountCreator {
            public function __construct(private RequestServiceTest $test) {}

            public function createAccount(string $email, string $displayName): string
            {
                $this->test->record('account '.$email.' '.$displayName);

                return 'u-new';
            }
        };
        $members = new class($test) implements Memberships {
            public function __construct(private RequestServiceTest $test) {}

            public function members(): array
            {
                return [];
            }

            public function statuses(): array
            {
                return [];
            }

            public function createMember(string $firstName, string $lastName, string $statusId, string $since, string $accountId): ?CreateMemberFailure
            {
                if ($this->test->refusesMembers()) {
                    return CreateMemberRefused::AccountLinked;
                }
                $this->test->record('member '.$firstName.' '.$lastName.' for '.$accountId);

                return null;
            }

            public function linkMember(string $memberId, string $accountId): ?LinkMemberFailure
            {
                $this->test->record('member link '.$memberId.' to '.$accountId);

                return null;
            }
        };
        $transaction = new class($test) implements Transaction {
            public function __construct(private RequestServiceTest $test) {}

            public function begin(): ?BeginTransactionFailure
            {
                $this->test->transacted('begin');

                return null;
            }

            public function commit(): ?CommitTransactionFailure
            {
                $this->test->transacted('commit');

                return null;
            }

            public function rollBack(): void
            {
                $this->test->transacted('rollBack');
            }
        };
        $invitations = new class($test) implements Invitations {
            public function __construct(private RequestServiceTest $test) {}

            public function invite(string $accountId): Invitation|InviteFailure
            {
                $this->test->transacted('invite '.$accountId);

                return $this->test->failsInvitations()
                    ? InviteFailure::Failed
                    : new Invitation(InvitationStatus::Failed, InvitationProblem::NotDelivered, null, null);
            }

            public function availability(): MailAvailability
            {
                return new MailAvailability(null);
            }
        };
        $this->service = new RequestService($this->requests, $transaction, $accounts, $members, $invitations, new FrozenClock());
    }

    public function failsInvitations(): bool
    {
        return $this->failInvitation;
    }

    public function record(string $creation): void
    {
        $this->created[] = $creation;
    }

    public function refusesMembers(): bool
    {
        return $this->refuseMember;
    }

    public function transacted(string $call): void
    {
        $this->transaction[] = $call;
    }

    public function testASubmittedRequestIsPendingWithItsDataTidied(): void
    {
        self::assertNull($this->service->submit(' Ben@Verein.example ', ' Ben ', 'Berg', '2004-05-06', ''));

        $pending = $this->pending();
        self::assertCount(1, $pending);
        self::assertSame(['ben@verein.example', 'Ben', 'Berg', '2004-05-06'], [$pending[0]->email, $pending[0]->firstName, $pending[0]->lastName, $pending[0]->birthday->format('Y-m-d')]);
    }

    public function testAFilledHoneypotDropsTheRequestSilently(): void
    {
        self::assertNull($this->service->submit('bot@spam.example', 'Bot', 'Spam', '2000-01-01', 'https://spam.example'));

        self::assertSame([], $this->pending());
    }

    #[DataProvider('invalidRequests')]
    public function testInvalidRequestsAreRejected(string $email, string $firstName, string $lastName, string $birthday): void
    {
        self::assertSame(SubmitFailure::InvalidData, $this->service->submit($email, $firstName, $lastName, $birthday, ''));
    }

    /**
     * @return iterable<string, array{string, string, string, string}>
     */
    public static function invalidRequests(): iterable
    {
        yield 'address' => ['not-an-address', 'Ben', 'Berg', '2004-05-06'];

        yield 'empty first name' => ['ben@verein.example', '  ', 'Berg', '2004-05-06'];

        yield 'long last name' => ['ben@verein.example', 'Ben', str_repeat('b', 50), '2004-05-06'];

        yield 'impossible date' => ['ben@verein.example', 'Ben', 'Berg', '2004-02-30'];

        yield 'future birthday' => ['ben@verein.example', 'Ben', 'Berg', '2027-01-01'];

        yield 'too old' => ['ben@verein.example', 'Ben', 'Berg', '1899-12-31'];
    }

    public function testCreatingMakesTheAccountThenTheMember(): void
    {
        self::assertNull($this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''));
        $id = $this->pending()[0]->id;

        $acceptance = $this->service->create($id, null, 's-1', '2026-01-01');

        self::assertInstanceOf(Acceptance::class, $acceptance);
        self::assertSame('u-new', $acceptance->accountId);
        self::assertSame(['account ben@verein.example Ben Berg', 'member Ben Berg for u-new'], $this->created);
        self::assertSame([$id => 'accepted'], $this->requests->decided);
    }

    public function testTheAccountIsInvitedOnlyAfterTheAcceptanceIsCommitted(): void
    {
        self::assertNull($this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''));
        $id = $this->pending()[0]->id;

        $acceptance = $this->service->create($id, null, 's-1', '2026-01-01');

        self::assertSame(['begin', 'commit', 'invite u-new'], $this->transaction);
        self::assertInstanceOf(Acceptance::class, $acceptance);
        self::assertEquals(new Invitation(InvitationStatus::Failed, InvitationProblem::NotDelivered, null, null), $acceptance->invitation, 'A mail that failed is an outcome of the acceptance.');
    }

    public function testAFailedInvitationLeavesTheRequestAccepted(): void
    {
        self::assertNull($this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''));
        $id = $this->pending()[0]->id;
        $this->failInvitation = true;

        $acceptance = $this->service->create($id, null, 's-1', '2026-01-01');

        self::assertEquals(new Acceptance('u-new', null), $acceptance);
        self::assertSame(['begin', 'commit', 'invite u-new'], $this->transaction, 'Nothing is rolled back.');
        self::assertSame([$id => 'accepted'], $this->requests->decided);
    }

    public function testCreatingCanLinkAnExistingMember(): void
    {
        self::assertNull($this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''));
        $id = $this->pending()[0]->id;

        self::assertInstanceOf(Acceptance::class, $this->service->create($id, 'm-7'));

        self::assertSame(['account ben@verein.example Ben Berg', 'member link m-7 to u-new'], $this->created);
    }

    public function testARefusedMemberLeavesTheRequestPending(): void
    {
        self::assertNull($this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''));
        $id = $this->pending()[0]->id;
        $this->refuseMember = true;

        self::assertSame(CreateRefused::AccountLinked, $this->service->create($id, null, 's-1', '2026-01-01'));

        self::assertSame([], $this->requests->decided);
        self::assertSame(['begin', 'rollBack'], $this->transaction, 'A refused acceptance invites nobody.');
    }

    public function testArchivingOnlyWorksOnPendingRequests(): void
    {
        self::assertNull($this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''));
        $id = $this->pending()[0]->id;
        self::assertNull($this->service->archive($id));

        self::assertSame([], $this->pending());
        self::assertSame([$id], array_map(static fn ($request): string => $request->id, $this->archived()));
        self::assertSame(ArchiveFailure::UnknownRequest, $this->service->archive($id));
    }

    public function testRestoringOnlyWorksOnArchivedRequests(): void
    {
        self::assertNull($this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''));
        $id = $this->pending()[0]->id;
        self::assertNull($this->service->archive($id));
        self::assertNull($this->service->restore($id));

        self::assertSame([], $this->archived());
        self::assertSame([$id], array_map(static fn ($request): string => $request->id, $this->pending()));
        self::assertSame(RestoreFailure::UnknownRequest, $this->service->restore($id));
    }

    public function testAnUnknownRequestIsNotCreated(): void
    {
        self::assertSame(CreateRefused::UnknownRequest, $this->service->create('r-unknown', null, 's-1', '2026-01-01'));

        self::assertSame([], $this->created);
        self::assertSame(['begin', 'rollBack'], $this->transaction);
    }

    /**
     * @return list<RegistrationRequest>
     */
    private function pending(): array
    {
        $pending = $this->service->pending();
        self::assertIsList($pending);

        return $pending;
    }

    /**
     * @return list<RegistrationRequest>
     */
    private function archived(): array
    {
        $archived = $this->service->archived();
        self::assertIsList($archived);

        return $archived;
    }
}
