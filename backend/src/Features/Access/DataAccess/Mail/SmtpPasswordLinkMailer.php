<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Mail;

use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\MailNotDelivered;
use Kcms\Core\Mail\PublicApi\MailNotSent;
use Kcms\Core\Mail\PublicApi\ParseRecipientFailure;
use Kcms\Core\Mail\PublicApi\Recipient;
use Kcms\Core\Mail\PublicApi\SendMailFailure;
use Kcms\Core\Mail\PublicApi\TemplateMail;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\ActivationFailure;
use Kcms\Features\Access\Domain\Ports\AdminNoticeFailure;
use Kcms\Features\Access\Domain\Ports\CheckAvailabilityFailure;
use Kcms\Features\Access\Domain\Ports\PasswordLinkMailer;
use Kcms\Features\Access\Domain\Ports\ResetFailure;
use Psr\Log\LoggerInterface;

/**
 * Sends the mails of password links through core Mail (ADR 031): plain
 * text from the Latte templates next to this class, with times in the
 * instance's time zone (ADR 038). Links lead to the main address, the
 * first origin of config/instance.php (ADR 030).
 */
final readonly class SmtpPasswordLinkMailer implements PasswordLinkMailer
{
    private const string FEATURE = 'access';

    private const string FORGOT_PATH = '/app/password/forgot';

    /** Such as "29.12.2026 um 14:30 Uhr". */
    private const string TIME_FORMAT = 'd.m.Y \u\m H:i \U\h\r';

    public function __construct(
        private Mailer $mailer,
        private InstallationConfiguration $configuration,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function checkAvailability(): ?CheckAvailabilityFailure
    {
        if (!$this->mailer->isConfigured()) {
            return CheckAvailabilityFailure::MailNotConfigured;
        }

        return null === $this->mainAddress() ? CheckAvailabilityFailure::MainAddressMissing : null;
    }

    #[\NoDiscard]
    public function activation(User $user, #[\SensitiveParameter] string $url, \DateTimeImmutable $expiresAt): ?ActivationFailure
    {
        $mainAddress = $this->mainAddress();
        if (null === $mainAddress) {
            return ActivationFailure::MainAddressMissing;
        }
        $recipient = $this->recipient($user);
        if (null === $recipient) {
            return ActivationFailure::NotDelivered;
        }
        $failure = $this->mailer->send(new TemplateMail(
            $recipient,
            'Dein Konto bei '.$this->mailer->senderName(),
            __DIR__.'/activation.latte',
            new ActivationMailState($user->displayName, $url, self::time($expiresAt), $user->email, $mainAddress.self::FORGOT_PATH),
            'Du erhältst diese E-Mail, weil für dich ein Konto angelegt wurde.',
            self::FEATURE,
        ));

        return match (self::notSent($failure)) {
            null => null,
            AdminNoticeFailure::MailNotConfigured => ActivationFailure::MailNotConfigured,
            AdminNoticeFailure::NotDelivered => ActivationFailure::NotDelivered,
        };
    }

    #[\NoDiscard]
    public function reset(User $user, #[\SensitiveParameter] string $url, \DateTimeImmutable $expiresAt): ?ResetFailure
    {
        if (null === $this->mainAddress()) {
            return ResetFailure::MainAddressMissing;
        }
        $recipient = $this->recipient($user);
        if (null === $recipient) {
            return ResetFailure::NotDelivered;
        }
        $failure = $this->mailer->send(new TemplateMail(
            $recipient,
            'Passwort zurücksetzen',
            __DIR__.'/reset.latte',
            new ResetMailState($user->displayName, $url, self::time($expiresAt)),
            'Du erhältst diese E-Mail, weil für dein Konto ein Link zum Zurücksetzen des Passworts erstellt wurde.',
            self::FEATURE,
        ));

        return match (self::notSent($failure)) {
            null => null,
            AdminNoticeFailure::MailNotConfigured => ResetFailure::MailNotConfigured,
            AdminNoticeFailure::NotDelivered => ResetFailure::NotDelivered,
        };
    }

    #[\NoDiscard]
    public function adminNotice(User $user, string $issuerName, \DateTimeImmutable $issuedAt): ?AdminNoticeFailure
    {
        $recipient = $this->recipient($user);
        if (null === $recipient) {
            return AdminNoticeFailure::NotDelivered;
        }

        return self::notSent($this->mailer->send(new TemplateMail(
            $recipient,
            'Ein Link für dein Konto wurde erstellt',
            __DIR__.'/admin-notice.latte',
            new AdminNoticeMailState($user->displayName, $issuerName, self::time($issuedAt)),
            'Du erhältst diese E-Mail, weil für dein Konto ein Link zum Zurücksetzen des Passworts erstellt wurde.',
            self::FEATURE,
        )));
    }

    /**
     * The main address without a trailing slash, or null while there is
     * none or it cannot be read.
     */
    private function mainAddress(): ?string
    {
        $origins = $this->configuration->instanceOrigins();
        if ($origins instanceof InstanceOriginsFailure) {
            $this->logger->error('Reading the main address failed', ['failure' => $origins]);

            return null;
        }

        return isset($origins[0]) ? rtrim($origins[0], '/') : null;
    }

    private function recipient(User $user): ?Recipient
    {
        $recipient = Recipient::parse($user->email, $user->displayName);
        if ($recipient instanceof ParseRecipientFailure) {
            $this->logger->error('Mail not sent', ['user' => $user->id, 'failure' => $recipient]);

            return null;
        }

        return $recipient;
    }

    /**
     * The mailer's failure as the coarser one of the notice, which the
     * mails with a link refine; the mailer has logged the details.
     */
    #[\NoDiscard]
    private static function notSent(?SendMailFailure $failure): ?AdminNoticeFailure
    {
        return match (true) {
            null === $failure => null,
            $failure instanceof MailNotSent => match ($failure) {
                MailNotSent::NotConfigured => AdminNoticeFailure::MailNotConfigured,
                MailNotSent::SettingsUnreadable, MailNotSent::RenderingFailed => AdminNoticeFailure::NotDelivered,
            },
            $failure instanceof MailNotDelivered => AdminNoticeFailure::NotDelivered,
        };
    }

    private static function time(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(InstanceTimeZone::zone())->format(self::TIME_FORMAT);
    }
}
