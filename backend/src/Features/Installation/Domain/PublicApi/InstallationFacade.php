<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;
use Kcms\Features\Installation\Domain\Internal\Assembly\InstallationAssembly;
use Kcms\Features\Installation\Domain\Internal\ClaimDelayed;
use Kcms\Features\Installation\Domain\Internal\ClaimFailure as SetupClaimFailure;
use Kcms\Features\Installation\Domain\Internal\ClaimRefused as SetupClaimRefused;
use Kcms\Features\Installation\Domain\Internal\ConfigureDatabaseFailure as SetupConfigureDatabaseFailure;
use Kcms\Features\Installation\Domain\Internal\ConfigureDatabaseRefused as SetupConfigureDatabaseRefused;
use Kcms\Features\Installation\Domain\Internal\CreateAdministratorFailure as SetupCreateAdministratorFailure;
use Kcms\Features\Installation\Domain\Internal\DatabaseConnectionFailed as SetupDatabaseConnectionFailed;
use Kcms\Features\Installation\Domain\Internal\DatabasePrivilegeMissing as SetupDatabasePrivilegeMissing;
use Kcms\Features\Installation\Domain\Internal\IsInstalledFailure as SetupIsInstalledFailure;
use Kcms\Features\Installation\Domain\Internal\MigrateFailure as SetupMigrateFailure;
use Kcms\Features\Installation\Domain\Internal\SetupStatusFailure as SetupServiceStatusFailure;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\SchemaStep as ModelSchemaStep;
use Kcms\Features\Installation\Domain\Model\SetupState;
use Kcms\Features\Installation\Domain\Model\SetupView;
use Psr\Log\LoggerInterface;

/**
 * The setup flow of ADR 025: claim with the setup code, database
 * connection, core migrations, first administrator. App/Composition asks
 * it whether the installation is finished before routing anything else.
 *
 * No method needs a permission, because no user exists before the setup
 * is finished. The steps are protected by the claim instead, which only
 * someone who can read the setup code file through FTP can get.
 */
final class InstallationFacade
{
    private ?InstallationAssembly $assembly = null;

    /**
     * @param string $documentRoot the directory of the front controllers, where the setup code file is written
     */
    public function __construct(
        private readonly InstallationConfiguration $configuration,
        private readonly string $documentRoot,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly FirstAdministratorCreator $administrators,
    ) {}

    /**
     * Whether the setup is finished. Until it is, only the setup
     * operations are available.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function isInstalled(): bool|IsInstalledFailure
    {
        $installed = $this->assembly()->setup()->isInstalled();
        if ($installed instanceof SetupIsInstalledFailure) {
            return match ($installed) {
                SetupIsInstalledFailure::StorageFailed => IsInstalledFailure::StorageFailed,
            };
        }

        return $installed;
    }

    /**
     * The setup as the holder of this claim token sees it. While the setup
     * is not finished and the setup code file is missing, a new code is
     * written.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function status(#[\SensitiveParameter] ?string $claimToken): SetupStatus|SetupStatusFailure
    {
        $view = $this->assembly()->setup()->status($claimToken);
        if ($view instanceof SetupServiceStatusFailure) {
            return match ($view) {
                SetupServiceStatusFailure::StorageFailed => SetupStatusFailure::StorageFailed,
                SetupServiceStatusFailure::RandomnessFailed => SetupStatusFailure::RandomnessFailed,
            };
        }

        return self::toStatus($view);
    }

    /**
     * Claims the setup with the code from the setup code file.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function claim(#[\SensitiveParameter] string $code): ClaimFailure|SetupClaimed
    {
        $claimed = $this->assembly()->setup()->claim($code);
        if ($claimed instanceof SetupClaimFailure) {
            return match (true) {
                $claimed instanceof ClaimDelayed => new ClaimThrottled($claimed->retryAfterSeconds),
                $claimed instanceof SetupClaimRefused => match ($claimed) {
                    SetupClaimRefused::WrongCode => ClaimRefused::WrongCode,
                    SetupClaimRefused::SetupFinished => ClaimRefused::SetupFinished,
                    SetupClaimRefused::StorageFailed => ClaimRefused::StorageFailed,
                    SetupClaimRefused::RandomnessFailed => ClaimRefused::RandomnessFailed,
                },
            };
        }
        [$token, $view] = $claimed;

        return new SetupClaimed($token, self::toStatus($view));
    }

    /**
     * Tests the database connection and writes it to the configuration.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function configureDatabase(#[\SensitiveParameter] ?string $claimToken, string $host, int $port, string $name, string $user, #[\SensitiveParameter] string $password): ConfigureDatabaseFailure|SetupStatus
    {
        $connection = DatabaseConnection::parse($host, $port, $name, $user, $password);
        if (!$connection instanceof DatabaseConnection) {
            return ConfigureDatabaseRefused::InvalidConnection;
        }
        $view = $this->assembly()->setup()->configureDatabase($claimToken, $connection);
        if ($view instanceof SetupConfigureDatabaseFailure) {
            return match (true) {
                $view instanceof SetupDatabaseConnectionFailed => new DatabaseConnectionFailed(null === $view->step ? null : self::toSchemaStep($view->step), $view->serverMessage),
                $view instanceof SetupDatabasePrivilegeMissing => new DatabasePrivilegeMissing(self::toSchemaStep($view->step), $view->serverMessage),
                $view instanceof SetupConfigureDatabaseRefused => match ($view) {
                    SetupConfigureDatabaseRefused::ClaimMissing => ConfigureDatabaseRefused::ClaimMissing,
                    SetupConfigureDatabaseRefused::SetupFinished => ConfigureDatabaseRefused::SetupFinished,
                    SetupConfigureDatabaseRefused::StorageFailed => ConfigureDatabaseRefused::StorageFailed,
                },
            };
        }

        return self::toStatus($view);
    }

    /**
     * Runs the core migrations that have not run yet.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function migrate(#[\SensitiveParameter] ?string $claimToken): MigrateFailure|SetupStatus
    {
        $view = $this->assembly()->setup()->migrate($claimToken);
        if ($view instanceof SetupMigrateFailure) {
            return match ($view) {
                SetupMigrateFailure::ClaimMissing => MigrateFailure::ClaimMissing,
                SetupMigrateFailure::SetupFinished => MigrateFailure::SetupFinished,
                SetupMigrateFailure::DatabaseNotConfigured => MigrateFailure::DatabaseNotConfigured,
                SetupMigrateFailure::StorageFailed => MigrateFailure::StorageFailed,
                SetupMigrateFailure::MigrationFailed => MigrateFailure::MigrationFailed,
            };
        }

        return self::toStatus($view);
    }

    /**
     * Creates the first administrator and finishes the setup.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function createAdministrator(#[\SensitiveParameter] ?string $claimToken, string $email, string $displayName, #[\SensitiveParameter] string $password): CreateAdministratorFailure|SetupStatus
    {
        $view = $this->assembly()->setup()->createAdministrator($claimToken, $email, $displayName, $password);
        if ($view instanceof SetupCreateAdministratorFailure) {
            return match ($view) {
                SetupCreateAdministratorFailure::ClaimMissing => CreateAdministratorFailure::ClaimMissing,
                SetupCreateAdministratorFailure::SetupFinished => CreateAdministratorFailure::SetupFinished,
                SetupCreateAdministratorFailure::NotMigrated => CreateAdministratorFailure::NotMigrated,
                SetupCreateAdministratorFailure::UsersExist => CreateAdministratorFailure::UsersExist,
                SetupCreateAdministratorFailure::InvalidEmail => CreateAdministratorFailure::InvalidEmail,
                SetupCreateAdministratorFailure::InvalidDisplayName => CreateAdministratorFailure::InvalidDisplayName,
                SetupCreateAdministratorFailure::PasswordTooShort => CreateAdministratorFailure::PasswordTooShort,
                SetupCreateAdministratorFailure::PasswordTooLong => CreateAdministratorFailure::PasswordTooLong,
                SetupCreateAdministratorFailure::AccountsUnavailable => CreateAdministratorFailure::AccountsUnavailable,
                SetupCreateAdministratorFailure::StorageFailed => CreateAdministratorFailure::StorageFailed,
            };
        }

        return self::toStatus($view);
    }

    private static function toStatus(SetupView $view): SetupStatus
    {
        $state = match ($view->state) {
            SetupState::Unclaimed => InstallationState::Unclaimed,
            SetupState::ClaimedByYou => InstallationState::ClaimedByYou,
            SetupState::ClaimedByOther => InstallationState::ClaimedByOther,
            SetupState::DatabaseConfigured => InstallationState::DatabaseConfigured,
            SetupState::Migrated => InstallationState::Migrated,
            SetupState::Installed => InstallationState::Installed,
        };
        $database = $view->database;

        return new SetupStatus($state, null === $database ? null : new SuggestedDatabase($database->host, $database->port, $database->name, $database->user));
    }

    private static function toSchemaStep(ModelSchemaStep $step): SchemaStep
    {
        return match ($step) {
            ModelSchemaStep::DropTables => SchemaStep::DropTables,
            ModelSchemaStep::CreateTables => SchemaStep::CreateTables,
            ModelSchemaStep::CreateForeignKeys => SchemaStep::CreateForeignKeys,
            ModelSchemaStep::AlterTables => SchemaStep::AlterTables,
            ModelSchemaStep::WriteRows => SchemaStep::WriteRows,
        };
    }

    private function assembly(): InstallationAssembly
    {
        return $this->assembly ??= new InstallationAssembly(
            $this->configuration,
            $this->documentRoot,
            $this->clock,
            $this->logger,
            $this->administrators,
        );
    }
}
