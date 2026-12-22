<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * How the connection to the mail server is encrypted: not at all, with
 * STARTTLS, or with TLS from the start.
 */
enum MailEncryptionMode: string
{
    case None = 'none';
    case StartTls = 'starttls';
    case Tls = 'tls';
}
