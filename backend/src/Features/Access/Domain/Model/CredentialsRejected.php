<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * The e-mail address and password do not belong to an active account.
 * Deliberately one case for unknown addresses, wrong passwords, blocked
 * accounts, and accounts without a password (ADR 030).
 */
final class CredentialsRejected extends \RuntimeException {}
