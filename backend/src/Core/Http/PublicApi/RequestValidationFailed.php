<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * A request body does not match its request schema. Thrown by the
 * hydrators generated from the OpenAPI spec (ADR 029) and answered with
 * a 400 problem response that lists every violation (ADR 032).
 */
final class RequestValidationFailed extends \RuntimeException
{
    /**
     * @param list<RequestViolation> $violations
     */
    public function __construct(
        public readonly array $violations,
    ) {
        parent::__construct(sprintf('The request body is invalid: %d violation(s).', count($violations)));
    }
}
