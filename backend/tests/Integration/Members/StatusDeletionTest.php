<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\Extensions\StatusDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\StatusDeletionListener;
use Kcms\Features\Members\Domain\PublicApi\DeleteStatusRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * Deleting a status tells the status deletion listeners in the
 * transaction that deletes it; a failing listener rolls back the deletion
 * and what the listeners before it wrote. The test removes the rows it
 * creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class StatusDeletionTest extends DatabaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->persistence->connection()->executeStatement("INSERT INTO members_status (id, display_name, sort_order) VALUES ('sd-test-status', 'Gelöscht', 900)");
    }

    protected function tearDown(): void
    {
        $this->persistence->connection()->executeStatement("DELETE FROM members_status WHERE id LIKE 'sd-test-%'");
        parent::tearDown();
    }

    public function testTheListenersAreToldInTheTransactionThatDeletesTheStatus(): void
    {
        $listener = new RecordingStatusListener($this->persistence);

        self::assertNull($this->members([$listener])->deleteStatus('sd-test-status'));

        self::assertSame([['sd-test-status', true, false]], $listener->calls, 'The listener runs in the transaction, after the status row is gone.');
        self::assertFalse($this->statusExists('sd-test-status'));
        self::assertTrue($this->statusExists('sd-test-side'), 'What the listener wrote is committed.');
    }

    public function testAFailingListenerKeepsTheStatus(): void
    {
        $listener = new RecordingStatusListener($this->persistence);
        $failing = new readonly class implements StatusDeletionListener {
            #[\NoDiscard]
            public function statusDeleted(string $statusId): StatusDeletedFailure
            {
                return StatusDeletedFailure::Failed;
            }
        };

        self::assertSame(DeleteStatusRefused::ListenerFailed, $this->members([$listener, $failing])->deleteStatus('sd-test-status'));

        self::assertCount(1, $listener->calls);
        self::assertTrue($this->statusExists('sd-test-status'));
        self::assertFalse($this->statusExists('sd-test-side'), 'What the listener before wrote is rolled back.');
        self::assertFalse($this->persistence->connection()->isTransactionActive());
    }

    /**
     * @param list<StatusDeletionListener> $listeners
     */
    private function members(array $listeners): MembersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));

        return new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger(), statusDeletionListeners: $listeners);
    }

    private function statusExists(string $id): bool
    {
        return false !== $this->persistence->connection()->fetchOne('SELECT 1 FROM members_status WHERE id = ?', [$id]);
    }
}

/**
 * Records each call with whether a transaction is open and whether the
 * status row still exists, and writes a row of its own, as a feature
 * removing its grants would.
 *
 * @internal
 */
final class RecordingStatusListener implements StatusDeletionListener
{
    /** @var list<array{string, bool, bool}> */
    public array $calls = [];

    public function __construct(private readonly Persistence $persistence) {}

    #[\NoDiscard]
    public function statusDeleted(string $statusId): ?StatusDeletedFailure
    {
        $connection = $this->persistence->connection();
        $this->calls[] = [$statusId, $connection->isTransactionActive(), false !== $connection->fetchOne('SELECT 1 FROM members_status WHERE id = ?', [$statusId])];
        $connection->executeStatement("INSERT INTO members_status (id, display_name, sort_order) VALUES ('sd-test-side', 'Nebenbei', 901)");

        return null;
    }
}
