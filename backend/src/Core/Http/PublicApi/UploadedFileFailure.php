<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a multipart request holds no usable file in a field.
 */
enum UploadedFileFailure implements Failure
{
    /** The request has no file in this field. */
    case Missing;

    /** The file or the whole request is larger than the host allows (UploadLimit). */
    case TooLarge;

    /** The upload broke off before the file was complete. */
    case Partial;

    /** The request is no multipart/form-data request. */
    case NotMultipart;

    /** PHP could not store the file: no temporary directory, a full disk, or an extension stopped it. */
    case Failed;
}
