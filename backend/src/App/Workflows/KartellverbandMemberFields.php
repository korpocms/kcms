<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberFailed;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberProblem;
use Kcms\Features\Members\Domain\Extensions\MemberField;
use Kcms\Features\Members\Domain\Extensions\MemberFieldGroup;
use Kcms\Features\Members\Domain\Extensions\MemberFieldLink;
use Kcms\Features\Members\Domain\Extensions\MemberFieldProvider;
use Kcms\Features\Members\Domain\Extensions\MemberFieldRejection;
use Kcms\Features\Members\Domain\Extensions\MemberFieldType;
use Kcms\Features\Members\Domain\Extensions\SaveMemberFieldsFailure;

/**
 * The KV number of the Kartellverband feature as a field of the member's
 * data record in the management area (ADR 036). Callers without
 * kartellverband.view do not see the group.
 */
final readonly class KartellverbandMemberFields implements MemberFieldProvider
{
    private const string KEY = 'kartellverband';

    private const string KV_NUMBER = 'kvNumber';

    public function __construct(private KartellverbandFacade $kartellverband) {}

    public function key(): string
    {
        return self::KEY;
    }

    public function group(string $memberRef): ?MemberFieldGroup
    {
        try {
            $kv = $this->kartellverband->kvNumber($memberRef);
        } catch (AuthorizationFailed) {
            // Transitional (ADR 037): Kartellverband is migrated in a later slice.
            return null;
        }

        return new MemberFieldGroup(
            self::KEY,
            'Kartellverband',
            [self::kvNumberField($kv->kvNumber)],
            null === $kv->link ? [] : [new MemberFieldLink('Profil im KV-Intern', $kv->link)],
        );
    }

    #[\NoDiscard]
    public function save(string $memberRef, array $values): ?SaveMemberFieldsFailure
    {
        try {
            $this->kartellverband->setKvNumber($memberRef, $values[self::KV_NUMBER] ?? null);
        } catch (KvNumberFailed $failed) {
            // Transitional (ADR 037): Kartellverband is migrated in a later slice.
            return new SaveMemberFieldsFailure(self::kvNumberField(null), match ($failed->problem) {
                KvNumberProblem::Malformed => MemberFieldRejection::Malformed,
                KvNumberProblem::Taken => MemberFieldRejection::Taken,
            });
        }

        return null;
    }

    private static function kvNumberField(?string $value): MemberField
    {
        return new MemberField(
            self::KV_NUMBER,
            'KV-Nummer',
            MemberFieldType::Text,
            false,
            5,
            KartellverbandFacade::KV_NUMBER_PATTERN,
            'Ein Großbuchstabe und eine Zahl mit 1 bis 4 Ziffern, zum Beispiel A123.',
            $value,
            'A KV number is one capital letter followed by one to four digits.',
            'Another member has this KV number.',
        );
    }
}
