<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SendFailure implements Failure
{
    case DraftInvalid;
    case MailNotConfigured;
    case NoRecipients;
    case TooManyFiles;
    case FilesTooLarge;
    case FileRefused;
    case SenderAddressMissing;
    case UnknownList;

    /** Members, the writer, or the mail settings could not be read; the error is logged. */
    case Failed;
}
