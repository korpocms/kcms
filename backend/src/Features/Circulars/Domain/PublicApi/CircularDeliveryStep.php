<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * The step of delivering a batch that failed.
 */
enum CircularDeliveryStep
{
    /** Connecting to the mail server, including TLS. */
    case Connect;

    /** Logging in to the mail server. */
    case Authenticate;

    /** The server refused the sender address. */
    case Sender;

    /** The server refused a recipient. */
    case Recipient;

    /** The server refused the message. */
    case Message;

    /** Any other step. */
    case Other;
}
