<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The principal lacks the permission to read the information (ADR 027):
 * a session might grant it to an anonymous principal.
 */
final readonly class InfoFailure implements Failure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
