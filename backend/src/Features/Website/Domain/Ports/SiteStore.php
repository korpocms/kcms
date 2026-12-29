<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Features\Website\Domain\Model\ListedPage;
use Kcms\Features\Website\Domain\Model\NavigationEntry;
use Kcms\Features\Website\Domain\Model\SiteSettings;
use Kcms\Features\Website\Domain\Model\VisibleEntry;

/**
 * The navigation and the settings of the whole site, and which pages
 * search engines may list.
 */
interface SiteStore
{
    /**
     * @return list<NavigationEntry>|NavigationFailure in their order
     */
    #[\NoDiscard]
    public function navigation(): array|NavigationFailure;

    /**
     * The entries that lead to a published page or an external address.
     *
     * @return list<VisibleEntry>|VisibleNavigationFailure in their order
     */
    #[\NoDiscard]
    public function visibleNavigation(): array|VisibleNavigationFailure;

    /**
     * @param list<NavigationEntry> $entries take the place of all stored ones
     */
    #[\NoDiscard]
    public function replaceNavigation(array $entries): ?ReplaceNavigationFailure;

    #[\NoDiscard]
    public function settings(): SettingsFailure|SiteSettings;

    #[\NoDiscard]
    public function saveContactEmail(?string $address): ?SaveContactEmailFailure;

    /**
     * @return list<ListedPage>|ListedPagesFailure by slug
     */
    #[\NoDiscard]
    public function listedPages(): array|ListedPagesFailure;
}
