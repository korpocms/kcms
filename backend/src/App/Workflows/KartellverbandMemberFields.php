<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberFailed;
use Kcms\Features\Members\Domain\Extensions\MemberField;
use Kcms\Features\Members\Domain\Extensions\MemberFieldGroup;
use Kcms\Features\Members\Domain\Extensions\MemberFieldLink;
use Kcms\Features\Members\Domain\Extensions\MemberFieldProvider;
use Kcms\Features\Members\Domain\Extensions\MemberFieldsRejected;
use Kcms\Features\Members\Domain\Extensions\MemberFieldType;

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
            return null;
        }

        return new MemberFieldGroup(
            self::KEY,
            'Kartellverband',
            [new MemberField(
                self::KV_NUMBER,
                'KV-Nummer',
                MemberFieldType::Text,
                false,
                5,
                KartellverbandFacade::KV_NUMBER_PATTERN,
                'Ein Großbuchstabe und eine Zahl mit 1 bis 4 Ziffern, zum Beispiel A123.',
                $kv->kvNumber,
            )],
            null === $kv->link ? [] : [new MemberFieldLink('Profil im KV-Intern', $kv->link)],
        );
    }

    public function save(string $memberRef, array $values): void
    {
        try {
            $this->kartellverband->setKvNumber($memberRef, $values[self::KV_NUMBER] ?? null);
        } catch (KvNumberFailed $failed) {
            throw new MemberFieldsRejected($failed->getMessage(), 0, $failed);
        }
    }
}
