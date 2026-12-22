<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Installation\Domain\Extensions\CreateFirstAdministratorFailure;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\SetupClaim;
use Kcms\Features\Installation\Domain\Model\SetupCode;
use Kcms\Features\Installation\Domain\Model\SetupProgress;
use Kcms\Features\Installation\Domain\Model\SetupRecord;
use Kcms\Features\Installation\Domain\Model\SetupState;
use Kcms\Features\Installation\Domain\Model\SetupView;
use Kcms\Features\Installation\Domain\Ports\InstallationDatabase;
use Kcms\Features\Installation\Domain\Ports\LockSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\MigrateDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\ReadSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\SetupCodeFile;
use Kcms\Features\Installation\Domain\Ports\SetupRecordStore;
use Kcms\Features\Installation\Domain\Ports\TestConnectionFailed;
use Kcms\Features\Installation\Domain\Ports\TestDatabaseError;
use Kcms\Features\Installation\Domain\Ports\TestPrivilegeMissing;
use Psr\Log\LoggerInterface;
use Random\RandomException;

/**
 * The setup flow of ADR 025 as a state machine:
 *
 *     started ──claim──▶ (claimed) ──database──▶ database-configured
 *       ──migrations──▶ migrated ──first administrator──▶ installed
 *
 * The claim is independent of the progress: a correct setup code gives
 * the caller a claim token, and every step after the claim needs it. A
 * claim is valid only while the code file holds the code it was made
 * with, so deleting the file ends it. Once installed, every step is
 * refused, and the code file and the claim are gone.
 */
final readonly class SetupService
{
    private const int TOKEN_BYTES = 32;

    public function __construct(
        private SetupRecordStore $records,
        private SetupCodeFile $codeFile,
        private InstallationDatabase $database,
        private FirstAdministratorCreator $administrators,
        private SetupCodes $codes,
        private SetupCodeThrottle $throttle,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function isInstalled(): bool|IsInstalledFailure
    {
        $record = $this->records->read();
        if ($record instanceof ReadSetupRecordFailure) {
            return IsInstalledFailure::StorageFailed;
        }

        return SetupProgress::Installed === $record->progress;
    }

    /**
     * The setup as the holder of this claim token sees it. While the setup
     * is not finished and the code file is missing, this writes a new
     * code, which ends every earlier claim.
     */
    #[\NoDiscard]
    public function status(#[\SensitiveParameter] ?string $claimToken): SetupStatusFailure|SetupView
    {
        $installed = $this->isInstalled();
        if ($installed instanceof IsInstalledFailure) {
            return SetupStatusFailure::StorageFailed;
        }
        if ($installed) {
            return new SetupView(SetupState::Installed);
        }

        $view = $this->records->exclusively(function () use ($claimToken): SetupStatusFailure|SetupView {
            $record = $this->records->read();
            if ($record instanceof ReadSetupRecordFailure) {
                return SetupStatusFailure::StorageFailed;
            }
            $code = $this->currentCode($record);
            if ($code instanceof SetupStatusFailure) {
                return $code;
            }
            if (!$this->holdsClaim($record, $code, $claimToken)) {
                return new SetupView($record->claim?->codeFingerprint === $code->fingerprint() ? SetupState::ClaimedByOther : SetupState::Unclaimed);
            }

            return $this->claimantView($record);
        });

        return $view instanceof LockSetupRecordFailure ? SetupStatusFailure::StorageFailed : $view;
    }

    /**
     * Claims the setup with the code from the code file. A new claim
     * replaces the earlier one.
     *
     * @return array{string, SetupView}|ClaimFailure the claim token and the setup as the new claimant sees it
     */
    #[\NoDiscard]
    public function claim(#[\SensitiveParameter] string $enteredCode): array|ClaimFailure
    {
        $claimed = $this->records->exclusively(function () use ($enteredCode): array|ClaimFailure {
            $record = $this->records->read();
            if ($record instanceof ReadSetupRecordFailure) {
                return ClaimRefused::StorageFailed;
            }
            if (SetupProgress::Installed === $record->progress) {
                return ClaimRefused::SetupFinished;
            }
            $code = $this->currentCode($record);
            if ($code instanceof SetupStatusFailure) {
                return match ($code) {
                    SetupStatusFailure::StorageFailed => ClaimRefused::StorageFailed,
                    SetupStatusFailure::RandomnessFailed => ClaimRefused::RandomnessFailed,
                };
            }
            // A new code forgets the earlier claim and wrong codes.
            $record = $this->records->read();
            if ($record instanceof ReadSetupRecordFailure) {
                return ClaimRefused::StorageFailed;
            }
            $now = $this->clock->now();

            $retryAfter = $this->throttle->retryAfter($record, $now);
            if ($retryAfter > 0) {
                $this->logger->notice('Setup code throttled', ['retryAfter' => $retryAfter]);

                return new ClaimDelayed($retryAfter);
            }

            $normalized = $this->codes->normalize($enteredCode);
            if (null === $normalized || !hash_equals($code->value, $normalized)) {
                if (null !== $this->records->write($this->throttle->recordFailure($record, $now))) {
                    return ClaimRefused::StorageFailed;
                }
                $this->logger->warning('Wrong setup code entered');

                return ClaimRefused::WrongCode;
            }

            try {
                $token = self::base64Url(random_bytes(self::TOKEN_BYTES));
            } catch (RandomException) {
                $this->logger->error('No randomness for the claim token');

                return ClaimRefused::RandomnessFailed;
            }
            $record = $record->withClaim(new SetupClaim(self::hash($token), $code->fingerprint()));
            if (null !== $this->records->write($record)) {
                return ClaimRefused::StorageFailed;
            }
            $this->logger->info('Setup claimed');

            return [$token, $this->claimantView($record)];
        });

        return $claimed instanceof LockSetupRecordFailure ? ClaimRefused::StorageFailed : $claimed;
    }

    /**
     * Tests the connection and saves it. It can be repeated until the setup
     * is finished; a new connection needs the migrations again.
     */
    #[\NoDiscard]
    public function configureDatabase(#[\SensitiveParameter] ?string $claimToken, DatabaseConnection $connection): ConfigureDatabaseFailure|SetupView
    {
        $view = $this->records->exclusively(function () use ($claimToken, $connection): ConfigureDatabaseFailure|SetupView {
            $record = $this->claimedRecord($claimToken);
            if ($record instanceof ClaimedRecordFailure) {
                return match ($record) {
                    ClaimedRecordFailure::ClaimMissing => ConfigureDatabaseRefused::ClaimMissing,
                    ClaimedRecordFailure::SetupFinished => ConfigureDatabaseRefused::SetupFinished,
                    ClaimedRecordFailure::StorageFailed => ConfigureDatabaseRefused::StorageFailed,
                };
            }

            $failure = $this->database->test($connection);
            if (null !== $failure) {
                $context = ['host' => $connection->host, 'port' => $connection->port];

                return match (true) {
                    $failure instanceof TestConnectionFailed => $this->refused(
                        'Setup database connection failed',
                        [...$context, 'step' => $failure->step?->name, 'error' => $failure->serverMessage],
                        new DatabaseConnectionFailed($failure->step, $failure->serverMessage),
                    ),
                    $failure instanceof TestPrivilegeMissing => $this->refused(
                        'Setup database rights missing',
                        [...$context, 'step' => $failure->step->name, 'error' => $failure->serverMessage],
                        new DatabasePrivilegeMissing($failure->step, $failure->serverMessage),
                    ),
                    $failure instanceof TestDatabaseError => ConfigureDatabaseRefused::StorageFailed,
                };
            }
            if (null !== $this->database->save($connection)) {
                return ConfigureDatabaseRefused::StorageFailed;
            }
            $record = $record->withProgress(SetupProgress::DatabaseConfigured);
            if (null !== $this->records->write($record)) {
                return ConfigureDatabaseRefused::StorageFailed;
            }
            $this->logger->info('Setup database configured', ['host' => $connection->host, 'port' => $connection->port, 'name' => $connection->name]);

            return $this->claimantView($record);
        });

        return $view instanceof LockSetupRecordFailure ? ConfigureDatabaseRefused::StorageFailed : $view;
    }

    /**
     * Runs the core migrations that have not run yet.
     */
    #[\NoDiscard]
    public function migrate(#[\SensitiveParameter] ?string $claimToken): MigrateFailure|SetupView
    {
        $view = $this->records->exclusively(function () use ($claimToken): MigrateFailure|SetupView {
            $record = $this->claimedRecord($claimToken);
            if ($record instanceof ClaimedRecordFailure) {
                return match ($record) {
                    ClaimedRecordFailure::ClaimMissing => MigrateFailure::ClaimMissing,
                    ClaimedRecordFailure::SetupFinished => MigrateFailure::SetupFinished,
                    ClaimedRecordFailure::StorageFailed => MigrateFailure::StorageFailed,
                };
            }
            if (!in_array($record->progress, [SetupProgress::DatabaseConfigured, SetupProgress::Migrated], true)) {
                return MigrateFailure::DatabaseNotConfigured;
            }

            $versions = $this->database->migrate();
            if ($versions instanceof MigrateDatabaseFailure) {
                return match ($versions) {
                    MigrateDatabaseFailure::NotConfigured, MigrateDatabaseFailure::ConfigurationInvalid => MigrateFailure::StorageFailed,
                    MigrateDatabaseFailure::MigrationFailed => MigrateFailure::MigrationFailed,
                };
            }
            $record = $record->withProgress(SetupProgress::Migrated);
            if (null !== $this->records->write($record)) {
                return MigrateFailure::StorageFailed;
            }
            $this->logger->info('Setup migrations ran', ['versions' => $versions]);

            return $this->claimantView($record);
        });

        return $view instanceof LockSetupRecordFailure ? MigrateFailure::StorageFailed : $view;
    }

    /**
     * Creates the first administrator and finishes the setup: the code
     * file and the claim are deleted.
     */
    #[\NoDiscard]
    public function createAdministrator(#[\SensitiveParameter] ?string $claimToken, string $email, string $displayName, #[\SensitiveParameter] string $password): CreateAdministratorFailure|SetupView
    {
        $view = $this->records->exclusively(function () use ($claimToken, $email, $displayName, $password): CreateAdministratorFailure|SetupView {
            $record = $this->claimedRecord($claimToken);
            if ($record instanceof ClaimedRecordFailure) {
                return match ($record) {
                    ClaimedRecordFailure::ClaimMissing => CreateAdministratorFailure::ClaimMissing,
                    ClaimedRecordFailure::SetupFinished => CreateAdministratorFailure::SetupFinished,
                    ClaimedRecordFailure::StorageFailed => CreateAdministratorFailure::StorageFailed,
                };
            }
            if (SetupProgress::Migrated !== $record->progress) {
                return CreateAdministratorFailure::NotMigrated;
            }

            $rejected = $this->administrators->create($email, $displayName, $password);
            if (null !== $rejected) {
                return match ($rejected) {
                    CreateFirstAdministratorFailure::UsersExist => CreateAdministratorFailure::UsersExist,
                    CreateFirstAdministratorFailure::InvalidEmail => CreateAdministratorFailure::InvalidEmail,
                    CreateFirstAdministratorFailure::InvalidDisplayName => CreateAdministratorFailure::InvalidDisplayName,
                    CreateFirstAdministratorFailure::PasswordTooShort => CreateAdministratorFailure::PasswordTooShort,
                    CreateFirstAdministratorFailure::PasswordTooLong => CreateAdministratorFailure::PasswordTooLong,
                    CreateFirstAdministratorFailure::Unavailable => CreateAdministratorFailure::AccountsUnavailable,
                };
            }

            if (null !== $this->records->write(new SetupRecord(SetupProgress::Installed))) {
                return CreateAdministratorFailure::StorageFailed;
            }
            if (null !== $this->codeFile->delete()) {
                return CreateAdministratorFailure::StorageFailed;
            }
            $this->logger->info('Setup finished');

            return new SetupView(SetupState::Installed);
        });

        return $view instanceof LockSetupRecordFailure ? CreateAdministratorFailure::StorageFailed : $view;
    }

    /**
     * Logs why the database was refused and returns the refusal.
     *
     * @template F of DatabaseConnectionFailed|DatabasePrivilegeMissing
     *
     * @param array<string, null|int|string> $context
     * @param F                              $failure
     *
     * @return F
     */
    #[\NoDiscard]
    private function refused(string $event, array $context, DatabaseConnectionFailed|DatabasePrivilegeMissing $failure): DatabaseConnectionFailed|DatabasePrivilegeMissing
    {
        $this->logger->notice($event, $context);

        return $failure;
    }

    /**
     * The code in the code file. If the file is missing, a new code is
     * written and the earlier claim and wrong codes are forgotten.
     */
    #[\NoDiscard]
    private function currentCode(SetupRecord $record): SetupCode|SetupStatusFailure
    {
        $code = $this->codeFile->read();
        if (null !== $code) {
            return $code;
        }

        $code = $this->codes->generate();
        if ($code instanceof GenerateSetupCodeFailure) {
            $this->logger->error('No randomness for a setup code');

            return SetupStatusFailure::RandomnessFailed;
        }
        if (null !== $this->codeFile->write($code) || null !== $this->records->write(new SetupRecord($record->progress))) {
            return SetupStatusFailure::StorageFailed;
        }
        $this->logger->info('Setup code generated');

        return $code;
    }

    /**
     * The record, if the setup is not finished and the token holds a
     * valid claim.
     */
    #[\NoDiscard]
    private function claimedRecord(?string $claimToken): ClaimedRecordFailure|SetupRecord
    {
        $record = $this->records->read();
        if ($record instanceof ReadSetupRecordFailure) {
            return ClaimedRecordFailure::StorageFailed;
        }
        if (SetupProgress::Installed === $record->progress) {
            return ClaimedRecordFailure::SetupFinished;
        }
        $code = $this->codeFile->read();
        if (null === $code || !$this->holdsClaim($record, $code, $claimToken)) {
            return ClaimedRecordFailure::ClaimMissing;
        }

        return $record;
    }

    private function holdsClaim(SetupRecord $record, SetupCode $code, ?string $claimToken): bool
    {
        return null !== $claimToken
            && null !== $record->claim
            && hash_equals($record->claim->codeFingerprint, $code->fingerprint())
            && hash_equals($record->claim->tokenHash, self::hash($claimToken));
    }

    private function claimantView(SetupRecord $record): SetupView
    {
        $state = match ($record->progress) {
            SetupProgress::Started => SetupState::ClaimedByYou,
            SetupProgress::DatabaseConfigured => SetupState::DatabaseConfigured,
            SetupProgress::Migrated => SetupState::Migrated,
            SetupProgress::Installed => SetupState::Installed,
        };

        return new SetupView($state, SetupState::Installed === $state ? null : $this->database->suggestion());
    }

    private static function hash(string $token): string
    {
        return hash('sha256', $token);
    }

    private static function base64Url(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
}
