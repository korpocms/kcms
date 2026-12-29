<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Association\Domain\Model\Association;
use Kcms\Features\Association\Domain\Model\AssociationName;
use Kcms\Features\Association\Domain\Model\Favicon;
use Kcms\Features\Association\Domain\Model\SettingsProblem;
use Kcms\Features\Association\Domain\Model\Theme;
use Kcms\Features\Association\Domain\Ports\AddressesFailure;
use Kcms\Features\Association\Domain\Ports\AssociationRepository;
use Kcms\Features\Association\Domain\Ports\DeleteFaviconFailure;
use Kcms\Features\Association\Domain\Ports\FaviconFiles;
use Kcms\Features\Association\Domain\Ports\FindAssociationNameFailure;
use Kcms\Features\Association\Domain\Ports\FindFaviconFailure;
use Kcms\Features\Association\Domain\Ports\InstanceAddresses;
use Kcms\Features\Association\Domain\Ports\ReplaceAddressesFailure;
use Kcms\Features\Association\Domain\Ports\ReplaceThemeFailure;
use Kcms\Features\Association\Domain\Ports\SaveAssociationNameFailure;
use Kcms\Features\Association\Domain\Ports\ThemeFailure;
use Kcms\Features\Association\Domain\Ports\ThemeSetting;
use Kcms\Features\Association\Domain\Ports\WriteFaviconFailure;
use Psr\Log\LoggerInterface;

/**
 * The name of the association, the addresses and the colour theme of the
 * installation, and the version of its favicon.
 *
 * Once addresses are stored, the origin check accepts requests only from
 * them (ADR 030). So a list that leaves out the address of the saving
 * request is refused: it would lock the administrator out.
 */
final readonly class AssociationService
{
    public const int MAX_NAME_LENGTH = 100;

    public const int MAX_ADDRESSES = 10;

    public function __construct(
        private AssociationRepository $association,
        private InstanceAddresses $addresses,
        private FaviconFiles $favicons,
        private ThemeSetting $theme,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function name(): AssociationName|NameFailure
    {
        $name = $this->association->findName();

        return match (true) {
            $name instanceof FindAssociationNameFailure => match ($name) {
                FindAssociationNameFailure::DatabaseFailed => NameFailure::DatabaseFailed,
            },
            $name instanceof AssociationName => $name,
        };
    }

    /**
     * The colour theme; violet when it cannot be read, so that pages
     * always have colours. It never uses the database.
     */
    public function theme(): Theme
    {
        $theme = $this->theme->theme();

        return $theme instanceof ThemeFailure ? Theme::Violet : $theme;
    }

    #[\NoDiscard]
    public function settings(): Association|SettingsFailure
    {
        $name = $this->association->findName();
        if ($name instanceof FindAssociationNameFailure) {
            return match ($name) {
                FindAssociationNameFailure::DatabaseFailed => SettingsFailure::DatabaseFailed,
            };
        }
        $addresses = $this->addresses->addresses();
        if ($addresses instanceof AddressesFailure) {
            return match ($addresses) {
                AddressesFailure::ConfigurationFailed => SettingsFailure::ConfigurationFailed,
            };
        }

        $favicon = $this->favicons->find();
        if (FindFaviconFailure::StorageFailed === $favicon) {
            return SettingsFailure::StorageFailed;
        }

        $theme = $this->theme->theme();
        if ($theme instanceof ThemeFailure) {
            return match ($theme) {
                ThemeFailure::ConfigurationFailed => SettingsFailure::ConfigurationFailed,
            };
        }

        return new Association($name->value, $addresses, $favicon instanceof Favicon ? $favicon->etag : null, $theme);
    }

    /**
     * Replaces the favicon with the PNG at the path.
     */
    #[\NoDiscard]
    public function saveFavicon(string $sourcePath): Association|SaveFaviconFailure
    {
        // Read first, so a failure leaves the favicon as it is.
        $current = $this->settings();
        if ($current instanceof SettingsFailure) {
            return match ($current) {
                SettingsFailure::DatabaseFailed => SaveFaviconFailure::DatabaseFailed,
                SettingsFailure::ConfigurationFailed => SaveFaviconFailure::ConfigurationFailed,
                SettingsFailure::StorageFailed => SaveFaviconFailure::StorageFailed,
            };
        }
        $favicon = $this->favicons->write($sourcePath);
        if ($favicon instanceof WriteFaviconFailure) {
            return match ($favicon) {
                WriteFaviconFailure::NotPng => SaveFaviconFailure::NotPng,
                WriteFaviconFailure::NotSquare => SaveFaviconFailure::NotSquare,
                WriteFaviconFailure::TooManyPixels => SaveFaviconFailure::TooManyPixels,
                WriteFaviconFailure::TooManyBytes => SaveFaviconFailure::TooManyBytes,
                WriteFaviconFailure::StorageFailed => SaveFaviconFailure::StorageFailed,
            };
        }
        $this->logger->info('Favicon changed');

        return new Association($current->name, $current->addresses, $favicon->etag, $current->theme);
    }

    /**
     * Removes the favicon; without one, nothing changes.
     */
    #[\NoDiscard]
    public function removeFavicon(): Association|RemoveFaviconFailure
    {
        // Read first, so a failure leaves the favicon as it is.
        $current = $this->settings();
        if ($current instanceof SettingsFailure) {
            return match ($current) {
                SettingsFailure::DatabaseFailed => RemoveFaviconFailure::DatabaseFailed,
                SettingsFailure::ConfigurationFailed => RemoveFaviconFailure::ConfigurationFailed,
                SettingsFailure::StorageFailed => RemoveFaviconFailure::StorageFailed,
            };
        }
        if (null === $current->faviconVersion) {
            return $current;
        }
        $refused = $this->favicons->delete();
        if (null !== $refused) {
            return match ($refused) {
                DeleteFaviconFailure::StorageFailed => RemoveFaviconFailure::StorageFailed,
            };
        }
        $this->logger->info('Favicon removed');

        return new Association($current->name, $current->addresses, null, $current->theme);
    }

    /**
     * @param list<string> $addresses     the main address first
     * @param string       $requestOrigin the origin of the saving request
     */
    #[\NoDiscard]
    public function save(?string $name, array $addresses, Theme $theme, string $requestOrigin): Association|SaveFailure
    {
        $name = self::validName($name);
        if ($name instanceof SettingsRejected) {
            return $name;
        }
        $addresses = $this->validAddresses($addresses, $requestOrigin);
        if ($addresses instanceof SettingsRejected) {
            return $addresses;
        }
        $current = $this->settings();
        if ($current instanceof SettingsFailure) {
            return match ($current) {
                SettingsFailure::DatabaseFailed => SaveRefused::DatabaseFailed,
                SettingsFailure::ConfigurationFailed => SaveRefused::ConfigurationFailed,
                SettingsFailure::StorageFailed => SaveRefused::StorageFailed,
            };
        }
        if ($name->value !== $current->name) {
            $saved = $this->association->saveName($name->value, $this->clock->now());
            if ($saved instanceof SaveAssociationNameFailure) {
                return match ($saved) {
                    SaveAssociationNameFailure::DatabaseFailed => SaveRefused::DatabaseFailed,
                };
            }
            $this->logger->info('Association name changed', ['name' => $name->value ?? '']);
        }
        if ($addresses !== $current->addresses) {
            $replaced = $this->addresses->replace($addresses);
            if ($replaced instanceof ReplaceAddressesFailure) {
                return match ($replaced) {
                    ReplaceAddressesFailure::ConfigurationFailed => SaveRefused::ConfigurationFailed,
                };
            }
            $this->logger->notice('Instance addresses changed', ['addresses' => implode(' ', $addresses)]);
        }
        if ($theme !== $current->theme) {
            $replaced = $this->theme->replace($theme);
            if ($replaced instanceof ReplaceThemeFailure) {
                return match ($replaced) {
                    ReplaceThemeFailure::ConfigurationFailed => SaveRefused::ConfigurationFailed,
                };
            }
            $this->logger->info('Colour theme changed', ['theme' => $theme->value]);
        }

        return new Association($name->value, $addresses, $current->faviconVersion, $theme);
    }

    #[\NoDiscard]
    private static function validName(?string $name): AssociationName|SettingsRejected
    {
        $name = trim($name ?? '');
        if ('' === $name) {
            return new AssociationName(null);
        }
        if (1 !== preg_match('//u', $name) || 1 === preg_match('/\p{Cc}/u', $name)) {
            return new SettingsRejected(SettingsProblem::NameNotOneLine);
        }
        if (mb_strlen($name) > self::MAX_NAME_LENGTH) {
            return new SettingsRejected(SettingsProblem::NameTooLong);
        }

        return new AssociationName($name);
    }

    /**
     * @param list<string> $addresses
     *
     * @return list<string>|SettingsRejected
     */
    #[\NoDiscard]
    private function validAddresses(array $addresses, string $requestOrigin): array|SettingsRejected
    {
        if (count($addresses) > self::MAX_ADDRESSES) {
            return new SettingsRejected(SettingsProblem::TooManyAddresses);
        }
        $valid = [];
        foreach ($addresses as $index => $address) {
            $canonical = $this->addresses->canonical($address);
            if (null === $canonical) {
                return new SettingsRejected(SettingsProblem::AddressInvalid, $index);
            }
            if (0 === $index && !str_starts_with($canonical, 'https://') && !$this->addresses->isLocal($canonical)) {
                return new SettingsRejected(SettingsProblem::MainAddressInsecure, 0);
            }
            if (in_array($canonical, $valid, true)) {
                return new SettingsRejected(SettingsProblem::AddressDuplicate, $index);
            }
            $valid[] = $canonical;
        }
        if ([] !== $valid && !in_array($this->addresses->canonical($requestOrigin), $valid, true)) {
            return new SettingsRejected(SettingsProblem::RequestOriginMissing);
        }

        return $valid;
    }
}
