<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a form field of a multipart request holds no JSON object.
 */
enum MultipartJsonFailure implements Failure
{
    /** The request is no multipart/form-data request. */
    case NotMultipart;

    /** The request was larger than the host allows, so PHP dropped all its fields. */
    case TooLarge;

    /** The request has no such field. */
    case Missing;

    /** The field is not valid JSON, or nested too deeply. */
    case InvalidJson;

    /** The field is valid JSON, but no object. */
    case NotAnObject;
}
