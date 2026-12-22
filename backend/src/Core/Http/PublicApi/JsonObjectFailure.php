<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a request body is no JSON object (ADR 032).
 */
enum JsonObjectFailure implements Failure
{
    /** The body is empty or only white space; an empty request is sent as {}. */
    case EmptyBody;

    /** The body is not valid JSON, or nested too deeply. */
    case InvalidJson;

    /** The body is valid JSON, but no object. */
    case NotAnObject;
}
