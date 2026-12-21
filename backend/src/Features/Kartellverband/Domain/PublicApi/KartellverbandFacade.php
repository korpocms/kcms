<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Kartellverband\Domain\Internal\Assembly\KartellverbandAssembly;
use Kcms\Features\Kartellverband\Domain\Internal\KvNumbers;
use Kcms\Features\Kartellverband\Domain\Internal\NumberOfFailure;
use Kcms\Features\Kartellverband\Domain\Internal\OwnMember;
use Kcms\Features\Kartellverband\Domain\Internal\SetNumberFailure;
use Psr\Log\LoggerInterface;

/**
 * The members' numbers in the Kartellverband (PRD 005). Members are
 * references to the feature that owns them. Reading needs
 * kartellverband.view, changing kartellverband.manage; for the caller's
 * own member, kartellverband.own.view and kartellverband.own.manage
 * suffice.
 */
final class KartellverbandFacade
{
    /**
     * The form of a KV number as a regular expression without
     * delimiters, valid in PHP and JavaScript.
     */
    public const string KV_NUMBER_PATTERN = KvNumbers::PATTERN;

    private ?KartellverbandAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function kvNumber(string $memberRef): KvNumberFailure|KvNumberView
    {
        $denied = $this->security->require(OwnMember::required($this->security->principal(), $memberRef, KartellverbandPermission::OwnView, KartellverbandPermission::View));
        if (null !== $denied) {
            return new KvNumberDenied($denied->principalIsAnonymous);
        }
        $view = $this->view($memberRef);

        return $view instanceof NumberOfFailure ? KvNumberUnavailable::DatabaseFailed : $view;
    }

    /**
     * The member's KV section on the profile page, with whether the caller
     * may change it.
     */
    #[\NoDiscard]
    public function profile(string $memberRef): KvProfileView|ProfileFailure
    {
        $principal = $this->security->principal();
        $denied = $this->security->require(OwnMember::required($principal, $memberRef, KartellverbandPermission::OwnView, KartellverbandPermission::View));
        if (null !== $denied) {
            return new ProfileDenied($denied->principalIsAnonymous);
        }
        $view = $this->view($memberRef);
        if ($view instanceof NumberOfFailure) {
            return ProfileUnavailable::DatabaseFailed;
        }

        return new KvProfileView(
            $view,
            $principal->holds(OwnMember::required($principal, $memberRef, KartellverbandPermission::OwnManage, KartellverbandPermission::Manage)),
        );
    }

    /**
     * Sets the member's KV number, or removes it when null or empty.
     */
    #[\NoDiscard]
    public function setKvNumber(string $memberRef, ?string $kvNumber): KvNumberView|SetKvNumberFailure
    {
        $denied = $this->security->require(OwnMember::required($this->security->principal(), $memberRef, KartellverbandPermission::OwnManage, KartellverbandPermission::Manage));
        if (null !== $denied) {
            return new SetKvNumberDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->numbers()->setNumber($memberRef, $kvNumber);
        if (null !== $refused) {
            return match ($refused) {
                SetNumberFailure::Malformed => SetKvNumberRefused::Malformed,
                SetNumberFailure::Taken => SetKvNumberRefused::Taken,
                SetNumberFailure::DatabaseFailed => SetKvNumberRefused::DatabaseFailed,
            };
        }
        $view = $this->view($memberRef);

        return $view instanceof NumberOfFailure ? SetKvNumberRefused::DatabaseFailed : $view;
    }

    /**
     * The member's number with its link, for the public methods, which
     * map the failure to their own. Only DatabaseFailed is returned: a
     * member without a number has a view without one.
     */
    #[\NoDiscard]
    private function view(string $memberRef): KvNumberView|NumberOfFailure
    {
        $kvNumber = $this->assembly()->numbers()->numberOf($memberRef);

        return match ($kvNumber) {
            NumberOfFailure::NoNumber => new KvNumberView(null, null),
            NumberOfFailure::DatabaseFailed => NumberOfFailure::DatabaseFailed,
            default => new KvNumberView($kvNumber, KvNumbers::linkOf($kvNumber)),
        };
    }

    private function assembly(): KartellverbandAssembly
    {
        return $this->assembly ??= new KartellverbandAssembly($this->persistence, $this->logger);
    }
}
