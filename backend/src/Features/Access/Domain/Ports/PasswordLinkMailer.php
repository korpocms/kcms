<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Features\Access\Domain\Model\User;

/**
 * The mails of password links (ADR 030, ADR 031), sent to the account's
 * address. A link in a mail must be absolute, so mailing a link needs
 * the instance's main address as well as a mail server; the notice that
 * someone created a link carries no link and needs only the server.
 *
 * Each mail tells "unavailable", where nothing was sent and the cause
 * is a setting, from "not delivered", where the server could not be
 * reached or refused the mail; the log has the details.
 */
interface PasswordLinkMailer
{
    /**
     * Null if password links can be mailed now. Callers check this before
     * they issue a link, so an older link stays valid when nothing can be
     * sent.
     */
    #[\NoDiscard]
    public function checkAvailability(): ?CheckAvailabilityFailure;

    /**
     * The mail with the link that sets the first password of the account.
     *
     * @param string $url the absolute address of the link
     */
    #[\NoDiscard]
    public function activation(User $user, #[\SensitiveParameter] string $url, \DateTimeImmutable $expiresAt): ?ActivationFailure;

    /**
     * The mail with the link that replaces the password of the account.
     *
     * @param string $url the absolute address of the link
     */
    #[\NoDiscard]
    public function reset(User $user, #[\SensitiveParameter] string $url, \DateTimeImmutable $expiresAt): ?ResetFailure;

    /**
     * The notice to the account holder that someone created a reset link
     * for the account and was shown it. It carries no link.
     *
     * @param string $issuerName the display name of the one who created the link
     */
    #[\NoDiscard]
    public function adminNotice(User $user, string $issuerName, \DateTimeImmutable $issuedAt): ?AdminNoticeFailure;
}
