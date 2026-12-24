<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\HealthCheck as HealthCheckView;
use Kcms\Features\System\Domain\PublicApi\HealthCheckKind;
use Kcms\Features\System\Domain\PublicApi\HealthCheckRun as HealthCheckRunView;
use Kcms\Features\System\Domain\PublicApi\HealthDenied;
use Kcms\Features\System\Domain\PublicApi\HealthFailure;
use Kcms\Features\System\Domain\PublicApi\HealthHour as HealthHourView;
use Kcms\Features\System\Domain\PublicApi\HealthOperation as HealthOperationView;
use Kcms\Features\System\Domain\PublicApi\HealthOperationHour as HealthOperationHourView;
use Kcms\Features\System\Domain\PublicApi\HealthRange;
use Kcms\Features\System\Domain\PublicApi\HealthRangeProblem;
use Kcms\Features\System\Domain\PublicApi\HealthRangeRejected;
use Kcms\Features\System\Domain\PublicApi\HealthUnavailable;
use Kcms\Features\System\Domain\PublicApi\SlowRequest;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Models\HealthCheck;
use Kcms\Features\System\Presentation\Api\Models\HealthCheckRun;
use Kcms\Features\System\Presentation\Api\Models\HealthGetRequestHydrator;
use Kcms\Features\System\Presentation\Api\Models\HealthHour;
use Kcms\Features\System\Presentation\Api\Models\HealthOperation;
use Kcms\Features\System\Presentation\Api\Models\HealthOperationHour;
use Kcms\Features\System\Presentation\Api\Models\HealthReport;
use Kcms\Features\System\Presentation\Api\Models\HealthSlowRequest;
use Kcms\Features\System\Presentation\Api\Models\HealthStatusCounts;
use Kcms\Features\System\Presentation\Api\Models\HydrateHealthGetRequestFailure;

/**
 * v1/system.health.get: the health figures of a range of whole UTC
 * hours (ADR 045).
 */
final readonly class HealthGetController implements OperationHandler
{
    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = HealthGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateHealthGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $range = HealthRange::of($input->from, $input->to);
        if ($range instanceof HealthRangeRejected) {
            return Problem::fromViolations(array_map(self::violation(...), $range->problems))->toResponse();
        }

        $report = $this->system->health($range);
        if ($report instanceof HealthFailure) {
            $problem = match (true) {
                $report instanceof HealthDenied => Problem::permissionDenied($report->principalIsAnonymous),
                $report instanceof HealthUnavailable => match ($report) {
                    HealthUnavailable::FiguresUnreadable, HealthUnavailable::WorkerLimitUnreadable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new HealthReport(
            array_map(static fn (HealthHourView $hour): HealthHour => new HealthHour(
                self::time($hour->hour),
                $hour->requests,
                new HealthStatusCounts($hour->status2xx, $hour->status3xx, $hour->status4xx, $hour->status5xx),
                $hour->buckets,
                $hour->durationSumMs,
                $hour->parallelPeak,
            ), $report->totals),
            array_map(static fn (HealthOperationView $operation): HealthOperation => new HealthOperation(
                $operation->key,
                $operation->budgetMs,
                $operation->requests,
                $operation->serverErrors,
                $operation->p50Ms,
                $operation->p95Ms,
                $operation->maxMs,
                $operation->databaseAvgMs,
                $operation->phpAvgMs,
                $operation->queriesAvg,
                array_map(static fn (HealthOperationHourView $hour): HealthOperationHour => new HealthOperationHour(self::time($hour->hour), $hour->requests, $hour->p95Ms), $operation->hours),
            ), $report->operations),
            array_map(static fn (HealthCheckView $check): HealthCheck => new HealthCheck(
                match ($check->kind) {
                    HealthCheckKind::ServerErrors => 'serverErrors',
                    HealthCheckKind::Budget => 'budget',
                    HealthCheckKind::WorkerLimit => 'workerLimit',
                },
                $check->operation,
                array_map(static fn (HealthCheckRunView $run): HealthCheckRun => new HealthCheckRun(self::time($run->from), self::time($run->to), $run->passed ? 'passed' : 'failed'), $check->runs),
            ), $report->checks),
            $report->workerLimit,
            array_map(static fn (SlowRequest $slow): HealthSlowRequest => new HealthSlowRequest(
                self::time($slow->time),
                $slow->operation,
                $slow->durationMs,
                $slow->databaseMs,
                $slow->queries,
                $slow->status,
                $slow->correlation,
            ), $report->slowest),
        ));
    }

    private static function violation(HealthRangeProblem $problem): RequestViolation
    {
        return match ($problem) {
            HealthRangeProblem::FromInvalid => new RequestViolation('/from', 'must be a date and time in RFC 3339 form'),
            HealthRangeProblem::FromNotWholeHour => new RequestViolation('/from', 'must be a whole hour in UTC'),
            HealthRangeProblem::ToInvalid => new RequestViolation('/to', 'must be a date and time in RFC 3339 form'),
            HealthRangeProblem::ToNotWholeHour => new RequestViolation('/to', 'must be a whole hour in UTC'),
            HealthRangeProblem::ToNotAfterFrom => new RequestViolation('/to', 'must be after from'),
            HealthRangeProblem::TooLong => new RequestViolation('/to', sprintf('must be at most %d days after from', HealthRange::MAX_DAYS)),
        };
    }

    private static function time(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format(\DateTimeInterface::ATOM);
    }
}
