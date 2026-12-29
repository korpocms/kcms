<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\ContactMessage;
use Kcms\Features\Website\Domain\Model\ParseContactMessageFailure;
use Kcms\Features\Website\Domain\Ports\AddSubmissionFailure;
use Kcms\Features\Website\Domain\Ports\ContactMailer;
use Kcms\Features\Website\Domain\Ports\ContactSettingsFailure;
use Kcms\Features\Website\Domain\Ports\ContactStore;
use Psr\Log\LoggerInterface;

/**
 * The contact form of the public pages. A message goes to the contact
 * address by mail and is stored nowhere. Neither its content nor anything
 * about the visitor is logged.
 */
final readonly class ContactForm
{
    public const string BLOCK_TYPE = 'core/contact/v1';

    /** Nobody fills in the form faster; bots do. */
    public const int MIN_FILL_SECONDS = 3;

    /** How long a message counts towards the limits. */
    public const int WINDOW_SECONDS = 3600;

    public const int MAX_PER_CLIENT = 5;

    public const int MAX_OVERALL = 60;

    public function __construct(
        private PageService $pages,
        private ContactStore $contact,
        private ContactMailer $mailer,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * @return OpenFailure|string the token that proves when the form was shown
     */
    #[\NoDiscard]
    public function open(): OpenFailure|string
    {
        $settings = $this->contact->settings();
        if ($settings instanceof ContactSettingsFailure) {
            return OpenFailure::SettingsUnreadable;
        }
        if (null === $settings->email) {
            return OpenFailure::NoAddress;
        }

        return $this->mailer->isConfigured() ? FormToken::issue($settings->formKey, $this->clock->now()) : OpenFailure::MailNotConfigured;
    }

    /**
     * Sends a message from the form of a published page. Suspected spam is
     * dropped, and the caller cannot tell it from a success.
     *
     * @param null|string $slug          the page, null for the homepage
     * @param string      $honeypot      a field that people do not see and leave empty
     * @param string      $token         from open()
     * @param null|string $clientAddress the connecting address (REMOTE_ADDR), never a proxy header
     */
    #[\NoDiscard]
    public function submit(?string $slug, string $name, string $email, string $phone, string $message, string $honeypot, string $token, ?string $clientAddress): ?SubmitFailure
    {
        $page = $this->pages->published($slug);
        if ($page instanceof PublishedFailure) {
            return match ($page) {
                PublishedFailure::NotFound => SubmitRefused::NoForm,
                PublishedFailure::ContentUnreadable, PublishedFailure::DatabaseFailed => SubmitRefused::PageUnreadable,
            };
        }
        if (!array_any($page->revision->blocks, static fn (Block $block): bool => self::BLOCK_TYPE === $block->type)) {
            return SubmitRefused::NoForm;
        }
        $parsed = ContactMessage::parse($name, $email, $phone, $message);
        if ($parsed instanceof ParseContactMessageFailure) {
            return new SubmitInvalid($parsed->problems);
        }
        $settings = $this->contact->settings();
        if ($settings instanceof ContactSettingsFailure) {
            return SubmitRefused::DatabaseFailed;
        }
        $now = $this->clock->now();
        $age = FormToken::age($settings->formKey, $token, $now);
        $suspicion = match (true) {
            '' !== $honeypot => 'honeypot filled',
            null === $age => 'token not issued here',
            $age < self::MIN_FILL_SECONDS => 'sent too fast',
            default => null,
        };
        if (null !== $suspicion) {
            $this->logger->info('Contact form message dropped as spam', ['page' => $page->revision->pageId, 'reason' => $suspicion]);

            return null;
        }
        if (null === $settings->email || !$this->mailer->isConfigured()) {
            return SubmitRefused::Closed;
        }
        $limited = $this->limit($clientAddress, $now);
        if (null !== $limited) {
            return $limited;
        }

        // A message that could not be sent counts too: repeating it must
        // not hammer the mail server.
        return null === $this->mailer->sendMessage($settings->email, $parsed, $page->revision->title) ? null : SubmitRefused::NotSent;
    }

    #[\NoDiscard]
    private function limit(?string $clientAddress, \DateTimeImmutable $now): ?SubmitFailure
    {
        // Hashed like the client addresses of failed logins (ADR 030).
        $count = $this->contact->addSubmission(hash('sha256', 'ip:'.($clientAddress ?? 'unknown')), $now, $now->modify(sprintf('+%d seconds', self::WINDOW_SECONDS)));
        if ($count instanceof AddSubmissionFailure) {
            return SubmitRefused::DatabaseFailed;
        }
        $freeAt = match (true) {
            $count->ofClient > self::MAX_PER_CLIENT => $count->clientOldestEnds,
            $count->overall > self::MAX_OVERALL => $count->overallOldestEnds,
            default => null,
        };
        if (null === $freeAt) {
            return null;
        }
        // Otherwise trying again would prolong the wait.
        if (null !== $this->contact->removeSubmission($count->id)) {
            return SubmitRefused::DatabaseFailed;
        }
        $this->logger->warning('Contact form limited', ['ofClient' => $count->ofClient, 'overall' => $count->overall]);

        return new SubmitThrottled(max(1, $freeAt->getTimestamp() - $now->getTimestamp()));
    }
}
