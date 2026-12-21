<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\JobRunSummary;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Domain\PublicApi\SystemFailed;
use Kcms\Features\System\Domain\PublicApi\SystemProblem;
use Kcms\Features\System\Presentation\Api\Models\HydrateJobsRunRequestFailure;
use Kcms\Features\System\Presentation\Api\Models\JobsRun;
use Kcms\Features\System\Presentation\Api\Models\JobsRunJobsItem;
use Kcms\Features\System\Presentation\Api\Models\JobsRunRequestHydrator;
use Kcms\Features\System\Presentation\Api\Models\SystemErrorCode;

/**
 * v1/system.jobs.run: runs the due jobs, or the listed jobs, now and
 * reports how each ended.
 */
final readonly class JobsRunController implements OperationHandler
{
    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = JobsRunRequestHydrator::hydrate($body);
        if ($input instanceof HydrateJobsRunRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $jobs = $input->jobs;

        try {
            $report = null === $jobs ? $this->system->runDueJobs() : $this->system->runJobs($jobs);
        } catch (SystemFailed $failed) {
            // Transitional (ADR 037): System is migrated in a later slice.
            return self::problem($failed)->toResponse();
        }

        return Response::model(new JobsRun(
            $report->status->value,
            array_map(static fn (JobRunSummary $job): JobsRunJobsItem => new JobsRunJobsItem($job->jobId, $job->outcome->value), $report->jobs),
        ));
    }

    private static function problem(SystemFailed $failed): Problem
    {
        $code = match ($failed->problem) {
            SystemProblem::UnknownJob => SystemErrorCode::UnknownJob,
        };

        return Problem::businessError($code->value, $failed->getMessage());
    }
}
