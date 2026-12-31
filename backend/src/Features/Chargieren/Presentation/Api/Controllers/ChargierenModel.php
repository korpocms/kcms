<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Chargieren\Domain\PublicApi\ChoicesView;
use Kcms\Features\Chargieren\Domain\PublicApi\DateSelection;
use Kcms\Features\Chargieren\Domain\PublicApi\DateView;
use Kcms\Features\Chargieren\Domain\PublicApi\HostView;
use Kcms\Features\Chargieren\Domain\PublicApi\ListedDateView;
use Kcms\Features\Chargieren\Domain\PublicApi\MemberView;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitsView;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitView;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenChoices;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDate;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDateHost;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenDateList;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenErrorCode;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenHost;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenListedDate;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenListedDateHost;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenMember;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenVisit;
use Kcms\Features\Chargieren\Presentation\Api\Models\ChargierenVisits;

/**
 * Maps Chargiertermine, choices, and refused changes to the API (ADR 032).
 * Times go out as UTC timestamps in RFC 3339 form.
 */
final class ChargierenModel
{
    private function __construct() {}

    public static function date(DateView $date): ChargierenDate
    {
        $host = $date->host;

        return new ChargierenDate(
            $date->id,
            $date->slug,
            $date->date,
            $date->name,
            self::timestamp($date->startsAt),
            self::timestamp($date->endsAt),
            $date->timeZone,
            $date->isAllDay,
            $date->location,
            $date->dressCode,
            null === $host ? null : new ChargierenDateHost($host->id, $host->name),
            $date->isCancelled,
            array_map(self::member(...), $date->participants),
            $date->ownMemberId,
            $date->canManage,
        );
    }

    public static function dates(DateSelection $selection): ChargierenDateList
    {
        return new ChargierenDateList(
            array_map(self::listedDate(...), $selection->dates),
            $selection->timeZone,
            $selection->firstDay,
            $selection->lastDay,
            $selection->canManage,
        );
    }

    public static function choices(ChoicesView $choices): ChargierenChoices
    {
        return new ChargierenChoices(
            array_map(static fn (HostView $host): ChargierenHost => new ChargierenHost($host->id, $host->name), $choices->hosts),
            array_map(self::member(...), $choices->members),
        );
    }

    public static function visits(VisitsView $visits): ChargierenVisits
    {
        return new ChargierenVisits(
            $visits->timeZone,
            array_map(
                static fn (VisitView $visit): ChargierenVisit => new ChargierenVisit($visit->id, $visit->slug, $visit->date, $visit->name, $visit->isCancelled, $visit->participantCount),
                $visits->visits,
            ),
        );
    }

    /**
     * A timestamp of the request in RFC 3339 form, or null if it does not
     * parse. The request schema allows fractional seconds and any offset.
     */
    public static function time(string $timestamp): ?\DateTimeImmutable
    {
        foreach (['!Y-m-d\TH:i:sP', '!Y-m-d\TH:i:s.uP'] as $format) {
            $time = \DateTimeImmutable::createFromFormat($format, strtoupper($timestamp));
            if (false !== $time) {
                return $time->setTimezone(new \DateTimeZone('UTC'));
            }
        }

        return null;
    }

    public static function unknownDate(): Problem
    {
        return Problem::businessError(ChargierenErrorCode::UnknownDate->value, 'There is no such Chargiertermin.');
    }

    public static function nameMissing(): Problem
    {
        return Problem::businessError(ChargierenErrorCode::NameMissing->value, 'A Chargiertermin needs a name.');
    }

    public static function unknownHost(): Problem
    {
        return Problem::businessError(ChargierenErrorCode::UnknownHost->value, 'No organization of the register has this ID.');
    }

    public static function noMember(): Problem
    {
        return Problem::businessError(ChargierenErrorCode::NoMember->value, 'No member is linked to the account.');
    }

    public static function unknownMember(): Problem
    {
        return Problem::businessError(ChargierenErrorCode::UnknownMember->value, 'One of the members does not exist, left, or died; nobody was added.');
    }

    public static function cancelled(): Problem
    {
        return Problem::businessError(ChargierenErrorCode::Cancelled->value, 'The Chargiertermin is cancelled, so nobody can be added.');
    }

    public static function invalidRange(): Problem
    {
        return Problem::businessError(ChargierenErrorCode::InvalidRange->value, 'The range ends before it starts or is too long.');
    }

    private static function listedDate(ListedDateView $date): ChargierenListedDate
    {
        $host = $date->host;

        return new ChargierenListedDate(
            $date->id,
            $date->slug,
            $date->date,
            $date->name,
            self::timestamp($date->startsAt),
            self::timestamp($date->endsAt),
            $date->isAllDay,
            $date->location,
            $date->dressCode,
            null === $host ? null : new ChargierenListedDateHost($host->id, $host->name),
            $date->isCancelled,
            $date->participantCount,
            $date->isParticipant,
        );
    }

    private static function member(MemberView $member): ChargierenMember
    {
        return new ChargierenMember($member->memberId, $member->name);
    }

    private static function timestamp(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
    }
}
