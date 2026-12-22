<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

/**
 * The principal lacks the permission to read the technical log, whose
 * channels these are (ADR 027): a session might grant it to an anonymous
 * principal.
 */
final readonly class ChannelsDenied implements ChannelsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
