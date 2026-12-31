<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Chargieren\Domain\Extensions\DirectoryHost;
use Kcms\Features\Chargieren\Domain\Extensions\DirectoryMember;
use Kcms\Features\Chargieren\Domain\Extensions\HostDirectory;
use Kcms\Features\Chargieren\Domain\Extensions\HostsFailure;
use Kcms\Features\Chargieren\Domain\Extensions\MemberDirectory;
use Kcms\Features\Chargieren\Domain\Extensions\NamesFailure;
use Kcms\Features\Chargieren\Domain\Internal\AddParticipantsFailure as ServiceAddParticipantsFailure;
use Kcms\Features\Chargieren\Domain\Internal\Assembly\ChargierenAssembly;
use Kcms\Features\Chargieren\Domain\Internal\Calendar;
use Kcms\Features\Chargieren\Domain\Internal\DateBySlugFailure;
use Kcms\Features\Chargieren\Domain\Internal\DatesFailure;
use Kcms\Features\Chargieren\Domain\Internal\DeleteDateFailure as ServiceDeleteDateFailure;
use Kcms\Features\Chargieren\Domain\Internal\ForgetFailure;
use Kcms\Features\Chargieren\Domain\Internal\IsHostFailure as ServiceIsHostFailure;
use Kcms\Features\Chargieren\Domain\Internal\OwnDatesFailure as ServiceOwnDatesFailure;
use Kcms\Features\Chargieren\Domain\Internal\OwnMember;
use Kcms\Features\Chargieren\Domain\Internal\ParticipantsFailure;
use Kcms\Features\Chargieren\Domain\Internal\RemoveParticipantFailure as ServiceRemoveParticipantFailure;
use Kcms\Features\Chargieren\Domain\Internal\SaveDateFailure as ServiceSaveDateFailure;
use Kcms\Features\Chargieren\Domain\Internal\SpanFailure;
use Kcms\Features\Chargieren\Domain\Internal\ViewFailure;
use Kcms\Features\Chargieren\Domain\Internal\VisitsFailure as ServiceVisitsFailure;
use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;
use Kcms\Features\Chargieren\Domain\Model\DateDraft;
use Kcms\Features\Chargieren\Domain\Model\ListedDate;
use Kcms\Features\Chargieren\Domain\Model\Visit;
use Psr\Log\LoggerInterface;

/**
 * The Chargiertermine (PRD 016): dates other Verbindungen host, to which
 * the Verbindung sends its Chargen. Reading and signing up oneself needs
 * chargieren.view, changing chargieren.manage. Hosts and participants are
 * references to the features that own them, which name them through the
 * directories; one that no longer exists is left out.
 */
final class ChargierenFacade
{
    /** The longest range list() answers. */
    private const int MAX_RANGE_DAYS = 400;

    private ?ChargierenAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly MemberDirectory $members,
        private readonly HostDirectory $hosts,
    ) {}

    /**
     * The dates of a range of days in the instance's time zone, cancelled
     * ones included.
     *
     * @param string $from the first day, in the form YYYY-MM-DD
     * @param string $to   the day after the last day, in the form YYYY-MM-DD, at most 400 days later
     */
    #[\NoDiscard]
    public function list(string $from, string $to): DateSelection|ListFailure
    {
        $denied = $this->security->require(ChargierenPermission::View);
        if (null !== $denied) {
            return new ListDenied($denied->principalIsAnonymous);
        }
        $utc = new \DateTimeZone('UTC');
        $days = Calendar::midnight($from, $utc)->diff(Calendar::midnight($to, $utc));
        if (1 === $days->invert || $days->days > self::MAX_RANGE_DAYS) {
            return ListRefused::InvalidRange;
        }
        $principal = $this->security->principal();
        $dates = $this->assembly()->dates()->dates($from, $to, OwnMember::of($principal));
        $span = $this->assembly()->dates()->span();
        if ($dates instanceof DatesFailure || $span instanceof SpanFailure) {
            return ListUnavailable::DatabaseFailed;
        }
        // Without a host, the register need not be readable.
        $hasHosts = array_any($dates, static fn (ListedDate $listed): bool => null !== $listed->date->hostId);
        $hosts = $hasHosts ? $this->hosts->hosts() : [];
        if ($hosts instanceof HostsFailure) {
            return ListUnavailable::HostsUnavailable;
        }
        $hostsById = [];
        foreach ($hosts as $host) {
            $hostsById[$host->id] = new HostView($host->id, $host->name);
        }

        return new DateSelection(
            array_map(static fn (ListedDate $listed): ListedDateView => new ListedDateView(
                $listed->date->id,
                $listed->date->slug,
                Calendar::day($listed->date),
                $listed->date->name,
                Calendar::startsAt($listed->date),
                Calendar::endsAt($listed->date),
                $listed->date->isAllDay,
                $listed->date->location,
                $listed->date->dressCode,
                $hostsById[$listed->date->hostId ?? ''] ?? null,
                null !== $listed->date->cancelledAt,
                $listed->participantCount,
                $listed->isParticipant,
            ), $dates),
            InstanceTimeZone::NAME,
            $span[0] ?? null,
            $span[1] ?? null,
            $principal->holds(ChargierenPermission::Manage),
        );
    }

    /**
     * The date with the slug. For a user without chargieren.view every
     * date is hidden and answers like a missing one (ADR 039); a visitor
     * is denied, so the app asks them to log in.
     */
    #[\NoDiscard]
    public function date(string $slug): DateFailure|DateView
    {
        $denied = $this->security->require(ChargierenPermission::View);
        if (null !== $denied) {
            return $denied->principalIsAnonymous ? new DateDenied(true) : DateRefused::UnknownDate;
        }
        $date = $this->assembly()->dates()->dateBySlug($slug);
        if ($date instanceof DateBySlugFailure) {
            return match ($date) {
                DateBySlugFailure::UnknownDate => DateRefused::UnknownDate,
                DateBySlugFailure::DatabaseFailed => DateUnavailable::DatabaseFailed,
            };
        }
        $view = $this->view($date);
        if ($view instanceof ViewFailure) {
            return match ($view) {
                ViewFailure::HostsUnavailable => DateUnavailable::HostsUnavailable,
                ViewFailure::MembersUnavailable => DateUnavailable::MembersUnavailable,
                ViewFailure::DatabaseFailed => DateUnavailable::DatabaseFailed,
            };
        }

        return $view;
    }

    /**
     * Every date the organization hosts, cancelled ones too, newest first;
     * none for an organization that does not exist.
     */
    #[\NoDiscard]
    public function visits(string $hostId): VisitsFailure|VisitsView
    {
        $denied = $this->security->require(ChargierenPermission::View);
        if (null !== $denied) {
            return new VisitsDenied($denied->principalIsAnonymous);
        }
        $visits = $this->assembly()->dates()->visits($hostId);
        if ($visits instanceof ServiceVisitsFailure) {
            return VisitsUnavailable::DatabaseFailed;
        }

        return new VisitsView(InstanceTimeZone::NAME, array_map(
            static fn (Visit $visit): VisitView => new VisitView(
                $visit->date->id,
                $visit->date->slug,
                Calendar::day($visit->date),
                $visit->date->name,
                null !== $visit->date->cancelledAt,
                $visit->participantCount,
            ),
            $visits,
        ));
    }

    /**
     * The dates the caller's own member takes part in, cancelled ones too,
     * by start, from one year back onward. It reveals only what
     * chargieren.view shows: who lacks it has none, as has an account
     * without a member. Calendar apps ask again and again (ADR 046), so
     * the missing permission is no denial to log.
     *
     * @return list<OwnDateView>|OwnDatesFailure
     */
    #[Unprotected]
    #[\NoDiscard]
    public function ownDates(): array|OwnDatesFailure
    {
        $principal = $this->security->principal();
        $own = OwnMember::of($principal);
        if (null === $own || !$principal->holds(ChargierenPermission::View)) {
            return [];
        }
        $dates = $this->assembly()->dates()->ownDates($own);
        if ($dates instanceof ServiceOwnDatesFailure) {
            return OwnDatesFailure::DatabaseFailed;
        }
        // Without a host, the register need not be readable.
        $hosts = array_any($dates, static fn (ChargierenDate $date): bool => null !== $date->hostId) ? $this->hosts->hosts() : [];
        if ($hosts instanceof HostsFailure) {
            return OwnDatesFailure::HostsUnavailable;
        }
        $hostsById = array_column($hosts, null, 'id');

        return array_map(static function (ChargierenDate $date) use ($hostsById): OwnDateView {
            $host = $hostsById[$date->hostId ?? ''] ?? null;

            return new OwnDateView(
                $date->id,
                $date->slug,
                Calendar::day($date),
                $date->name,
                Calendar::startsAt($date),
                Calendar::endsAt($date),
                $date->isAllDay,
                $date->location,
                $date->dressCode,
                null === $host ? null : new HostView($host->id, $host->name),
                null !== $date->cancelledAt,
                $date->sequence,
                $date->createdAt,
                $date->updatedAt,
            );
        }, $dates);
    }

    /**
     * Creates a date when the ID is null, with a slug made from its day
     * and name, or replaces every field of the date with the ID; its slug
     * stays. Also cancels it, or takes that back.
     */
    #[\NoDiscard]
    public function save(DateInput $input): DateView|SaveDateFailure
    {
        $denied = $this->security->require(ChargierenPermission::Manage);
        if (null !== $denied) {
            return new SaveDateDenied($denied->principalIsAnonymous);
        }
        // Without a host, the register need not be readable.
        $hosts = null === $input->hostId ? [] : $this->hosts->hosts();
        if ($hosts instanceof HostsFailure) {
            return SaveDateUnavailable::HostsUnavailable;
        }
        $date = $this->assembly()->dates()->saveDate(
            new DateDraft($input->id, $input->name, $input->startsAt, $input->isAllDay, $input->location, $input->dressCode, $input->hostId, $input->isCancelled),
            array_map(static fn (DirectoryHost $host): string => $host->id, $hosts),
        );
        if ($date instanceof ServiceSaveDateFailure) {
            return match ($date) {
                ServiceSaveDateFailure::UnknownDate => SaveDateRefused::UnknownDate,
                ServiceSaveDateFailure::NameMissing => SaveDateRefused::NameMissing,
                ServiceSaveDateFailure::UnknownHost => SaveDateRefused::UnknownHost,
                ServiceSaveDateFailure::RandomnessFailed => SaveDateUnavailable::RandomnessFailed,
                ServiceSaveDateFailure::DatabaseFailed => SaveDateUnavailable::DatabaseFailed,
            };
        }
        $view = $this->view($date);
        if ($view instanceof ViewFailure) {
            return match ($view) {
                ViewFailure::HostsUnavailable => SaveDateUnavailable::HostsUnavailable,
                ViewFailure::MembersUnavailable => SaveDateUnavailable::MembersUnavailable,
                ViewFailure::DatabaseFailed => SaveDateUnavailable::DatabaseFailed,
            };
        }

        return $view;
    }

    /**
     * Deletes the date with its participants.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeleteDateFailure
    {
        $denied = $this->security->require(ChargierenPermission::Manage);
        if (null !== $denied) {
            return new DeleteDateDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->dates()->deleteDate($id)) {
            null => null,
            ServiceDeleteDateFailure::UnknownDate => DeleteDateRefused::UnknownDate,
            ServiceDeleteDateFailure::DatabaseFailed => DeleteDateUnavailable::DatabaseFailed,
        };
    }

    /**
     * Records that the caller's own member takes part in the date, also in
     * a past one (PRD 016). The date is hidden as by date(). Signing up
     * twice changes nothing.
     */
    #[\NoDiscard]
    public function signUp(string $id): DateView|SignUpFailure
    {
        $denied = $this->security->require(ChargierenPermission::View);
        if (null !== $denied) {
            return $denied->principalIsAnonymous ? new SignUpDenied(true) : SignUpRefused::UnknownDate;
        }
        $own = OwnMember::of($this->security->principal());
        if (null === $own) {
            return SignUpRefused::NoMember;
        }
        $date = $this->assembly()->dates()->addParticipants($id, [$own]);
        if ($date instanceof ServiceAddParticipantsFailure) {
            return match ($date) {
                ServiceAddParticipantsFailure::UnknownDate => SignUpRefused::UnknownDate,
                ServiceAddParticipantsFailure::Cancelled => SignUpRefused::Cancelled,
                ServiceAddParticipantsFailure::DatabaseFailed => SignUpUnavailable::DatabaseFailed,
            };
        }
        $view = $this->view($date);
        if ($view instanceof ViewFailure) {
            return match ($view) {
                ViewFailure::HostsUnavailable => SignUpUnavailable::HostsUnavailable,
                ViewFailure::MembersUnavailable => SignUpUnavailable::MembersUnavailable,
                ViewFailure::DatabaseFailed => SignUpUnavailable::DatabaseFailed,
            };
        }

        return $view;
    }

    /**
     * Takes the caller's own member off the date, also off a cancelled one
     * and when someone else added them. The date is hidden as by date().
     */
    #[\NoDiscard]
    public function signOff(string $id): DateView|SignOffFailure
    {
        $denied = $this->security->require(ChargierenPermission::View);
        if (null !== $denied) {
            return $denied->principalIsAnonymous ? new SignOffDenied(true) : SignOffRefused::UnknownDate;
        }
        $own = OwnMember::of($this->security->principal());
        if (null === $own) {
            return SignOffRefused::NoMember;
        }
        $date = $this->assembly()->dates()->removeParticipant($id, $own);
        if ($date instanceof ServiceRemoveParticipantFailure) {
            return match ($date) {
                ServiceRemoveParticipantFailure::UnknownDate => SignOffRefused::UnknownDate,
                ServiceRemoveParticipantFailure::DatabaseFailed => SignOffUnavailable::DatabaseFailed,
            };
        }
        $view = $this->view($date);
        if ($view instanceof ViewFailure) {
            return match ($view) {
                ViewFailure::HostsUnavailable => SignOffUnavailable::HostsUnavailable,
                ViewFailure::MembersUnavailable => SignOffUnavailable::MembersUnavailable,
                ViewFailure::DatabaseFailed => SignOffUnavailable::DatabaseFailed,
            };
        }

        return $view;
    }

    /**
     * Adds the members to those who take part in the date, all or none.
     * Those who left or died cannot be added, but stay where they took
     * part.
     *
     * @param list<string> $memberIds
     */
    #[\NoDiscard]
    public function addParticipants(string $id, array $memberIds): AddParticipantsFailure|DateView
    {
        $denied = $this->security->require(ChargierenPermission::Manage);
        if (null !== $denied) {
            return new AddParticipantsDenied($denied->principalIsAnonymous);
        }
        $members = $this->members->names();
        if ($members instanceof NamesFailure) {
            return AddParticipantsUnavailable::MembersUnavailable;
        }
        $current = array_filter($members, static fn (DirectoryMember $member): bool => !$member->isFormer);
        if ([] !== array_diff($memberIds, array_map(static fn (DirectoryMember $member): string => $member->id, $current))) {
            return AddParticipantsRefused::UnknownMember;
        }
        $date = $this->assembly()->dates()->addParticipants($id, $memberIds);
        if ($date instanceof ServiceAddParticipantsFailure) {
            return match ($date) {
                ServiceAddParticipantsFailure::UnknownDate => AddParticipantsRefused::UnknownDate,
                ServiceAddParticipantsFailure::Cancelled => AddParticipantsRefused::Cancelled,
                ServiceAddParticipantsFailure::DatabaseFailed => AddParticipantsUnavailable::DatabaseFailed,
            };
        }
        $view = $this->view($date);
        if ($view instanceof ViewFailure) {
            return match ($view) {
                ViewFailure::HostsUnavailable => AddParticipantsUnavailable::HostsUnavailable,
                ViewFailure::MembersUnavailable => AddParticipantsUnavailable::MembersUnavailable,
                ViewFailure::DatabaseFailed => AddParticipantsUnavailable::DatabaseFailed,
            };
        }

        return $view;
    }

    /**
     * Removes the member from those who take part in the date, also from a
     * cancelled one.
     */
    #[\NoDiscard]
    public function removeParticipant(string $id, string $memberId): DateView|RemoveParticipantFailure
    {
        $denied = $this->security->require(ChargierenPermission::Manage);
        if (null !== $denied) {
            return new RemoveParticipantDenied($denied->principalIsAnonymous);
        }
        $date = $this->assembly()->dates()->removeParticipant($id, $memberId);
        if ($date instanceof ServiceRemoveParticipantFailure) {
            return match ($date) {
                ServiceRemoveParticipantFailure::UnknownDate => RemoveParticipantRefused::UnknownDate,
                ServiceRemoveParticipantFailure::DatabaseFailed => RemoveParticipantUnavailable::DatabaseFailed,
            };
        }
        $view = $this->view($date);
        if ($view instanceof ViewFailure) {
            return match ($view) {
                ViewFailure::HostsUnavailable => RemoveParticipantUnavailable::HostsUnavailable,
                ViewFailure::MembersUnavailable => RemoveParticipantUnavailable::MembersUnavailable,
                ViewFailure::DatabaseFailed => RemoveParticipantUnavailable::DatabaseFailed,
            };
        }

        return $view;
    }

    /**
     * Removes a deleted member from every date. Needs chargieren.manage.
     */
    #[\NoDiscard]
    public function forgetMember(string $memberId): ?ForgetMemberFailure
    {
        $denied = $this->security->require(ChargierenPermission::Manage);
        if (null !== $denied) {
            return new ForgetMemberDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->dates()->forget($memberId)) {
            null => null,
            ForgetFailure::DatabaseFailed => ForgetMemberUnavailable::DatabaseFailed,
        };
    }

    /**
     * The organizations and the members to choose from, by name. Those who
     * left or died are left out.
     */
    #[\NoDiscard]
    public function choices(): ChoicesFailure|ChoicesView
    {
        $denied = $this->security->require(ChargierenPermission::Manage);
        if (null !== $denied) {
            return new ChoicesDenied($denied->principalIsAnonymous);
        }
        $hosts = $this->hosts->hosts();
        if ($hosts instanceof HostsFailure) {
            return ChoicesUnavailable::HostsUnavailable;
        }
        $members = $this->members->names();
        if ($members instanceof NamesFailure) {
            return ChoicesUnavailable::MembersUnavailable;
        }

        return new ChoicesView(
            array_map(static fn (DirectoryHost $host): HostView => new HostView($host->id, $host->name), $hosts),
            array_values(array_map(
                static fn (DirectoryMember $member): MemberView => new MemberView($member->id, $member->name),
                array_filter($members, static fn (DirectoryMember $member): bool => !$member->isFormer),
            )),
        );
    }

    /**
     * Whether any date names the organization as its host, so the register
     * keeps it. The app lends chargieren.view for this question to those
     * who delete organizations.
     */
    #[\NoDiscard]
    public function isHost(string $organizationId): bool|IsHostFailure
    {
        $denied = $this->security->require(ChargierenPermission::View);
        if (null !== $denied) {
            return new IsHostDenied($denied->principalIsAnonymous);
        }
        $isHost = $this->assembly()->dates()->isHost($organizationId);

        return $isHost instanceof ServiceIsHostFailure ? IsHostUnavailable::DatabaseFailed : $isHost;
    }

    /**
     * The date with the names of the directories, for the public methods,
     * which map the failure to their own.
     */
    #[\NoDiscard]
    private function view(ChargierenDate $date): DateView|ViewFailure
    {
        $hosts = null === $date->hostId ? [] : $this->hosts->hosts();
        if ($hosts instanceof HostsFailure) {
            return ViewFailure::HostsUnavailable;
        }
        $host = array_find($hosts, static fn (DirectoryHost $host): bool => $host->id === $date->hostId);
        $participants = $this->participants($date->id);
        if ($participants instanceof ViewFailure) {
            return $participants;
        }
        $principal = $this->security->principal();

        return new DateView(
            $date->id,
            $date->slug,
            Calendar::day($date),
            $date->name,
            Calendar::startsAt($date),
            Calendar::endsAt($date),
            InstanceTimeZone::NAME,
            $date->isAllDay,
            $date->location,
            $date->dressCode,
            null === $host ? null : new HostView($host->id, $host->name),
            null !== $date->cancelledAt,
            $participants,
            OwnMember::of($principal),
            $principal->holds(ChargierenPermission::Manage),
        );
    }

    /**
     * The participants in the order of the directory.
     *
     * @return list<MemberView>|ViewFailure
     */
    #[\NoDiscard]
    private function participants(string $id): array|ViewFailure
    {
        $participants = $this->assembly()->dates()->participants($id);
        if ($participants instanceof ParticipantsFailure) {
            return ViewFailure::DatabaseFailed;
        }
        if ([] === $participants) {
            return [];
        }
        $members = $this->members->names();
        if ($members instanceof NamesFailure) {
            return ViewFailure::MembersUnavailable;
        }

        return array_values(array_map(
            static fn (DirectoryMember $member): MemberView => new MemberView($member->id, $member->name),
            array_filter($members, static fn (DirectoryMember $member): bool => in_array($member->id, $participants, true)),
        ));
    }

    private function assembly(): ChargierenAssembly
    {
        return $this->assembly ??= new ChargierenAssembly($this->persistence, $this->clock, $this->logger);
    }
}
