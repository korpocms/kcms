<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Features\Website\Domain\Model\ContactSettings;
use Kcms\Features\Website\Domain\Model\SubmissionCount;

/**
 * The settings of the contact form and its recent messages, which are
 * only counted, never stored.
 */
interface ContactStore
{
    #[\NoDiscard]
    public function settings(): ContactSettings|SettingsFailure;

    /**
     * Sets who gets the messages; null takes the form off every page.
     */
    #[\NoDiscard]
    public function saveEmail(?string $email): ?SaveEmailFailure;

    /**
     * Counts a message until it expires. It is added before counting, so
     * of several messages at the same time none is overlooked.
     */
    #[\NoDiscard]
    public function addSubmission(string $clientHash, \DateTimeImmutable $now, \DateTimeImmutable $expiresAt): AddSubmissionFailure|SubmissionCount;

    /**
     * Stops counting a message that was refused.
     */
    #[\NoDiscard]
    public function removeSubmission(int $id): ?RemoveSubmissionFailure;
}
