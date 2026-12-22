<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;
use Kcms\Features\Installation\Domain\Extensions\CreateFirstAdministratorFailure;
use Kcms\Features\Installation\Domain\Internal\ClaimDelayed;
use Kcms\Features\Installation\Domain\Internal\ClaimRefused;
use Kcms\Features\Installation\Domain\Internal\ConfigureDatabaseRefused;
use Kcms\Features\Installation\Domain\Internal\CreateAdministratorFailure;
use Kcms\Features\Installation\Domain\Internal\DatabaseConnectionFailed;
use Kcms\Features\Installation\Domain\Internal\DatabasePrivilegeMissing;
use Kcms\Features\Installation\Domain\Internal\IsInstalledFailure;
use Kcms\Features\Installation\Domain\Internal\MigrateFailure;
use Kcms\Features\Installation\Domain\Internal\SetupCodes;
use Kcms\Features\Installation\Domain\Internal\SetupCodeThrottle;
use Kcms\Features\Installation\Domain\Internal\SetupService;
use Kcms\Features\Installation\Domain\Internal\SetupStatusFailure;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;
use Kcms\Features\Installation\Domain\Model\SchemaStep;
use Kcms\Features\Installation\Domain\Model\SetupCode;
use Kcms\Features\Installation\Domain\Model\SetupProgress;
use Kcms\Features\Installation\Domain\Model\SetupState;
use Kcms\Features\Installation\Domain\Model\SetupView;
use Kcms\Features\Installation\Domain\Ports\DeleteSetupCodeFailure;
use Kcms\Features\Installation\Domain\Ports\LockSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\MigrateDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\ReadSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\SaveDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\WriteSetupCodeFailure;
use Kcms\Features\Installation\Domain\Ports\WriteSetupRecordFailure;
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
        self::assertSame(SetupState::Unclaimed, $this->view($this->setup->status(null))->state);

        self::assertNotNull($this->codeFile->code);
        self::assertMatchesRegularExpression('/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/', $this->codeFile->code->value);
    }

    public function testTheWholeSetupFinishesWithAnAdministrator(): void
    {
        $this->database->suggestion = new DatabaseSuggestion('database', 3306, 'kcms', 'kcms');
        $token = $this->claim();

        $status = $this->view($this->setup->status($token));
        self::assertSame(SetupState::ClaimedByYou, $status->state);
        self::assertSame($this->database->suggestion, $status->database);

        self::assertSame(SetupState::DatabaseConfigured, $this->view($this->setup->configureDatabase($token, self::connection()))->state);
        self::assertSame('secret', $this->database->saved?->password);
        self::assertSame(SetupState::Migrated, $this->view($this->setup->migrate($token))->state);
        self::assertSame(SetupState::Migrated, $this->view($this->setup->migrate($token))->state, 'Migrating again changes nothing.');

        $finished = $this->view($this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));

        self::assertSame(SetupState::Installed, $finished->state);
        self::assertNull($finished->database);
        self::assertSame(['anna@verein.example'], $this->administrators->created);
        self::assertTrue($this->setup->isInstalled());
        self::assertNull($this->codeFile->code, 'The code file is deleted.');
        self::assertNull($this->records->record->claim, 'The claim is deleted.');
        self::assertSame(SetupState::Installed, $this->view($this->setup->status($token))->state);
        self::assertNull($this->codeFile->code, 'No new code once installed.');
    }

    public function testOthersSeeOnlyThatTheSetupIsClaimed(): void
    {
        $this->claim();

        $status = $this->view($this->setup->status(null));
        self::assertSame(SetupState::ClaimedByOther, $status->state);
        self::assertNull($status->database);
        self::assertSame(SetupState::ClaimedByOther, $this->view($this->setup->status('forged-token'))->state);
    }

    public function testStepsWithoutTheClaimAreRefused(): void
    {
        $token = $this->claim();

        self::assertSame(ConfigureDatabaseRefused::ClaimMissing, $this->setup->configureDatabase(null, self::connection()));
        self::assertSame(ConfigureDatabaseRefused::ClaimMissing, $this->setup->configureDatabase('forged-token', self::connection()));
        self::assertSame(MigrateFailure::ClaimMissing, $this->setup->migrate(null));
        self::assertSame(CreateAdministratorFailure::ClaimMissing, $this->setup->createAdministrator(null, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
        self::assertNull($this->database->saved);
        self::assertSame(SetupState::ClaimedByYou, $this->view($this->setup->status($token))->state);
    }

    public function testStepsOutOfOrderAreRefused(): void
    {
        $token = $this->claim();

        self::assertSame(MigrateFailure::DatabaseNotConfigured, $this->setup->migrate($token));
        self::assertSame(CreateAdministratorFailure::NotMigrated, $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
        $this->view($this->setup->configureDatabase($token, self::connection()));
        self::assertSame(CreateAdministratorFailure::NotMigrated, $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
        self::assertSame(0, $this->database->migrations);
        self::assertSame([], $this->administrators->created);
    }

    public function testAFailingConnectionIsNotSaved(): void
    {
        $token = $this->claim();

        self::assertEquals(new DatabaseConnectionFailed(null, 'Access denied'), $this->setup->configureDatabase($token, self::connection('wrong')));

        self::assertNull($this->database->saved);
        self::assertSame(SetupProgress::Started, $this->records->record->progress);
    }

    public function testAUserWithoutSchemaRightsIsNotSaved(): void
    {
        $token = $this->claim();

        self::assertEquals(new DatabasePrivilegeMissing(SchemaStep::CreateTables, 'CREATE command denied'), $this->setup->configureDatabase($token, self::connection('no-ddl')));

        self::assertNull($this->database->saved);
        self::assertSame(SetupProgress::Started, $this->records->record->progress);
    }

    public function testAnUnusableConfigurationOrStorageRefusesTheDatabase(): void
    {
        $token = $this->claim();

        self::assertSame(ConfigureDatabaseRefused::StorageFailed, $this->setup->configureDatabase($token, self::connection('no-cache')));
        $this->database->saveFailure = SaveDatabaseFailure::FileNotWritten;
        self::assertSame(ConfigureDatabaseRefused::StorageFailed, $this->setup->configureDatabase($token, self::connection()));
        $this->database->saveFailure = null;
        $this->records->lockFailure = LockSetupRecordFailure::LockUnavailable;
        self::assertSame(ConfigureDatabaseRefused::StorageFailed, $this->setup->configureDatabase($token, self::connection()));

        self::assertNull($this->database->saved);
        self::assertSame(SetupProgress::Started, $this->records->record->progress);
    }

    public function testFailedMigrationsKeepTheProgress(): void
    {
        $token = $this->claim();
        $this->view($this->setup->configureDatabase($token, self::connection()));

        $this->database->migrateFailure = MigrateDatabaseFailure::MigrationFailed;
        self::assertSame(MigrateFailure::MigrationFailed, $this->setup->migrate($token));
        $this->database->migrateFailure = MigrateDatabaseFailure::NotConfigured;
        self::assertSame(MigrateFailure::StorageFailed, $this->setup->migrate($token));

        self::assertSame(SetupProgress::DatabaseConfigured, $this->records->record->progress);
    }

    public function testARejectedAdministratorKeepsTheSetupOpen(): void
    {
        $token = $this->migrated();
        $this->administrators->created = ['someone@verein.example'];

        self::assertSame(CreateAdministratorFailure::UsersExist, $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
        $this->administrators->failure = CreateFirstAdministratorFailure::Unavailable;
        self::assertSame(CreateAdministratorFailure::AccountsUnavailable, $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));

        self::assertFalse($this->setup->isInstalled());
        self::assertNotNull($this->codeFile->code);
        self::assertSame(SetupState::Migrated, $this->view($this->setup->status($token))->state);
    }

    public function testAnUndeletableCodeFileIsReported(): void
    {
        $token = $this->migrated();
        $this->codeFile->deleteFailure = DeleteSetupCodeFailure::FileNotDeleted;

        self::assertSame(CreateAdministratorFailure::StorageFailed, $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
    }

    public function testEveryStepIsRefusedOnceInstalled(): void
    {
        $token = $this->migrated();
        $this->view($this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));

        self::assertSame(ClaimRefused::SetupFinished, $this->setup->claim('AAAA-BBBB-CCCC'));
        self::assertSame(ConfigureDatabaseRefused::SetupFinished, $this->setup->configureDatabase($token, self::connection()));
        self::assertSame(MigrateFailure::SetupFinished, $this->setup->migrate($token));
        self::assertSame(CreateAdministratorFailure::SetupFinished, $this->setup->createAdministrator($token, 'bob@verein.example', 'Bob', 'correct horse battery staple'));
    }

    public function testAnUnreadableRecordFailsEveryStep(): void
    {
        $token = $this->migrated();
        $this->records->readFailure = ReadSetupRecordFailure::FileInvalid;

        self::assertSame(IsInstalledFailure::StorageFailed, $this->setup->isInstalled());
        self::assertSame(SetupStatusFailure::StorageFailed, $this->setup->status($token));
        self::assertSame(ClaimRefused::StorageFailed, $this->setup->claim($this->code()->value));
        self::assertSame(ConfigureDatabaseRefused::StorageFailed, $this->setup->configureDatabase($token, self::connection()));
        self::assertSame(MigrateFailure::StorageFailed, $this->setup->migrate($token));
        self::assertSame(CreateAdministratorFailure::StorageFailed, $this->setup->createAdministrator($token, 'anna@verein.example', 'Anna', 'correct horse battery staple'));
    }

    public function testAnUnwritableCodeFileFailsTheStatus(): void
    {
        $this->codeFile->writeFailure = WriteSetupCodeFailure::TemporaryFileNotWritten;

        self::assertSame(SetupStatusFailure::StorageFailed, $this->setup->status(null));
        self::assertSame(ClaimRefused::StorageFailed, $this->setup->claim('AAAA-BBBB-CCCC'));
        self::assertNull($this->codeFile->code);
    }

    public function testAnUnwritableRecordRefusesTheClaim(): void
    {
        $this->view($this->setup->status(null));
        $this->records->writeFailure = WriteSetupRecordFailure::FileNotWritten;

        self::assertSame(ClaimRefused::StorageFailed, $this->setup->claim($this->code()->value));
        self::assertSame(ClaimRefused::StorageFailed, $this->setup->claim('AAAA-AAAA-AAAA'));
        self::assertNull($this->records->record->claim);
    }

    public function testDeletingTheCodeFileEndsTheClaim(): void
    {
        $token = $this->claim();
        self::assertNull($this->codeFile->delete());

        self::assertSame(MigrateFailure::ClaimMissing, $this->setup->migrate($token));
        self::assertSame(SetupState::Unclaimed, $this->view($this->setup->status($token))->state);
        self::assertNotNull($this->codeFile->code, 'The next status writes a new code.');
        self::assertNull($this->records->record->claim);
    }

    public function testANewClaimReplacesTheEarlierOne(): void
    {
        $first = $this->claim();
        $second = $this->claim();

        self::assertNotSame($first, $second);
        self::assertSame(SetupState::ClaimedByOther, $this->view($this->setup->status($first))->state);
        self::assertSame(SetupState::ClaimedByYou, $this->view($this->setup->status($second))->state);
    }

    public function testTheCodeIgnoresCaseSpacesAndDashes(): void
    {
        $this->view($this->setup->status(null));
        $code = $this->code();

        $token = $this->token($this->setup->claim(' '.strtolower(str_replace('-', ' ', $code->value)).' '));

        self::assertSame(SetupState::ClaimedByYou, $this->view($this->setup->status($token))->state);
    }

    public function testWrongCodesAreThrottledForEveryone(): void
    {
        $this->view($this->setup->status(null));
        for ($i = 0; $i < SetupCodeThrottle::FREE_FAILURES + 1; ++$i) {
            self::assertSame(ClaimRefused::WrongCode, $this->setup->claim('AAAA-AAAA-AAAA'));
        }

        self::assertEquals(new ClaimDelayed(2), $this->setup->claim($this->code()->value), 'The correct code is refused during the delay.');

        $this->clock->advance(2);
        $token = $this->token($this->setup->claim($this->code()->value));
        self::assertSame(SetupState::ClaimedByYou, $this->view($this->setup->status($token))->state);
        self::assertSame(0, $this->records->record->failedCodes, 'A correct code forgets the wrong ones.');
    }

    public function testANewCodeForgetsTheWrongCodes(): void
    {
        $this->view($this->setup->status(null));
        for ($i = 0; $i < SetupCodeThrottle::FREE_FAILURES + 3; ++$i) {
            self::assertInstanceOf(Failure::class, $this->setup->claim('AAAA-AAAA-AAAA'));
        }
        self::assertNull($this->codeFile->delete());

        $this->view($this->setup->status(null));
        $token = $this->token($this->setup->claim($this->code()->value));

        self::assertSame(SetupState::ClaimedByYou, $this->view($this->setup->status($token))->state);
    }

    private function claim(): string
    {
        $this->view($this->setup->status(null));

        return $this->token($this->setup->claim($this->code()->value));
    }

    private function migrated(): string
    {
        $token = $this->claim();
        $this->view($this->setup->configureDatabase($token, self::connection()));
        $this->view($this->setup->migrate($token));

        return $token;
    }

    private function code(): SetupCode
    {
        $code = $this->codeFile->code;
        self::assertNotNull($code);

        return $code;
    }

    private function view(Failure|SetupView $view): SetupView
    {
        self::assertInstanceOf(SetupView::class, $view);

        return $view;
    }

    /**
     * @param array{string, SetupView}|Failure $claimed
     */
    private function token(array|Failure $claimed): string
    {
        self::assertIsArray($claimed);

        return $claimed[0];
    }

    private static function connection(string $password = 'secret'): DatabaseConnection
    {
        $connection = DatabaseConnection::parse('database', 3306, 'kcms', 'kcms', $password);
        self::assertInstanceOf(DatabaseConnection::class, $connection);

        return $connection;
    }
}
