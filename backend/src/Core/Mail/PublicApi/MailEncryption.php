<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * How the connection to the SMTP server is encrypted (ADR 031): not at
 * all, upgraded with STARTTLS after connecting, or TLS from the start
 * (often port 465).
 */
enum MailEncryption: string
{
    case None = 'none';
    case StartTls = 'starttls';
    case Tls = 'tls';
}
