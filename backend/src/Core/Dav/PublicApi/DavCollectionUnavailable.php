<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a collection has no items to answer with. The server answers 500,
 * so no app takes the collection for empty.
 */
enum DavCollectionUnavailable implements Failure
{
    case ReadFailed;
}
