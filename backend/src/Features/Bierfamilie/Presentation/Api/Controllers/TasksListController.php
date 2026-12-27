<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieTask;
use Kcms\Features\Bierfamilie\Domain\PublicApi\TasksDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\TasksFailure;
use Kcms\Features\Bierfamilie\Domain\PublicApi\TasksUnavailable;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\BierfamilieTaskList;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\BierfamilieTaskListTasksItem;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\HydrateTasksListRequestFailure;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\TasksListRequestHydrator;

/**
 * v1/bierfamilie.tasks.list: the open tasks of the caller's own
 * Bierfamilie.
 */
final readonly class TasksListController implements OperationHandler
{
    public function __construct(private BierfamilieFacade $bierfamilie) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = TasksListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateTasksListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $tasks = $this->bierfamilie->tasks();
        if ($tasks instanceof TasksFailure) {
            $problem = match (true) {
                $tasks instanceof TasksDenied => Problem::permissionDenied($tasks->principalIsAnonymous),
                $tasks instanceof TasksUnavailable => match ($tasks) {
                    TasksUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new BierfamilieTaskList(array_map(
            static fn (BierfamilieTask $task): BierfamilieTaskListTasksItem => new BierfamilieTaskListTasksItem(match ($task) {
                BierfamilieTask::LeibburschMissing => 'leibbursch-missing',
            }),
            $tasks,
        )));
    }
}
