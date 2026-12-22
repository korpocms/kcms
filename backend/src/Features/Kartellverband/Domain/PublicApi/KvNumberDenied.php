<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

/**
 * The principal lacks the permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class KvNumberDenied implements KvNumberFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
