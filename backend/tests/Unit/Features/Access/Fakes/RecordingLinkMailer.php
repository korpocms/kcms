<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\ActivationFailure;
use Kcms\Features\Access\Domain\Ports\AdminNoticeFailure;
use Kcms\Features\Access\Domain\Ports\CheckAvailabilityFailure;
use Kcms\Features\Access\Domain\Ports\PasswordLinkMailer;
use Kcms\Features\Access\Domain\Ports\ResetFailure;

/**
 * Keeps the link mails instead of sending them.
 */
final class RecordingLinkMailer implements PasswordLinkMailer
{
    /** @var list<array{kind: string, email: string, url: string, expiresAt: \DateTimeImmutable}> */
    public array $sent = [];

    /** Why links cannot be mailed, or null while they can. */
    public ?CheckAvailabilityFailure $unavailable = null;

    /** While true, the server refuses every mail. */
    public bool $refuses = false;

    public function checkAvailability(): ?CheckAvailabilityFailure
    {
        return $this->unavailable;
    }

    public function activation(User $user, string $url, \DateTimeImmutable $expiresAt): ?ActivationFailure
    {
        if ($this->refuses) {
            return ActivationFailure::NotDelivered;
        }
        $this->sent[] = ['kind' => 'activation', 'email' => $user->email, 'url' => $url, 'expiresAt' => $expiresAt];

        return null;
    }

    public function reset(User $user, string $url, \DateTimeImmutable $expiresAt): ?ResetFailure
    {
        if ($this->refuses) {
            return ResetFailure::NotDelivered;
        }
        $this->sent[] = ['kind' => 'reset', 'email' => $user->email, 'url' => $url, 'expiresAt' => $expiresAt];

        return null;
    }

    public function adminNotice(User $user, string $issuerName, \DateTimeImmutable $issuedAt): ?AdminNoticeFailure
    {
        if ($this->refuses) {
            return AdminNoticeFailure::NotDelivered;
        }
        $this->sent[] = ['kind' => 'notice', 'email' => $user->email, 'url' => '', 'expiresAt' => $issuedAt];

        return null;
    }
}
