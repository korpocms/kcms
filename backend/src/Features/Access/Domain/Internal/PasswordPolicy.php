<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;

/**
 * The password rules of ADR 030: 12 to 128 characters, so long
 * passphrases with spaces and umlauts fit, and no composition rules. The
 * blocklist of common and leaked passwords is deferred (ADR 030).
 */
final readonly class PasswordPolicy
{
    public const int MIN_LENGTH = 12;

    public const int MAX_LENGTH = 128;

    /**
     * @throws AccountRejected if the password breaks a rule
     */
    public function check(#[\SensitiveParameter] string $password): void
    {
        $length = mb_strlen($password, 'UTF-8');
        if ($length < self::MIN_LENGTH) {
            throw new AccountRejected(AccountProblem::PasswordTooShort);
        }
        if ($length > self::MAX_LENGTH) {
            throw new AccountRejected(AccountProblem::PasswordTooLong);
        }
    }
}
