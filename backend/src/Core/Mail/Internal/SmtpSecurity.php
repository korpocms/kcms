<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

/**
 * How PhpMailerTransport encrypts the connection.
 */
enum SmtpSecurity
{
    case Plain;
    case StartTls;
    case Tls;
}
