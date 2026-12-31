<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The principal lacks the permission (ADR 027), or the member is not its
 * own: a session might change that for an anonymous principal.
 */
final readonly class SaveChoiceDenied implements SaveChoiceFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
