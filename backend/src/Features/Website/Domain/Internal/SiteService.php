<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\ListedPage;
use Kcms\Features\Website\Domain\Model\NavigationEntry;
use Kcms\Features\Website\Domain\Model\SiteSettings;
use Kcms\Features\Website\Domain\Model\TextField;
use Kcms\Features\Website\Domain\Model\VisibleEntry;
use Kcms\Features\Website\Domain\Ports\ListedPagesFailure;
use Kcms\Features\Website\Domain\Ports\NavigationFailure;
use Kcms\Features\Website\Domain\Ports\PageStore;
use Kcms\Features\Website\Domain\Ports\ReplaceNavigationFailure;
use Kcms\Features\Website\Domain\Ports\SaveContactEmailFailure;
use Kcms\Features\Website\Domain\Ports\SelectHomepageFailure;
use Kcms\Features\Website\Domain\Ports\SettingsFailure;
use Kcms\Features\Website\Domain\Ports\SiteStore;
use Kcms\Features\Website\Domain\Ports\VisibleNavigationFailure;
use Psr\Log\LoggerInterface;

/**
 * What belongs to the whole site rather than to one page: the navigation,
 * the homepage, the contact address, and the sitemap (ADR 022). A change
 * takes effect at once.
 */
final readonly class SiteService
{
    /** The most characters of an e-mail address (RFC 5321). */
    private const int MAX_EMAIL_LENGTH = 254;

    private const int MAX_URL_LENGTH = 2000;

    /** https, a host without credentials, and then no spaces or control characters. */
    private const string EXTERNAL_ADDRESS = '~^https://[^\s\p{Cc}/?#@\\\]+(?:[/?#][^\s\p{Cc}]*)?$~Du';

    public function __construct(
        private SiteStore $site,
        private PageStore $pages,
        private LoggerInterface $logger,
    ) {}

    /**
     * @return list<NavigationEntry>|ReadNavigationFailure
     */
    #[\NoDiscard]
    public function navigation(): array|ReadNavigationFailure
    {
        $entries = $this->site->navigation();
        if ($entries instanceof NavigationFailure) {
            return match ($entries) {
                NavigationFailure::DatabaseFailed => ReadNavigationFailure::DatabaseFailed,
            };
        }

        return $entries;
    }

    /**
     * What visitors see of the navigation.
     *
     * @return list<VisibleEntry>|ReadLinksFailure
     */
    #[\NoDiscard]
    public function links(): array|ReadLinksFailure
    {
        $entries = $this->site->visibleNavigation();
        if ($entries instanceof VisibleNavigationFailure) {
            return match ($entries) {
                VisibleNavigationFailure::DatabaseFailed => ReadLinksFailure::DatabaseFailed,
            };
        }

        return $entries;
    }

    /**
     * @param list<NavigationEntry> $entries take the place of all entries
     */
    #[\NoDiscard]
    public function saveNavigation(array $entries): ?StoreNavigationFailure
    {
        $problems = [];
        foreach ($entries as $index => $entry) {
            if (null !== BlockValidator::problemOf(new TextField('label', 'Text', isRequired: true, maxLength: 100), $entry->label)) {
                $problems[] = new NavigationProblem($index, NavigationProblemKind::LabelInvalid);
            }
            if ((null === $entry->pageId) === (null === $entry->url)) {
                $problems[] = new NavigationProblem($index, NavigationProblemKind::TargetAmbiguous);
            } elseif (null !== $entry->url && !self::isExternalAddress($entry->url)) {
                $problems[] = new NavigationProblem($index, NavigationProblemKind::UrlInvalid);
            }
        }
        if ([] !== $problems) {
            return new NavigationInvalid($problems);
        }
        $failure = $this->site->replaceNavigation(array_map(
            static fn (NavigationEntry $entry): NavigationEntry => new NavigationEntry(trim($entry->label), $entry->pageId, $entry->url),
            $entries,
        ));
        if (null !== $failure) {
            return match ($failure) {
                ReplaceNavigationFailure::UnknownPage => StoreNavigationRefused::UnknownPage,
                ReplaceNavigationFailure::DatabaseFailed => StoreNavigationRefused::DatabaseFailed,
            };
        }
        $this->logger->info('Navigation changed', ['entries' => count($entries)]);

        return null;
    }

    #[\NoDiscard]
    public function settings(): ReadSettingsFailure|SiteSettings
    {
        $settings = $this->site->settings();
        if ($settings instanceof SettingsFailure) {
            return match ($settings) {
                SettingsFailure::DatabaseFailed => ReadSettingsFailure::DatabaseFailed,
            };
        }

        return $settings;
    }

    /**
     * @param null|string $homepageId   null only while no homepage was ever chosen
     * @param null|string $contactEmail null if nobody gets the messages
     */
    #[\NoDiscard]
    public function saveSettings(?string $homepageId, ?string $contactEmail): ?StoreSettingsFailure
    {
        if (null !== $contactEmail && (strlen($contactEmail) > self::MAX_EMAIL_LENGTH || false === filter_var($contactEmail, FILTER_VALIDATE_EMAIL))) {
            return StoreSettingsFailure::ContactEmailInvalid;
        }
        $current = $this->site->settings();
        if ($current instanceof SettingsFailure) {
            return match ($current) {
                SettingsFailure::DatabaseFailed => StoreSettingsFailure::DatabaseFailed,
            };
        }
        if (null === $homepageId && null !== $current->homepageId) {
            return StoreSettingsFailure::HomepageRequired;
        }
        $selected = null === $homepageId ? null : $this->pages->selectHomepage($homepageId);
        if (null !== $selected) {
            return match ($selected) {
                SelectHomepageFailure::UnknownPage => StoreSettingsFailure::UnknownPage,
                SelectHomepageFailure::NotPublished => StoreSettingsFailure::NotPublished,
                SelectHomepageFailure::DatabaseFailed => StoreSettingsFailure::DatabaseFailed,
            };
        }
        $saved = $this->site->saveContactEmail($contactEmail);
        if (null !== $saved) {
            return match ($saved) {
                SaveContactEmailFailure::DatabaseFailed => StoreSettingsFailure::DatabaseFailed,
            };
        }
        $this->logger->info('Website settings changed', ['homepage' => $homepageId]);

        return null;
    }

    /**
     * @return list<ListedPage>|ReadSitemapFailure
     */
    #[\NoDiscard]
    public function sitemap(): array|ReadSitemapFailure
    {
        $pages = $this->site->listedPages();
        if ($pages instanceof ListedPagesFailure) {
            return match ($pages) {
                ListedPagesFailure::DatabaseFailed => ReadSitemapFailure::DatabaseFailed,
            };
        }

        return $pages;
    }

    private static function isExternalAddress(string $url): bool
    {
        return mb_strlen($url, 'UTF-8') <= self::MAX_URL_LENGTH && 1 === preg_match(self::EXTERNAL_ADDRESS, $url);
    }
}
