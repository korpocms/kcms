<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * The e-mail address and password do not belong to an active account.
 * It never tells which part was wrong or whether the account exists.
 */
final class LoginFailed extends \RuntimeException {}
