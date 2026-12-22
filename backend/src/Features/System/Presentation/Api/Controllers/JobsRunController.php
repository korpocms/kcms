<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\JobRunSummary;
use Kcms\Features\System\Domain\PublicApi\RunDueJobsFailure;
use Kcms\Features\System\Domain\PublicApi\RunJobsDenied;
use Kcms\Features\System\Domain\PublicApi\RunJobsFailure;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Domain\PublicApi\UnknownJobs;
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

        $report = null === $jobs ? $this->system->runDueJobs() : $this->system->runJobs($jobs);
        if ($report instanceof RunDueJobsFailure) {
            return Problem::permissionDenied($report->principalIsAnonymous)->toResponse();
        }
        if ($report instanceof RunJobsFailure) {
            $problem = match (true) {
                $report instanceof RunJobsDenied => Problem::permissionDenied($report->principalIsAnonymous),
                $report instanceof UnknownJobs => Problem::businessError(SystemErrorCode::UnknownJob->value, sprintf('Unknown jobs: %s.', implode(', ', $report->jobIds))),
            };

            return $problem->toResponse();
        }

        return Response::model(new JobsRun(
            $report->status->value,
            array_map(static fn (JobRunSummary $job): JobsRunJobsItem => new JobsRunJobsItem($job->jobId, $job->outcome->value), $report->jobs),
        ));
    }
}
