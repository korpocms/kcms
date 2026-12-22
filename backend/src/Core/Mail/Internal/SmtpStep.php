<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

/**
 * The step of sending over SMTP that failed in PhpMailerTransport.
 */
enum SmtpStep
{
    /** Connecting to the server, including TLS. */
    case Connect;

    /** Logging in with the user name and password. */
    case Authenticate;

    /** The server refused the sender address. */
    case Sender;

    /** The server refused the recipient. */
    case Recipient;

    /** The server refused the message itself. */
    case Message;

    /** Any other step, such as preparing the message. */
    case Other;
}
