<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * The mail did not reach the transport.
 */
enum MailNotSent implements SendMailFailure
{
    /** No mail server is configured. */
    case NotConfigured;

    /** The mail settings cannot be read; the log says why. */
    case SettingsUnreadable;

    /** The template or the layout could not be rendered; the log says why. */
    case RenderingFailed;
}
