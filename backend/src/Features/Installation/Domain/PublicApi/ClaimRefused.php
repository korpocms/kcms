<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

enum ClaimRefused implements ClaimFailure
{
    case WrongCode;
    case SetupFinished;

    /** The setup record or the setup code file could not be read or written; the error is logged. */
    case StorageFailed;

    /** The system could not provide random bytes. */
    case RandomnessFailed;
}
