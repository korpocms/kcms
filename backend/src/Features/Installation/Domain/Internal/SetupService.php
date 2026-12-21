<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorRejected;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseTestProblem;
use Kcms\Features\Installation\Domain\Model\SetupClaim;
use Kcms\Features\Installation\Domain\Model\SetupCode;
use Kcms\Features\Installation\Domain\Model\SetupDelayed;
use Kcms\Features\Installation\Domain\Model\SetupProblem;
use Kcms\Features\Installation\Domain\Model\SetupProgress;
use Kcms\Features\Installation\Domain\Model\SetupRecord;
use Kcms\Features\Installation\Domain\Model\SetupRejected;
use Kcms\Features\Installation\Domain\Model\SetupState;
use Kcms\Features\Installation\Domain\Model\SetupView;
use Kcms\Features\Installation\Domain\Ports\InstallationDatabase;
use Kcms\Features\Installation\Domain\Ports\SetupCodeFile;
use Kcms\Features\Installation\Domain\Ports\SetupRecordStore;
use Psr\Log\LoggerInterface;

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

    public function isInstalled(): bool
    {
        return SetupProgress::Installed === $this->records->read()->progress;
    }

    /**
     * The setup as the holder of this claim token sees it. While the setup
     * is not finished and the code file is missing, this writes a new
     * code, which ends every earlier claim.
     */
    public function status(#[\SensitiveParameter] ?string $claimToken): SetupView
    {
        if ($this->isInstalled()) {
            return new SetupView(SetupState::Installed);
        }

        return $this->records->exclusively(function () use ($claimToken): SetupView {
            $record = $this->records->read();
            $code = $this->currentCode($record);
            if (!$this->holdsClaim($record, $code, $claimToken)) {
                return new SetupView($record->claim?->codeFingerprint === $code->fingerprint() ? SetupState::ClaimedByOther : SetupState::Unclaimed);
            }

            return $this->claimantView($record);
        });
    }

    /**
     * Claims the setup with the code from the code file. A new claim
     * replaces the earlier one.
     *
     * @return array{string, SetupView} the claim token and the setup as the new claimant sees it
     *
     * @throws SetupDelayed  while wrong codes delay the next attempt
     * @throws SetupRejected if the setup is finished or the code is wrong
     */
    public function claim(#[\SensitiveParameter] string $enteredCode): array
    {
        return $this->records->exclusively(function () use ($enteredCode): array {
            $record = $this->records->read();
            $this->refuseWhenInstalled($record);
            $code = $this->currentCode($record);
            $record = $this->records->read();
            $now = $this->clock->now();

            $retryAfter = $this->throttle->retryAfter($record, $now);
            if ($retryAfter > 0) {
                $this->logger->notice('Setup code throttled', ['retryAfter' => $retryAfter]);

                throw new SetupDelayed($retryAfter);
            }

            $normalized = $this->codes->normalize($enteredCode);
            if (null === $normalized || !hash_equals($code->value, $normalized)) {
                $this->records->write($this->throttle->recordFailure($record, $now));
                $this->logger->warning('Wrong setup code entered');

                throw new SetupRejected(SetupProblem::WrongCode, 'The setup code is wrong.');
            }

            $token = self::base64Url(random_bytes(self::TOKEN_BYTES));
            $record = $record->withClaim(new SetupClaim(self::hash($token), $code->fingerprint()));
            $this->records->write($record);
            $this->logger->info('Setup claimed');

            return [$token, $this->claimantView($record)];
        });
    }

    /**
     * Tests the connection and saves it. It can be repeated until the setup
     * is finished; a new connection needs the migrations again.
     *
     * @throws SetupRejected if the claim is missing, the setup is finished, the connection fails, or the user may not change the schema
     */
    public function configureDatabase(#[\SensitiveParameter] ?string $claimToken, DatabaseConnection $connection): SetupView
    {
        return $this->records->exclusively(function () use ($claimToken, $connection): SetupView {
            $record = $this->claimedRecord($claimToken);

            $failure = $this->database->test($connection);
            if (null !== $failure) {
                $context = ['host' => $connection->host, 'port' => $connection->port, 'error' => $failure->reason];

                throw match ($failure->problem) {
                    DatabaseTestProblem::ConnectionFailed => $this->rejected('Setup database connection failed', $context, SetupProblem::ConnectionFailed, 'The database does not accept the connection: '.$failure->reason),
                    DatabaseTestProblem::PrivilegeMissing => $this->rejected('Setup database rights missing', $context, SetupProblem::PrivilegeMissing, $failure->reason),
                };
            }
            $this->database->save($connection);
            $record = $record->withProgress(SetupProgress::DatabaseConfigured);
            $this->records->write($record);
            $this->logger->info('Setup database configured', ['host' => $connection->host, 'port' => $connection->port, 'name' => $connection->name]);

            return $this->claimantView($record);
        });
    }

    /**
     * Runs the core migrations that have not run yet.
     *
     * @throws SetupRejected if the claim is missing, no database is configured, or the setup is finished
     */
    public function migrate(#[\SensitiveParameter] ?string $claimToken): SetupView
    {
        return $this->records->exclusively(function () use ($claimToken): SetupView {
            $record = $this->claimedRecord($claimToken);
            if (!in_array($record->progress, [SetupProgress::DatabaseConfigured, SetupProgress::Migrated], true)) {
                throw new SetupRejected(SetupProblem::WrongState, 'Configure the database first.');
            }

            $versions = $this->database->migrate();
            $record = $record->withProgress(SetupProgress::Migrated);
            $this->records->write($record);
            $this->logger->info('Setup migrations ran', ['versions' => $versions]);

            return $this->claimantView($record);
        });
    }

    /**
     * Creates the first administrator and finishes the setup: the code
     * file and the claim are deleted.
     *
     * @throws SetupRejected if the claim is missing, the migrations have not run, the setup is finished, or the administrator is rejected
     */
    public function createAdministrator(#[\SensitiveParameter] ?string $claimToken, string $email, string $displayName, #[\SensitiveParameter] string $password): SetupView
    {
        return $this->records->exclusively(function () use ($claimToken, $email, $displayName, $password): SetupView {
            $record = $this->claimedRecord($claimToken);
            if (SetupProgress::Migrated !== $record->progress) {
                throw new SetupRejected(SetupProblem::WrongState, 'Run the migrations first.');
            }

            try {
                $this->administrators->create($email, $displayName, $password);
            } catch (FirstAdministratorRejected $rejected) {
                throw new SetupRejected(SetupProblem::AdministratorRejected, $rejected->getMessage());
            }

            $this->records->write(new SetupRecord(SetupProgress::Installed));
            $this->codeFile->delete();
            $this->logger->info('Setup finished');

            return new SetupView(SetupState::Installed);
        });
    }

    /**
     * Logs why the database was refused and returns the refusal to throw.
     *
     * @param array<string, int|string> $context
     */
    private function rejected(string $event, array $context, SetupProblem $problem, string $message): SetupRejected
    {
        $this->logger->notice($event, $context);

        return new SetupRejected($problem, $message);
    }

    /**
     * The code in the code file. If the file is missing, a new code is
     * written and the earlier claim and wrong codes are forgotten.
     */
    private function currentCode(SetupRecord $record): SetupCode
    {
        $code = $this->codeFile->read();
        if (null !== $code) {
            return $code;
        }

        $code = $this->codes->generate();
        $this->codeFile->write($code);
        $this->records->write(new SetupRecord($record->progress));
        $this->logger->info('Setup code generated');

        return $code;
    }

    /**
     * @throws SetupRejected if the setup is finished or the token holds no valid claim
     */
    private function claimedRecord(?string $claimToken): SetupRecord
    {
        $record = $this->records->read();
        $this->refuseWhenInstalled($record);
        $code = $this->codeFile->read();
        if (null === $code || !$this->holdsClaim($record, $code, $claimToken)) {
            throw new SetupRejected(SetupProblem::ClaimMissing, 'Claim the setup with the setup code first.');
        }

        return $record;
    }

    private function refuseWhenInstalled(SetupRecord $record): void
    {
        if (SetupProgress::Installed === $record->progress) {
            throw new SetupRejected(SetupProblem::WrongState, 'The setup is finished.');
        }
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
