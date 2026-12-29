<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Features\Website\Domain\PublicApi\NavigationEntryProblem;
use Kcms\Features\Website\Domain\PublicApi\NavigationEntryProblemKind;
use Kcms\Features\Website\Domain\PublicApi\NavigationEntryView;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteNavigation;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteNavigationEntry;

/**
 * Maps the navigation of the public site to its API.
 */
final class SiteModel
{
    /**
     * @param list<NavigationEntryView> $entries
     */
    public static function navigation(array $entries): WebsiteNavigation
    {
        return new WebsiteNavigation(array_map(
            static fn (NavigationEntryView $entry): WebsiteNavigationEntry => new WebsiteNavigationEntry($entry->label, $entry->pageId, $entry->url),
            $entries,
        ));
    }

    /**
     * @return list<NavigationEntryView>
     */
    public static function entries(WebsiteNavigation $navigation): array
    {
        return array_map(
            static fn (WebsiteNavigationEntry $entry): NavigationEntryView => new NavigationEntryView($entry->label, $entry->pageId, $entry->url),
            $navigation->entries,
        );
    }

    public static function violation(NavigationEntryProblem $problem): RequestViolation
    {
        $entry = "/entries/{$problem->index}";

        return match ($problem->kind) {
            NavigationEntryProblemKind::LabelInvalid => new RequestViolation("{$entry}/label", 'The label is one line of 1 to 100 characters.'),
            NavigationEntryProblemKind::TargetAmbiguous => new RequestViolation($entry, 'An entry has either a pageId or a url.'),
            NavigationEntryProblemKind::UrlInvalid => new RequestViolation("{$entry}/url", 'The address starts with https:// and has at most 2000 characters.'),
        };
    }
}
