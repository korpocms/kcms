<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandPermission;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberDenied;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberFailure;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberUnavailable;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberView;
use Kcms\Features\Kartellverband\Domain\PublicApi\SetKvNumberDenied;
use Kcms\Features\Kartellverband\Domain\PublicApi\SetKvNumberFailure;
use Kcms\Features\Kartellverband\Domain\PublicApi\SetKvNumberRefused;
use Kcms\Features\Members\Domain\Extensions\FieldValueRejected;
use Kcms\Features\Members\Domain\Extensions\GroupDenied;
use Kcms\Features\Members\Domain\Extensions\GroupFailure;
use Kcms\Features\Members\Domain\Extensions\GroupUnavailable;
use Kcms\Features\Members\Domain\Extensions\MemberField;
use Kcms\Features\Members\Domain\Extensions\MemberFieldGroup;
use Kcms\Features\Members\Domain\Extensions\MemberFieldLink;
use Kcms\Features\Members\Domain\Extensions\MemberFieldProvider;
use Kcms\Features\Members\Domain\Extensions\MemberFieldRejection;
use Kcms\Features\Members\Domain\Extensions\MemberFieldType;
use Kcms\Features\Members\Domain\Extensions\SaveFieldsDenied;
use Kcms\Features\Members\Domain\Extensions\SaveFieldsUnavailable;
use Kcms\Features\Members\Domain\Extensions\SaveMemberFieldsFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;

/**
 * The KV number of the Kartellverband feature as a field of the member's
 * data record in the management area (ADR 036). Whoever may view or
 * manage members may view or manage their KV numbers too, so members.view
 * lends kartellverband.view and members.manage lends
 * kartellverband.manage. The texts of the field and of its rejections
 * live here only: the Kartellverband feature returns why it refused a
 * number, not how to say it.
 */
final readonly class KartellverbandMemberFields implements MemberFieldProvider
{
    private const string KEY = 'kartellverband';

    private const string KV_NUMBER = 'kvNumber';

    public function __construct(
        private KartellverbandFacade $kartellverband,
        private Security $security,
    ) {}

    public function key(): string
    {
        return self::KEY;
    }

    #[\NoDiscard]
    public function group(string $memberRef): GroupFailure|MemberFieldGroup
    {
        $kv = $this->security->delegate(MembersPermission::View, [KartellverbandPermission::View], fn (): KvNumberFailure|KvNumberView => $this->kartellverband->kvNumber($memberRef));
        if ($kv instanceof DelegateFailure || $kv instanceof KvNumberFailure) {
            return match (true) {
                $kv instanceof DelegateFailure => new GroupDenied($kv->principalIsAnonymous),
                $kv instanceof KvNumberDenied => new GroupDenied($kv->principalIsAnonymous),
                $kv instanceof KvNumberUnavailable => match ($kv) {
                    KvNumberUnavailable::DatabaseFailed => GroupUnavailable::Failed,
                },
            };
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
        $kv = $this->security->delegate(MembersPermission::Manage, [KartellverbandPermission::Manage], fn (): KvNumberView|SetKvNumberFailure => $this->kartellverband->setKvNumber($memberRef, $values[self::KV_NUMBER] ?? null));
        if ($kv instanceof DelegateFailure || $kv instanceof SetKvNumberFailure) {
            return match (true) {
                $kv instanceof DelegateFailure => new SaveFieldsDenied($kv->principalIsAnonymous),
                $kv instanceof SetKvNumberDenied => new SaveFieldsDenied($kv->principalIsAnonymous),
                $kv instanceof SetKvNumberRefused => match ($kv) {
                    SetKvNumberRefused::Malformed => new FieldValueRejected(self::kvNumberField(null), MemberFieldRejection::Malformed),
                    SetKvNumberRefused::Taken => new FieldValueRejected(self::kvNumberField(null), MemberFieldRejection::Taken),
                    SetKvNumberRefused::DatabaseFailed => SaveFieldsUnavailable::Failed,
                },
            };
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
