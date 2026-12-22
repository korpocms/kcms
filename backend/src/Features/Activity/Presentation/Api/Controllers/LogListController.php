<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\LogDenied;
use Kcms\Features\Activity\Domain\PublicApi\LogEntryView;
use Kcms\Features\Activity\Domain\PublicApi\LogFailure;
use Kcms\Features\Activity\Domain\PublicApi\LogFilter;
use Kcms\Features\Activity\Domain\PublicApi\LogLevel;
use Kcms\Features\Activity\Domain\PublicApi\LogUnavailable;
use Kcms\Features\Activity\Presentation\Api\Models\HydrateLogListRequestFailure;
use Kcms\Features\Activity\Presentation\Api\Models\LogEntry;
use Kcms\Features\Activity\Presentation\Api\Models\LogListRequestHydrator;
use Kcms\Features\Activity\Presentation\Api\Models\LogPage;

/**
 * v1/activity.log.list: a page of the technical log, newest first.
 */
final readonly class LogListController implements OperationHandler
{
    public function __construct(private ActivityFacade $activity) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = LogListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateLogListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        // The hydrator checked the level against the spec's enum and the
        // form of the times; a leap second still passes the form.
        $minLevel = LogLevel::tryFrom($input->minLevel);
        $from = null === $input->from ? null : self::time($input->from);
        $to = null === $input->to ? null : self::time($input->to);
        $violations = [];
        if (null === $minLevel) {
            $violations[] = new RequestViolation('/minLevel', 'must be a PSR-3 level');
        }
        if (null !== $input->from && null === $from) {
            $violations[] = new RequestViolation('/from', 'must be a date and time in RFC 3339 form');
        }
        if (null !== $input->to && null === $to) {
            $violations[] = new RequestViolation('/to', 'must be a date and time in RFC 3339 form');
        }
        if (null === $minLevel || [] !== $violations) {
            return Problem::fromViolations($violations)->toResponse();
        }

        $page = $this->activity->log(new LogFilter($minLevel, $input->channel, $from, $to, $input->correlation), $input->before);
        if ($page instanceof LogFailure) {
            $problem = match (true) {
                $page instanceof LogDenied => Problem::permissionDenied($page->principalIsAnonymous),
                $page instanceof LogUnavailable => match ($page) {
                    LogUnavailable::LogUnreadable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new LogPage(array_map(self::entry(...), $page->entries), $page->next));
    }

    private static function entry(LogEntryView $entry): LogEntry
    {
        return new LogEntry(
            $entry->id,
            $entry->time->format(\DateTimeInterface::ATOM),
            $entry->level->value,
            $entry->channel,
            $entry->message,
            $entry->event,
            $entry->actor,
            $entry->correlation,
            $entry->expiresAt->format(\DateTimeInterface::ATOM),
        );
    }

    private static function time(string $timestamp): ?\DateTimeImmutable
    {
        foreach (['!Y-m-d\TH:i:sP', '!Y-m-d\TH:i:s.uP'] as $format) {
            $time = \DateTimeImmutable::createFromFormat($format, strtoupper($timestamp));
            if (false !== $time) {
                return $time;
            }
        }

        return null;
    }
}
