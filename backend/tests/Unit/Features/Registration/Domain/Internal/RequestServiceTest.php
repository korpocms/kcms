<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Registration\Domain\Internal;

use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreationRejected;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Internal\RequestService;
use Kcms\Features\Registration\Domain\Model\RequestProblem;
use Kcms\Features\Registration\Domain\Model\RequestRejected;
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

            public function createMember(string $firstName, string $lastName, string $accountId): void
            {
                $this->test->record('member '.$firstName.' '.$lastName.' for '.$accountId);
            }

            public function linkMember(string $memberId, string $accountId): void
            {
                $this->test->record('member link '.$memberId.' to '.$accountId);
            }
        };
        $transaction = new class implements Transaction {
            public function run(\Closure $work): mixed
            {
                return $work();
            }
        };
        $this->service = new RequestService($this->requests, $transaction, $accounts, $members, new FrozenClock());
    }

    /**
     * @throws CreationRejected while the test refuses members
     */
    public function record(string $creation): void
    {
        if ($this->refuseMember && str_starts_with($creation, 'member')) {
            throw new CreationRejected('Refused for the test.');
        }
        $this->created[] = $creation;
    }

    public function testASubmittedRequestIsPendingWithItsDataTidied(): void
    {
        $this->service->submit(' Ben@Verein.example ', ' Ben ', 'Berg', '2004-05-06', '');

        $pending = $this->service->pending();
        self::assertCount(1, $pending);
        self::assertSame(['ben@verein.example', 'Ben', 'Berg', '2004-05-06'], [$pending[0]->email, $pending[0]->firstName, $pending[0]->lastName, $pending[0]->birthday->format('Y-m-d')]);
    }

    public function testAFilledHoneypotDropsTheRequestSilently(): void
    {
        $this->service->submit('bot@spam.example', 'Bot', 'Spam', '2000-01-01', 'https://spam.example');

        self::assertSame([], $this->service->pending());
    }

    #[DataProvider('invalidRequests')]
    public function testInvalidRequestsAreRejected(string $email, string $firstName, string $lastName, string $birthday): void
    {
        $this->expectExceptionObject(new RequestRejected(RequestProblem::InvalidData));

        $this->service->submit($email, $firstName, $lastName, $birthday, '');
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
        $this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', '');
        $id = $this->service->pending()[0]->id;

        $this->service->create($id, null);

        self::assertSame(['account ben@verein.example Ben Berg', 'member Ben Berg for u-new'], $this->created);
        self::assertSame([$id => 'accepted'], $this->requests->decided);
    }

    public function testCreatingCanLinkAnExistingMember(): void
    {
        $this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', '');
        $id = $this->service->pending()[0]->id;

        $this->service->create($id, 'm-7');

        self::assertSame(['account ben@verein.example Ben Berg', 'member link m-7 to u-new'], $this->created);
    }

    public function testARefusedMemberLeavesTheRequestPending(): void
    {
        $this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', '');
        $id = $this->service->pending()[0]->id;
        $this->refuseMember = true;

        try {
            $this->service->create($id, null);
            self::fail('The creation was accepted.');
        } catch (CreationRejected) {
        }

        self::assertSame([], $this->requests->decided);
    }

    public function testArchivingOnlyWorksOnPendingRequests(): void
    {
        $this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', '');
        $id = $this->service->pending()[0]->id;
        $this->service->archive($id);

        self::assertSame([], $this->service->pending());
        self::assertSame([$id], array_map(static fn ($request): string => $request->id, $this->service->archived()));
        $this->expectExceptionObject(new RequestRejected(RequestProblem::UnknownRequest));

        $this->service->archive($id);
    }

    public function testRestoringOnlyWorksOnArchivedRequests(): void
    {
        $this->service->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', '');
        $id = $this->service->pending()[0]->id;
        $this->service->archive($id);
        $this->service->restore($id);

        self::assertSame([], $this->service->archived());
        self::assertSame([$id], array_map(static fn ($request): string => $request->id, $this->service->pending()));
        $this->expectExceptionObject(new RequestRejected(RequestProblem::UnknownRequest));

        $this->service->restore($id);
    }
}
