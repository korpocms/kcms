<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;
use Kcms\Features\Installation\Domain\Internal\Assembly\InstallationAssembly;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\SetupDelayed;
use Kcms\Features\Installation\Domain\Model\SetupProblem;
use Kcms\Features\Installation\Domain\Model\SetupRejected;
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
    public function isInstalled(): bool
    {
        return $this->assembly()->setup()->isInstalled();
    }

    /**
     * The setup as the holder of this claim token sees it. While the setup
     * is not finished and the setup code file is missing, a new code is
     * written.
     */
    #[Unprotected]
    public function status(#[\SensitiveParameter] ?string $claimToken): SetupStatus
    {
        return self::toStatus($this->assembly()->setup()->status($claimToken));
    }

    /**
     * Claims the setup with the code from the setup code file.
     *
     * @throws SetupCodeThrottled while wrong codes delay the next attempt
     * @throws InstallationFailed if the code is wrong or the setup is finished
     */
    #[Unprotected]
    public function claim(#[\SensitiveParameter] string $code): SetupClaimed
    {
        try {
            [$token, $view] = $this->assembly()->setup()->claim($code);
        } catch (SetupDelayed $delayed) {
            throw new SetupCodeThrottled($delayed->retryAfterSeconds, $delayed);
        } catch (SetupRejected $rejected) {
            throw self::failed($rejected);
        }

        return new SetupClaimed($token, self::toStatus($view));
    }

    /**
     * Tests the database connection and writes it to the configuration.
     *
     * @throws InstallationFailed if the claim is missing, the connection fails, or the setup is finished
     */
    #[Unprotected]
    public function configureDatabase(#[\SensitiveParameter] ?string $claimToken, string $host, int $port, string $name, string $user, #[\SensitiveParameter] string $password): SetupStatus
    {
        try {
            return self::toStatus($this->assembly()->setup()->configureDatabase($claimToken, new DatabaseConnection($host, $port, $name, $user, $password)));
        } catch (SetupRejected $rejected) {
            throw self::failed($rejected);
        }
    }

    /**
     * Runs the core migrations that have not run yet.
     *
     * @throws InstallationFailed if the claim is missing, no database is configured, or the setup is finished
     */
    #[Unprotected]
    public function migrate(#[\SensitiveParameter] ?string $claimToken): SetupStatus
    {
        try {
            return self::toStatus($this->assembly()->setup()->migrate($claimToken));
        } catch (SetupRejected $rejected) {
            throw self::failed($rejected);
        }
    }

    /**
     * Creates the first administrator and finishes the setup.
     *
     * @throws InstallationFailed if the claim is missing, the migrations have not run, the setup is finished, or the administrator is rejected
     */
    #[Unprotected]
    public function createAdministrator(#[\SensitiveParameter] ?string $claimToken, string $email, string $displayName, #[\SensitiveParameter] string $password): SetupStatus
    {
        try {
            return self::toStatus($this->assembly()->setup()->createAdministrator($claimToken, $email, $displayName, $password));
        } catch (SetupRejected $rejected) {
            throw self::failed($rejected);
        }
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

    private static function failed(SetupRejected $rejected): InstallationFailed
    {
        return new InstallationFailed(match ($rejected->problem) {
            SetupProblem::WrongCode => InstallationProblem::WrongCode,
            SetupProblem::ClaimMissing => InstallationProblem::ClaimMissing,
            SetupProblem::ConnectionFailed => InstallationProblem::ConnectionFailed,
            SetupProblem::WrongState => InstallationProblem::WrongState,
            SetupProblem::AdministratorRejected => InstallationProblem::AdministratorRejected,
            SetupProblem::PrivilegeMissing => InstallationProblem::PrivilegeMissing,
        }, $rejected->getMessage(), $rejected);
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
