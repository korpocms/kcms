<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The database refused a statement or could not be reached. The SQLSTATE
 * and the error code of the driver tell which, such as 2002 for a server
 * that does not answer or 1146 for a missing table.
 */
final readonly class ExecuteStatementFailure implements Failure
{
    /**
     * @param null|string $sqlState  the SQLSTATE, if the driver reported one
     * @param int         $errorCode the error code of the driver, 0 if there is none
     */
    public function __construct(
        public ?string $sqlState,
        public int $errorCode,
    ) {}
}
