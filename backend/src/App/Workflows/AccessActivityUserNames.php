<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\DisplayNamesFailure;
use Kcms\Features\Activity\Domain\Extensions\UserNames;
use Kcms\Features\Activity\Domain\Extensions\UserNamesFailure;

/**
 * The names of the Access feature's accounts for the log of the Activity
 * feature. Access checks no permission for them; the Activity facade has
 * checked activity.log.read before it asks.
 */
final readonly class AccessActivityUserNames implements UserNames
{
    public function __construct(private AccessFacade $access) {}

    #[\NoDiscard]
    public function names(array $ids): array|UserNamesFailure
    {
        $names = $this->access->displayNames($ids);

        return $names instanceof DisplayNamesFailure ? UserNamesFailure::Failed : $names;
    }
}
