<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Association\Domain\Internal\Assembly\AssociationAssembly;
use Kcms\Features\Association\Domain\Internal\NameFailure as InternalNameFailure;
use Kcms\Features\Association\Domain\Internal\ReadFaviconFailure;
use Kcms\Features\Association\Domain\Internal\RemoveFaviconFailure as InternalRemoveFaviconFailure;
use Kcms\Features\Association\Domain\Internal\SaveFailure;
use Kcms\Features\Association\Domain\Internal\SaveFaviconFailure as InternalSaveFaviconFailure;
use Kcms\Features\Association\Domain\Internal\SaveRefused;
use Kcms\Features\Association\Domain\Internal\SettingsFailure as InternalSettingsFailure;
use Kcms\Features\Association\Domain\Internal\SettingsRejected;
use Kcms\Features\Association\Domain\Model\Association;
use Kcms\Features\Association\Domain\Model\SettingsProblem;
use Kcms\Features\Association\Domain\Model\Theme;
use Psr\Log\LoggerInterface;

/**
 * The general information about the association: its name, which mails
 * carry as their sender (ADR 031), the addresses under which members
 * reach the installation, the first of them the main address that links
 * in mails use (ADR 030), the favicon that browsers show for the
 * installation, and the colour theme of its pages (ADR 034). Changing
 * them needs association.settings.manage; the name, the favicon, and the
 * theme are public.
 */
final class AssociationFacade
{
    private ?AssociationAssembly $assembly = null;

    /**
     * @param null|Persistence $persistence      null while no database is configured: then only theme() and favicon()
     *                                           work, and everything else fails with DatabaseFailed
     * @param string           $storageDirectory the feature's directory in persistent storage, with the favicon (ADR 019)
     */
    public function __construct(
        private readonly ?Persistence $persistence,
        private readonly InstallationConfiguration $configuration,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly string $storageDirectory,
    ) {}

    /**
     * The name of the association. It is public: every mail and every
     * public page may show it.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function name(): AssociationNameLookup|NameFailure
    {
        $name = $this->assembly()->association()->name();
        if ($name instanceof InternalNameFailure) {
            return match ($name) {
                InternalNameFailure::DatabaseFailed => NameFailure::DatabaseFailed,
            };
        }

        return new AssociationNameLookup($name->value);
    }

    /**
     * The favicon. It is public: browsers show it on the login page and
     * on every public page.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function favicon(): Favicon|FaviconLookupFailure
    {
        $favicon = $this->assembly()->favicons()->favicon();
        if ($favicon instanceof ReadFaviconFailure) {
            return match ($favicon) {
                ReadFaviconFailure::NotSet => FaviconLookupFailure::NotSet,
                ReadFaviconFailure::StorageFailed => FaviconLookupFailure::StorageFailed,
            };
        }

        return new Favicon($favicon->path, $favicon->etag);
    }

    /**
     * The colour theme. It is public: every page shows it, also before the
     * setup and without a database. It is violet while none is chosen or
     * when the configuration cannot be read; that failure is logged.
     */
    #[Unprotected]
    public function theme(): AssociationTheme
    {
        return self::externalTheme($this->assembly()->association()->theme());
    }

    #[\NoDiscard]
    public function settings(): AssociationSettings|SettingsFailure
    {
        $denied = $this->security->require(AssociationPermission::ManageSettings);
        if (null !== $denied) {
            return new SettingsDenied($denied->principalIsAnonymous);
        }
        $settings = $this->assembly()->association()->settings();
        if ($settings instanceof InternalSettingsFailure) {
            return match ($settings) {
                InternalSettingsFailure::DatabaseFailed => SettingsRefused::DatabaseFailed,
                InternalSettingsFailure::ConfigurationFailed => SettingsRefused::ConfigurationFailed,
                InternalSettingsFailure::StorageFailed => SettingsRefused::StorageFailed,
            };
        }

        return self::view($settings);
    }

    /**
     * Stores the name, the addresses, and the colour theme. An empty name removes it; an
     * empty list of addresses accepts the origin of each request again.
     * A non-empty list must contain the origin of the saving request, so
     * the caller cannot lock themselves out.
     *
     * @param list<string> $addresses     the main address first
     * @param string       $requestOrigin the Origin header of the saving request
     */
    #[\NoDiscard]
    public function saveSettings(?string $name, array $addresses, AssociationTheme $theme, string $requestOrigin): AssociationSettings|SaveSettingsFailure
    {
        $denied = $this->security->require(AssociationPermission::ManageSettings);
        if (null !== $denied) {
            return new SaveSettingsDenied($denied->principalIsAnonymous);
        }
        $saved = $this->assembly()->association()->save($name, $addresses, self::internalTheme($theme), $requestOrigin);
        if ($saved instanceof SaveFailure) {
            return match (true) {
                $saved instanceof SaveRefused => match ($saved) {
                    SaveRefused::DatabaseFailed => SaveSettingsRefused::DatabaseFailed,
                    SaveRefused::ConfigurationFailed => SaveSettingsRefused::ConfigurationFailed,
                    SaveRefused::StorageFailed => SaveSettingsRefused::StorageFailed,
                },
                $saved instanceof SettingsRejected => new AssociationSettingsRejected(self::problem($saved->problem), $saved->addressIndex),
            };
        }

        return self::view($saved);
    }

    /**
     * Replaces the favicon with a square PNG of at most 256 pixels per
     * side and 200 KB, which is moved away.
     *
     * @param string $sourcePath where the uploaded file is
     */
    #[\NoDiscard]
    public function saveFavicon(string $sourcePath): AssociationSettings|SaveFaviconFailure
    {
        $denied = $this->security->require(AssociationPermission::ManageSettings);
        if (null !== $denied) {
            return new SaveFaviconDenied($denied->principalIsAnonymous);
        }
        $saved = $this->assembly()->association()->saveFavicon($sourcePath);
        if ($saved instanceof InternalSaveFaviconFailure) {
            return match ($saved) {
                InternalSaveFaviconFailure::NotPng => SaveFaviconRefused::NotPng,
                InternalSaveFaviconFailure::NotSquare => SaveFaviconRefused::NotSquare,
                InternalSaveFaviconFailure::TooManyPixels => SaveFaviconRefused::TooManyPixels,
                InternalSaveFaviconFailure::TooManyBytes => SaveFaviconRefused::TooManyBytes,
                InternalSaveFaviconFailure::StorageFailed => SaveFaviconRefused::StorageFailed,
                InternalSaveFaviconFailure::DatabaseFailed => SaveFaviconRefused::DatabaseFailed,
                InternalSaveFaviconFailure::ConfigurationFailed => SaveFaviconRefused::ConfigurationFailed,
            };
        }

        return self::view($saved);
    }

    /**
     * Removes the favicon; without one, it succeeds too.
     */
    #[\NoDiscard]
    public function removeFavicon(): AssociationSettings|RemoveFaviconFailure
    {
        $denied = $this->security->require(AssociationPermission::ManageSettings);
        if (null !== $denied) {
            return new RemoveFaviconDenied($denied->principalIsAnonymous);
        }
        $settings = $this->assembly()->association()->removeFavicon();
        if ($settings instanceof InternalRemoveFaviconFailure) {
            return match ($settings) {
                InternalRemoveFaviconFailure::DatabaseFailed => RemoveFaviconRefused::DatabaseFailed,
                InternalRemoveFaviconFailure::ConfigurationFailed => RemoveFaviconRefused::ConfigurationFailed,
                InternalRemoveFaviconFailure::StorageFailed => RemoveFaviconRefused::StorageFailed,
            };
        }

        return self::view($settings);
    }

    private static function view(Association $association): AssociationSettings
    {
        return new AssociationSettings($association->name, $association->addresses, $association->faviconVersion, self::externalTheme($association->theme));
    }

    private static function externalTheme(Theme $theme): AssociationTheme
    {
        return match ($theme) {
            Theme::Violet => AssociationTheme::Violet,
            Theme::DarkRed => AssociationTheme::DarkRed,
            Theme::Pink => AssociationTheme::Pink,
            Theme::LightGreen => AssociationTheme::LightGreen,
            Theme::Green => AssociationTheme::Green,
            Theme::Blue => AssociationTheme::Blue,
            Theme::LightBlue => AssociationTheme::LightBlue,
            Theme::Graphite => AssociationTheme::Graphite,
        };
    }

    private static function internalTheme(AssociationTheme $theme): Theme
    {
        return match ($theme) {
            AssociationTheme::Violet => Theme::Violet,
            AssociationTheme::DarkRed => Theme::DarkRed,
            AssociationTheme::Pink => Theme::Pink,
            AssociationTheme::LightGreen => Theme::LightGreen,
            AssociationTheme::Green => Theme::Green,
            AssociationTheme::Blue => Theme::Blue,
            AssociationTheme::LightBlue => Theme::LightBlue,
            AssociationTheme::Graphite => Theme::Graphite,
        };
    }

    private static function problem(SettingsProblem $problem): AssociationSettingsProblem
    {
        return match ($problem) {
            SettingsProblem::NameNotOneLine => AssociationSettingsProblem::NameNotOneLine,
            SettingsProblem::NameTooLong => AssociationSettingsProblem::NameTooLong,
            SettingsProblem::TooManyAddresses => AssociationSettingsProblem::TooManyAddresses,
            SettingsProblem::AddressInvalid => AssociationSettingsProblem::AddressInvalid,
            SettingsProblem::MainAddressInsecure => AssociationSettingsProblem::MainAddressInsecure,
            SettingsProblem::AddressDuplicate => AssociationSettingsProblem::AddressDuplicate,
            SettingsProblem::RequestOriginMissing => AssociationSettingsProblem::RequestOriginMissing,
        };
    }

    private function assembly(): AssociationAssembly
    {
        return $this->assembly ??= new AssociationAssembly($this->persistence, $this->configuration, $this->clock, $this->logger, $this->storageDirectory);
    }
}
