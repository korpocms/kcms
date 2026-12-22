<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The principal lacks a permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class InvitationMailFailure implements Failure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
