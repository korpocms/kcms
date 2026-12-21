<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Kartellverband\Domain\Internal\Assembly\KartellverbandAssembly;
use Kcms\Features\Kartellverband\Domain\Internal\KvNumbers;
use Kcms\Features\Kartellverband\Domain\Model\KvNumberRejected;

/**
 * The members' numbers in the Kartellverband (PRD 005). Members are
 * references to the feature that owns them. Reading needs
 * kartellverband.view, changing kartellverband.manage.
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
    ) {}

    public function kvNumber(string $memberRef): KvNumberView
    {
        // Transitional (ADR 037): Kartellverband is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(KartellverbandPermission::View));

        return self::view($this->assembly()->numbers()->numberOf($memberRef));
    }

    /**
     * Sets the member's KV number, or removes it when null or empty.
     *
     * @throws KvNumberFailed if the number is malformed or another member has it
     */
    public function setKvNumber(string $memberRef, ?string $kvNumber): KvNumberView
    {
        // Transitional (ADR 037): Kartellverband is migrated in a later slice.
        AuthorizationFailed::throwIf($this->security->require(KartellverbandPermission::Manage));
        $numbers = $this->assembly()->numbers();

        try {
            $numbers->setNumber($memberRef, $kvNumber);
        } catch (KvNumberRejected $rejected) {
            throw new KvNumberFailed($rejected->taken ? KvNumberProblem::Taken : KvNumberProblem::Malformed, $rejected->getMessage(), $rejected);
        }

        return self::view($numbers->numberOf($memberRef));
    }

    private static function view(?string $kvNumber): KvNumberView
    {
        return new KvNumberView($kvNumber, null === $kvNumber ? null : KvNumbers::linkOf($kvNumber));
    }

    private function assembly(): KartellverbandAssembly
    {
        return $this->assembly ??= new KartellverbandAssembly($this->persistence);
    }
}
