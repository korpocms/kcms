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
use Kcms\Features\Association\Domain\Internal\SaveFailure;
use Kcms\Features\Association\Domain\Internal\SaveRefused;
use Kcms\Features\Association\Domain\Internal\SettingsFailure as InternalSettingsFailure;
use Kcms\Features\Association\Domain\Internal\SettingsRejected;
use Kcms\Features\Association\Domain\Model\Association;
use Kcms\Features\Association\Domain\Model\SettingsProblem;
use Psr\Log\LoggerInterface;

/**
 * The general information about the association: its name, which mails
 * carry as their sender (ADR 031), and the addresses under which members
 * reach the installation, the first of them the main address that links
 * in mails use (ADR 030). Changing them needs association.settings.manage.
 */
final class AssociationFacade
{
    private ?AssociationAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly InstallationConfiguration $configuration,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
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
            };
        }

        return self::view($settings);
    }

    /**
     * Stores the name and the addresses. An empty name removes it; an
     * empty list of addresses accepts the origin of each request again.
     * A non-empty list must contain the origin of the saving request, so
     * the caller cannot lock themselves out.
     *
     * @param list<string> $addresses     the main address first
     * @param string       $requestOrigin the Origin header of the saving request
     */
    #[\NoDiscard]
    public function saveSettings(?string $name, array $addresses, string $requestOrigin): AssociationSettings|SaveSettingsFailure
    {
        $denied = $this->security->require(AssociationPermission::ManageSettings);
        if (null !== $denied) {
            return new SaveSettingsDenied($denied->principalIsAnonymous);
        }
        $saved = $this->assembly()->association()->save($name, $addresses, $requestOrigin);
        if ($saved instanceof SaveFailure) {
            return match (true) {
                $saved instanceof SaveRefused => match ($saved) {
                    SaveRefused::DatabaseFailed => SaveSettingsRefused::DatabaseFailed,
                    SaveRefused::ConfigurationFailed => SaveSettingsRefused::ConfigurationFailed,
                },
                $saved instanceof SettingsRejected => new AssociationSettingsRejected(self::problem($saved->problem), $saved->addressIndex),
            };
        }

        return self::view($saved);
    }

    private static function view(Association $association): AssociationSettings
    {
        return new AssociationSettings($association->name, $association->addresses);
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
        return $this->assembly ??= new AssociationAssembly($this->persistence, $this->configuration, $this->clock, $this->logger);
    }
}
