<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * One invalid field of a request body (ADR 032).
 */
final readonly class RequestViolation
{
    /**
     * @param string $pointer the JSON pointer to the field in the request body, '' for the body itself
     * @param string $detail  why the field is invalid, for people
     */
    public function __construct(
        public string $pointer,
        public string $detail,
    ) {}
}
