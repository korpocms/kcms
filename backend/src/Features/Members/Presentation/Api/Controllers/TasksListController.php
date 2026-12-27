<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberTask;
use Kcms\Features\Members\Domain\PublicApi\MemberTaskKind;
use Kcms\Features\Members\Domain\PublicApi\TasksDenied;
use Kcms\Features\Members\Domain\PublicApi\TasksFailure;
use Kcms\Features\Members\Domain\PublicApi\TasksUnavailable;
use Kcms\Features\Members\Presentation\Api\Models\HydrateTasksListRequestFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberTask as MemberTaskModel;
use Kcms\Features\Members\Presentation\Api\Models\MemberTaskList;
use Kcms\Features\Members\Presentation\Api\Models\TasksListRequestHydrator;

/**
 * v1/members.tasks.list: the open tasks of the caller's own profile.
 */
final readonly class TasksListController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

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

        $tasks = $this->members->tasks();
        if ($tasks instanceof TasksFailure) {
            $problem = match (true) {
                $tasks instanceof TasksDenied => Problem::permissionDenied($tasks->principalIsAnonymous),
                $tasks instanceof TasksUnavailable => match ($tasks) {
                    TasksUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new MemberTaskList($tasks->memberId, array_map(
            static fn (MemberTask $task): MemberTaskModel => new MemberTaskModel(
                match ($task->kind) {
                    MemberTaskKind::AddressMissing => 'address-missing',
                    MemberTaskKind::PhotoMissing => 'photo-missing',
                    MemberTaskKind::ContactMissing => 'contact-missing',
                    MemberTaskKind::ConfirmAddress => 'confirm-address',
                    MemberTaskKind::ConfirmEmail => 'confirm-email',
                },
                $task->addressIndex,
                $task->addressLabel,
                $task->addressText,
                $task->email,
            ),
            $tasks->tasks,
        )));
    }
}
