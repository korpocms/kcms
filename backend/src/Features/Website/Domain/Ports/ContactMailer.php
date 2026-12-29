<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Features\Website\Domain\Model\ContactMessage;

/**
 * Passes messages of the contact form on by mail.
 */
interface ContactMailer
{
    /**
     * Whether mail can be sent at all.
     */
    public function isConfigured(): bool;

    /**
     * @param string $recipient the contact address of the website
     * @param string $pageTitle the page whose form was used
     */
    #[\NoDiscard]
    public function sendMessage(string $recipient, ContactMessage $message, string $pageTitle): ?SendMessageFailure;
}
