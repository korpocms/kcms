<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * How an issued password link reaches the account holder: by e-mail to
 * the account's address, or shown once to the one who issued it.
 */
enum LinkDelivery
{
    case Mail;
    case Show;
}
