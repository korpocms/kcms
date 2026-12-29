<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess\Mail;

use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\ParseRecipientFailure;
use Kcms\Core\Mail\PublicApi\Recipient;
use Kcms\Core\Mail\PublicApi\TemplateMail;
use Kcms\Features\Website\Domain\Model\ContactMessage;
use Kcms\Features\Website\Domain\Ports\ContactMailer;
use Kcms\Features\Website\Domain\Ports\SendMessageFailure;
use Psr\Log\LoggerInterface;

/**
 * Sends the messages of the contact form through core Mail (ADR 031). The
 * visitor is only the Reply-To, never the sender. The subject is kept in
 * the send log, so it names the page and nothing about the visitor.
 */
final readonly class SmtpContactMailer implements ContactMailer
{
    private const string FEATURE = 'website';

    public function __construct(
        private Mailer $mailer,
        private LoggerInterface $logger,
    ) {}

    public function isConfigured(): bool
    {
        return $this->mailer->isConfigured();
    }

    #[\NoDiscard]
    public function sendMessage(string $recipient, ContactMessage $message, string $pageTitle): ?SendMessageFailure
    {
        $to = Recipient::parse($recipient);
        if ($to instanceof ParseRecipientFailure) {
            $this->logger->error('Contact address is no e-mail address', ['failure' => $to]);

            return SendMessageFailure::RecipientInvalid;
        }
        $replyTo = Recipient::parse($message->email, $message->name);
        if ($replyTo instanceof ParseRecipientFailure) {
            $this->logger->error('Address of a contact form message refused', ['failure' => $replyTo]);

            return SendMessageFailure::NotSent;
        }
        $failure = $this->mailer->send(new TemplateMail(
            $to,
            'Kontaktformular: '.$pageTitle,
            __DIR__.'/contact-message.latte',
            new ContactMessageMailState($message->name, $message->email, $message->phone, $message->message, $pageTitle),
            'Du erhältst diese E-Mail, weil deine Adresse als Kontaktadresse der Website eingetragen ist.',
            self::FEATURE,
            $replyTo,
        ));

        return null === $failure ? null : SendMessageFailure::NotSent;
    }
}
