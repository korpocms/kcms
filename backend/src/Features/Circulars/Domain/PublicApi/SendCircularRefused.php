<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

enum SendCircularRefused implements SendCircularFailure
{
    /** The subject or the message is empty, the subject is too long, or not exactly one of statuses, a Verteiler, and members was given. */
    case DraftInvalid;

    /** No mail server is configured. */
    case MailNotConfigured;

    /** None of the chosen members has a usable address. */
    case NoRecipients;

    /** More than the most attachments. */
    case TooManyFiles;

    /** The attachments are larger together than allowed. */
    case FilesTooLarge;

    /** An attachment is an executable or a script. */
    case FileRefused;

    /** The writer has no address replies could go to. */
    case SenderAddressMissing;

    /** The chosen Verteiler does not exist, such as after it was deleted. */
    case UnknownList;

    /** Members, the writer, or the mail settings could not be read; the error is logged. */
    case Unavailable;
}
