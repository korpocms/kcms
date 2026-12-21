<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\JobRunSummary;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Models\JobsRun;
use Kcms\Features\System\Presentation\Api\Models\JobsRunJobsItem;
use Kcms\Features\System\Presentation\Api\Models\JobsRunRequestHydrator;

/**
 * v1/system.jobs.run: runs the due jobs now and reports how each ended.
 */
final readonly class JobsRunController implements OperationHandler
{
    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        JobsRunRequestHydrator::hydrate($request->jsonObject());
        $report = $this->system->runDueJobs();

        return Response::model(new JobsRun(
            $report->status->value,
            array_map(static fn (JobRunSummary $job): JobsRunJobsItem => new JobsRunJobsItem($job->jobId, $job->outcome->value), $report->jobs),
        ));
    }
}
