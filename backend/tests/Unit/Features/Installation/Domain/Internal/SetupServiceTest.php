<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Domain\Internal;

use Kcms\Features\Installation\Domain\Internal\SetupCodes;
use Kcms\Features\Installation\Domain\Internal\SetupCodeThrottle;
use Kcms\Features\Installation\Domain\Internal\SetupService;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;
use Kcms\Features\Installation\Domain\Model\SetupCode;
use Kcms\Features\Installation\Domain\Model\SetupDelayed;
use Kcms\Features\Installation\Domain\Model\SetupProblem;
use Kcms\Features\Installation\Domain\Model\SetupProgress;
use Kcms\Features\Installation\Domain\Model\SetupRejected;
use Kcms\Features\Installation\Domain\Model\SetupState;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Installation\Fakes\FakeAdministratorCreator;
use Kcms\Tests\Unit\Features\Installation\Fakes\FakeInstallationDatabase;
use Kcms\Tests\Unit\Features\Installation\Fakes\InMemorySetupCodeFile;
use Kcms\Tests\Unit\Features\Installation\Fakes\InMemorySetupRecords;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class SetupServiceTest extends TestCase
{
    private InMemorySetupRecords $records;

    private InMemorySetupCodeFile $codeFile;

    private FakeInstallationDatabase $database;

    private FakeAdministratorCreator $administrators;

    private FrozenClock $clock;

    private SetupService $setup;

    protected function setUp(): void
    {
        $this->records = new InMemorySetupRecords();
        $this->codeFile = new InMemorySetupCodeFile();
        $this->database = new FakeInstallationDatabase();
        $this->administrators = new FakeAdministratorCreator();
        $this->clock = new FrozenClock();
        $this->setup = new SetupService(
            $this->records,
            $this->codeFile,
            $this->database,
            $this->administrators,
            new SetupCodes(),
            new SetupCodeThrottle(),
            $this->clock,
            new NullLogger(),
        );
    }

    public function testTheFirstStatusWritesACode(): void
    {
        self::assertSame(SetupState::Unclaimed, $this->setup->status(null)->state);

        self::assertNotNull($this->codeFile->code);
        self::assertMatchesRegularExpression('/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/', $this->codeFile->code->value);
    }

    public function testTheWholeSetupFinishesWithAnAdministrator(): void
    {
        $this->database->suggestion = new DatabaseSuggestion('database', 3306, 'kcms', 'kcms');
        $token = $this->claim();

        $status = $this->setup->status($token);
        self::assertSame(SetupState::ClaimedByYou, $status->state);
        self::assertSame($this->database->suggestion, $status->database);

        self::assertSame(SetupState::DatabaseConfigured, $this->setup->configureDatabase($token, self::connection())->state);
        self::assertSame('secret', $this->database->saved?->password);
        self::assertSame(SetupState::Migrated, $this->setup->migrate($token)->state);
        self::assertSame(SetupState::Migrated, $this->setup->migrate($token)->state, 'Migrating again changes nothing.');

        $finished = $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple');

        self::assertSame(SetupState::Installed, $finished->state);
        self::assertNull($finished->database);
        self::assertSame(['anna@verein.example'], $this->administrators->created);
        self::assertTrue($this->setup->isInstalled());
        self::assertNull($this->codeFile->code, 'The code file is deleted.');
        self::assertNull($this->records->record->claim, 'The claim is deleted.');
        self::assertSame(SetupState::Installed, $this->setup->status($token)->state);
        self::assertNull($this->codeFile->code, 'No new code once installed.');
    }

    public function testOthersSeeOnlyThatTheSetupIsClaimed(): void
    {
        $this->claim();

        $status = $this->setup->status(null);
        self::assertSame(SetupState::ClaimedByOther, $status->state);
        self::assertNull($status->database);
        self::assertSame(SetupState::ClaimedByOther, $this->setup->status('forged-token')->state);
    }

    public function testStepsWithoutTheClaimAreRefused(): void
    {
        $token = $this->claim();

        $this->assertRefused(SetupProblem::ClaimMissing, fn () => $this->setup->configureDatabase(null, self::connection()));
        $this->assertRefused(SetupProblem::ClaimMissing, fn () => $this->setup->configureDatabase('forged-token', self::connection()));
        $this->assertRefused(SetupProblem::ClaimMissing, fn () => $this->setup->migrate(null));
        $this->assertRefused(SetupProblem::ClaimMissing, fn () => $this->setup->createAdministrator(null, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
        self::assertNull($this->database->saved);
        self::assertSame(SetupState::ClaimedByYou, $this->setup->status($token)->state);
    }

    public function testStepsOutOfOrderAreRefused(): void
    {
        $token = $this->claim();

        $this->assertRefused(SetupProblem::WrongState, fn () => $this->setup->migrate($token));
        $this->assertRefused(SetupProblem::WrongState, fn () => $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
        $this->setup->configureDatabase($token, self::connection());
        $this->assertRefused(SetupProblem::WrongState, fn () => $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
        self::assertSame(0, $this->database->migrations);
        self::assertSame([], $this->administrators->created);
    }

    public function testAFailingConnectionIsNotSaved(): void
    {
        $token = $this->claim();

        $this->assertRefused(SetupProblem::ConnectionFailed, fn () => $this->setup->configureDatabase($token, new DatabaseConnection('database', 3306, 'kcms', 'kcms', 'wrong')));

        self::assertNull($this->database->saved);
        self::assertSame(SetupProgress::Started, $this->records->record->progress);
    }

    public function testAUserWithoutSchemaRightsIsNotSaved(): void
    {
        $token = $this->claim();

        $this->assertRefused(SetupProblem::PrivilegeMissing, fn () => $this->setup->configureDatabase($token, new DatabaseConnection('database', 3306, 'kcms', 'kcms', 'no-ddl')));

        self::assertNull($this->database->saved);
        self::assertSame(SetupProgress::Started, $this->records->record->progress);
    }

    public function testARejectedAdministratorKeepsTheSetupOpen(): void
    {
        $token = $this->migrated();
        $this->administrators->created = ['someone@verein.example'];

        $this->assertRefused(SetupProblem::AdministratorRejected, fn () => $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));

        self::assertFalse($this->setup->isInstalled());
        self::assertNotNull($this->codeFile->code);
        self::assertSame(SetupState::Migrated, $this->setup->status($token)->state);
    }

    public function testEveryStepIsRefusedOnceInstalled(): void
    {
        $token = $this->migrated();
        $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple');

        $this->assertRefused(SetupProblem::WrongState, fn () => $this->setup->claim('AAAA-BBBB-CCCC'));
        $this->assertRefused(SetupProblem::WrongState, fn () => $this->setup->configureDatabase($token, self::connection()));
        $this->assertRefused(SetupProblem::WrongState, fn () => $this->setup->migrate($token));
        $this->assertRefused(SetupProblem::WrongState, fn () => $this->setup->createAdministrator($token, 'bob@verein.example', 'Bob', 'correct horse battery staple'));
    }

    public function testDeletingTheCodeFileEndsTheClaim(): void
    {
        $token = $this->claim();
        $this->codeFile->delete();

        $this->assertRefused(SetupProblem::ClaimMissing, fn () => $this->setup->migrate($token));
        self::assertSame(SetupState::Unclaimed, $this->setup->status($token)->state);
        self::assertNotNull($this->codeFile->code, 'The next status writes a new code.');
        self::assertNull($this->records->record->claim);
    }

    public function testANewClaimReplacesTheEarlierOne(): void
    {
        $first = $this->claim();
        $second = $this->claim();

        self::assertNotSame($first, $second);
        self::assertSame(SetupState::ClaimedByOther, $this->setup->status($first)->state);
        self::assertSame(SetupState::ClaimedByYou, $this->setup->status($second)->state);
    }

    public function testTheCodeIgnoresCaseSpacesAndDashes(): void
    {
        $this->setup->status(null);
        $code = $this->code();

        [$token] = $this->setup->claim(' '.strtolower(str_replace('-', ' ', $code->value)).' ');

        self::assertSame(SetupState::ClaimedByYou, $this->setup->status($token)->state);
    }

    public function testWrongCodesAreThrottledForEveryone(): void
    {
        $this->setup->status(null);
        for ($i = 0; $i < SetupCodeThrottle::FREE_FAILURES + 1; ++$i) {
            $this->assertRefused(SetupProblem::WrongCode, fn () => $this->setup->claim('AAAA-AAAA-AAAA'));
        }

        try {
            $this->setup->claim($this->code()->value);
            self::fail('The correct code was accepted during the delay.');
        } catch (SetupDelayed $delayed) {
            self::assertSame(2, $delayed->retryAfterSeconds);
        }

        $this->clock->advance(2);
        [$token] = $this->setup->claim($this->code()->value);
        self::assertSame(SetupState::ClaimedByYou, $this->setup->status($token)->state);
        self::assertSame(0, $this->records->record->failedCodes, 'A correct code forgets the wrong ones.');
    }

    public function testANewCodeForgetsTheWrongCodes(): void
    {
        $this->setup->status(null);
        for ($i = 0; $i < SetupCodeThrottle::FREE_FAILURES + 3; ++$i) {
            try {
                $this->setup->claim('AAAA-AAAA-AAAA');
            } catch (SetupDelayed|SetupRejected) {
            }
        }
        $this->codeFile->delete();

        $this->setup->status(null);
        [$token] = $this->setup->claim($this->code()->value);

        self::assertSame(SetupState::ClaimedByYou, $this->setup->status($token)->state);
    }

    private function claim(): string
    {
        $this->setup->status(null);
        [$token] = $this->setup->claim($this->code()->value);

        return $token;
    }

    private function migrated(): string
    {
        $token = $this->claim();
        $this->setup->configureDatabase($token, self::connection());
        $this->setup->migrate($token);

        return $token;
    }

    private function code(): SetupCode
    {
        $code = $this->codeFile->code;
        self::assertNotNull($code);

        return $code;
    }

    private static function connection(): DatabaseConnection
    {
        return new DatabaseConnection('database', 3306, 'kcms', 'kcms', 'secret');
    }

    /**
     * @param \Closure(): mixed $step
     */
    private function assertRefused(SetupProblem $problem, \Closure $step): void
    {
        try {
            $step();
            self::fail('The step was not refused.');
        } catch (SetupRejected $rejected) {
            self::assertSame($problem, $rejected->problem, $rejected->getMessage());
        }
    }
}
