<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a text cannot be the name of a directory or file (ADR 040): names
 * must work on Windows, macOS, and Linux.
 */
enum ParseNodeNameFailure implements Failure
{
    /** The name is empty. */
    case Empty;

    /** The name is not valid UTF-8. */
    case NotUtf8;

    /** The name holds one of \ / : * ? " < > |. */
    case ForbiddenCharacter;

    /** The name holds a control character. */
    case ControlCharacter;

    /** The name starts or ends with a space. */
    case SurroundingSpace;

    /** The name ends with a dot, or is "." or "..". */
    case TrailingDot;

    /** The name is longer than 255 bytes in UTF-8. */
    case TooLong;

    /** The name is reserved on Windows, such as CON or LPT1, also with an extension. */
    case Reserved;
}
