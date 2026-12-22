<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The test mail did not reach the mail server.
 */
enum TestMailNotSent implements SendTestMailFailure
{
    /** No mail server is configured. */
    case MailUnavailable;

    /** The caller's address could not be read, or the mail could not be prepared; the error is logged. */
    case Failed;
}
