<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Mail\PublicApi\DeliveryStep;
use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\MailHeader;
use Kcms\Core\Mail\PublicApi\MailHeaderProblem;
use Kcms\Core\Mail\PublicApi\MailHeaderRefused;
use Kcms\Core\Mail\PublicApi\MailNotDelivered;
use Kcms\Core\Mail\PublicApi\MailNotSent;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsInvalid;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Mail\PublicApi\ParseMailSettingsFailure;
use Kcms\Core\Mail\PublicApi\ParseRecipientFailure;
use Kcms\Core\Mail\PublicApi\ReadMailSettingsFailure;
use Kcms\Core\Mail\PublicApi\Recipient;
use Kcms\Core\Mail\PublicApi\SaveMailSettingsFailure as StoreSaveFailure;
use Kcms\Core\Mail\PublicApi\SendMailFailure;
use Kcms\Core\Scheduler\PublicApi\JobOutcome;
use Kcms\Core\Scheduler\PublicApi\JobRun;
use Kcms\Core\Scheduler\PublicApi\RunJobsFailure as SchedulerRunJobsFailure;
use Kcms\Core\Scheduler\PublicApi\RunReport;
use Kcms\Core\Scheduler\PublicApi\RunStatus;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Scheduler\PublicApi\Trigger;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\System\Domain\Extensions\CallerContact;
use Kcms\Features\System\Domain\Extensions\CurrentContactFailure;
use Psr\Log\LoggerInterface;

/**
 * The triggers of the scheduled work that callers reach through the API
 * (ADR 033): the browser's tick and, for administrators, running the due
 * or the listed jobs now. Administrators also read information about the
 * installation and configure the sending of mail here (ADR 031).
 */
final readonly class SystemFacade
{
    /** The defaults of a new mail configuration: STARTTLS on the submission port. */
    private const int DEFAULT_MAIL_PORT = 587;

    public function __construct(
        private Scheduler $scheduler,
        private Security $security,
        private InstallationPaths $paths,
        private MailSettingsStore $mailSettings,
        private Mailer $mailer,
        private CallerContact $caller,
        private LoggerInterface $logger,
    ) {}

    /**
     * Runs due work, if any. Everyone may call it: it starts only work
     * that is due anyway and returns nothing about it.
     */
    #[Unprotected]
    public function tick(): void
    {
        $this->scheduler->runDueWork(Trigger::Request);
    }

    /**
     * Runs the jobs that are due by their stored state now, without
     * waiting for a trigger.
     */
    #[\NoDiscard]
    public function runDueJobs(): JobsRunReport|RunDueJobsFailure
    {
        $denied = $this->security->require(SystemPermission::RunJobs);
        if (null !== $denied) {
            return new RunDueJobsFailure($denied->principalIsAnonymous);
        }

        return self::report($this->scheduler->runDueWork(Trigger::Manual));
    }

    /**
     * Runs the listed jobs now, due or not, in the listed order.
     *
     * @param list<string> $jobIds
     */
    #[\NoDiscard]
    public function runJobs(array $jobIds): JobsRunReport|RunJobsFailure
    {
        $denied = $this->security->require(SystemPermission::RunJobs);
        if (null !== $denied) {
            return new RunJobsDenied($denied->principalIsAnonymous);
        }

        $report = $this->scheduler->runJobs($jobIds);
        if ($report instanceof SchedulerRunJobsFailure) {
            return new UnknownJobs($report->unknownJobIds);
        }

        return self::report($report);
    }

    /**
     * Information about the installation, by group.
     */
    #[\NoDiscard]
    public function info(): InfoFailure|SystemInfo
    {
        $denied = $this->security->require(SystemPermission::ReadInfo);
        if (null !== $denied) {
            return new InfoFailure($denied->principalIsAnonymous);
        }

        return new SystemInfo(new KcmsInfo($this->paths->releaseId, $this->paths->isDevelopmentRelease()));
    }

    /**
     * The mail settings, without the password.
     */
    #[\NoDiscard]
    public function mailSettings(): MailSettingsFailure|MailSettingsView
    {
        $denied = $this->security->require(SystemPermission::ManageMail);
        if (null !== $denied) {
            return new MailSettingsDenied($denied->principalIsAnonymous);
        }
        $lookup = $this->mailSettings->read();
        if ($lookup instanceof ReadMailSettingsFailure) {
            $this->logger->error('Mail settings unreadable', ['failure' => $lookup]);

            return MailSettingsRefused::SettingsUnreadable;
        }

        return self::mailView($lookup->settings);
    }

    /**
     * Stores the mail settings. The headers replace the stored ones.
     *
     * @param null|string                              $password  the new SMTP password; null keeps the stored one, "" removes it
     * @param list<array{name: string, value: string}> $headers   the headers added to every mail
     * @param int                                      $batchSize the most recipients of one message to many recipients
     */
    #[\NoDiscard]
    public function saveMailSettings(
        string $host,
        int $port,
        MailEncryptionMode $encryption,
        string $username,
        #[\SensitiveParameter]
        ?string $password,
        string $senderAddress,
        array $headers,
        int $batchSize,
    ): MailSettingsView|SaveMailSettingsFailure {
        $denied = $this->security->require(SystemPermission::ManageMail);
        if (null !== $denied) {
            return new SaveMailSettingsDenied($denied->principalIsAnonymous);
        }
        $settings = MailSettings::parse(
            $host,
            $port,
            match ($encryption) {
                MailEncryptionMode::None => MailEncryption::None,
                MailEncryptionMode::StartTls => MailEncryption::StartTls,
                MailEncryptionMode::Tls => MailEncryption::Tls,
            },
            $username,
            $password ?? '',
            $senderAddress,
            $headers,
            $batchSize,
        );
        if ($settings instanceof ParseMailSettingsFailure) {
            return self::rejected($settings);
        }
        $saved = $this->mailSettings->save($settings, null === $password);
        if ($saved instanceof StoreSaveFailure) {
            return match ($saved) {
                StoreSaveFailure::StoredSettingsUnreadable => SaveMailSettingsRefused::StoredSettingsUnreadable,
                StoreSaveFailure::NotWritten => SaveMailSettingsRefused::StorageFailed,
            };
        }

        return self::mailView($saved);
    }

    /**
     * Sends a test mail to the caller's own address with the stored
     * settings.
     *
     * @return SendTestMailFailure|string the address the mail was sent to
     */
    #[\NoDiscard]
    public function sendTestMail(): SendTestMailFailure|string
    {
        $denied = $this->security->require(SystemPermission::ManageMail);
        if (null !== $denied) {
            return new SendTestMailDenied($denied->principalIsAnonymous);
        }
        $contact = $this->caller->current();
        if ($contact instanceof CurrentContactFailure) {
            $this->logger->error('Test mail not sent', ['failure' => $contact]);

            return TestMailNotSent::Failed;
        }
        $recipient = Recipient::parse($contact->address, $contact->name);
        if ($recipient instanceof ParseRecipientFailure) {
            $this->logger->error('Test mail not sent', ['failure' => $recipient]);

            return TestMailNotSent::Failed;
        }
        $failure = $this->mailer->send($this->mailer->testMail($recipient));
        if ($failure instanceof SendMailFailure) {
            return match (true) {
                $failure instanceof MailNotSent => match ($failure) {
                    MailNotSent::NotConfigured => TestMailNotSent::MailUnavailable,
                    MailNotSent::SettingsUnreadable, MailNotSent::RenderingFailed => TestMailNotSent::Failed,
                },
                $failure instanceof MailNotDelivered => new TestMailNotDelivered(self::deliveryStep($failure->step), $failure->smtpCode),
            };
        }

        return $contact->address;
    }

    private static function mailView(?MailSettings $settings): MailSettingsView
    {
        if (null === $settings) {
            return new MailSettingsView(false, '', self::DEFAULT_MAIL_PORT, MailEncryptionMode::StartTls, '', false, '', [], MailSettings::DEFAULT_BATCH_SIZE);
        }

        return new MailSettingsView(
            true,
            $settings->host,
            $settings->port,
            match ($settings->encryption) {
                MailEncryption::None => MailEncryptionMode::None,
                MailEncryption::StartTls => MailEncryptionMode::StartTls,
                MailEncryption::Tls => MailEncryptionMode::Tls,
            },
            $settings->username,
            $settings->hasPassword(),
            $settings->senderAddress,
            array_map(static fn (MailHeader $header): MailHeaderEntry => new MailHeaderEntry($header->name, $header->value), $settings->headers),
            $settings->batchSize,
        );
    }

    #[\NoDiscard]
    private static function rejected(ParseMailSettingsFailure $failure): MailSettingsRejected
    {
        return match (true) {
            $failure instanceof MailSettingsInvalid => new MailSettingsRejected(match ($failure) {
                MailSettingsInvalid::HostInvalid => MailSettingsProblem::HostInvalid,
                MailSettingsInvalid::PortInvalid => MailSettingsProblem::PortInvalid,
                MailSettingsInvalid::UsernameInvalid => MailSettingsProblem::UsernameInvalid,
                MailSettingsInvalid::PasswordInvalid => MailSettingsProblem::PasswordInvalid,
                MailSettingsInvalid::SenderAddressInvalid => MailSettingsProblem::SenderAddressInvalid,
                MailSettingsInvalid::BatchSizeInvalid => MailSettingsProblem::BatchSizeInvalid,
            }),
            $failure instanceof MailHeaderRefused => new MailSettingsRejected(match ($failure->problem) {
                MailHeaderProblem::NameInvalid => MailSettingsProblem::HeaderNameInvalid,
                MailHeaderProblem::NameReserved => MailSettingsProblem::HeaderNameReserved,
                MailHeaderProblem::ValueInvalid => MailSettingsProblem::HeaderValueInvalid,
                MailHeaderProblem::Duplicate => MailSettingsProblem::HeaderDuplicate,
                MailHeaderProblem::TooMany => MailSettingsProblem::TooManyHeaders,
            }, $failure->index),
        };
    }

    private static function deliveryStep(DeliveryStep $step): MailDeliveryStep
    {
        return match ($step) {
            DeliveryStep::Connect => MailDeliveryStep::Connect,
            DeliveryStep::Authenticate => MailDeliveryStep::Authenticate,
            DeliveryStep::Sender => MailDeliveryStep::Sender,
            DeliveryStep::Recipient => MailDeliveryStep::Recipient,
            DeliveryStep::Message => MailDeliveryStep::Message,
            DeliveryStep::Other => MailDeliveryStep::Other,
        };
    }

    private static function report(RunReport $report): JobsRunReport
    {
        return new JobsRunReport(
            match ($report->status) {
                RunStatus::Locked => JobsRunStatus::Locked,
                RunStatus::Failed => JobsRunStatus::Failed,
                RunStatus::Ran, RunStatus::NotDue => JobsRunStatus::Ran,
            },
            array_map(static fn (JobRun $run): JobRunSummary => new JobRunSummary($run->jobId, match ($run->outcome) {
                JobOutcome::Done => JobRunOutcome::Done,
                JobOutcome::MoreWork => JobRunOutcome::MoreWork,
                JobOutcome::Failed => JobRunOutcome::Failed,
            }), $report->jobs),
        );
    }
}
