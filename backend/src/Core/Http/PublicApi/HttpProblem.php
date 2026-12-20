<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * Ends the handling of a request with a problem response. Controllers
 * throw it; the API router turns it into the response.
 */
final class HttpProblem extends \RuntimeException
{
    public function __construct(public readonly Problem $problem, ?\Throwable $previous = null)
    {
        parent::__construct($problem->title.': '.$problem->detail, $problem->status, $previous);
    }
}
