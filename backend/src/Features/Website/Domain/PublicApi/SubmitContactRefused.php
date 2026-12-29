<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum SubmitContactRefused implements SubmitContactFailure
{
    /** No published page with a contact form is at the address. */
    case NoForm;

    /** The stored content of the page cannot be read; it is logged. */
    case PageUnreadable;

    /** The contact address or the mail settings are gone since the form was shown. */
    case Closed;

    /** The mail could not be sent; it is logged. */
    case NotSent;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
