<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdaysBetweenDenied;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdaysBetweenFailure;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdaysBetweenUnavailable;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdaysFacade;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdayView;
use Kcms\Features\Birthdays\Presentation\Api\Models\BirthdayList;
use Kcms\Features\Birthdays\Presentation\Api\Models\BirthdayListBirthdaysItem;
use Kcms\Features\Birthdays\Presentation\Api\Models\BirthdayRangeHydrator;
use Kcms\Features\Birthdays\Presentation\Api\Models\HydrateBirthdayRangeFailure;

/**
 * v1/birthdays.list: the birthdays of a range, all or the milestones.
 */
final readonly class BirthdaysListController implements OperationHandler
{
    public function __construct(private BirthdaysFacade $birthdays) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = BirthdayRangeHydrator::hydrate($body);
        if ($input instanceof HydrateBirthdayRangeFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $birthdays = $this->birthdays->birthdaysBetween($input->from, $input->to, 'all' !== $input->kind);
        if ($birthdays instanceof BirthdaysBetweenFailure) {
            $problem = match (true) {
                $birthdays instanceof BirthdaysBetweenDenied => Problem::permissionDenied($birthdays->principalIsAnonymous),
                $birthdays instanceof BirthdaysBetweenUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new BirthdayList(array_map(
            static fn (BirthdayView $birthday): BirthdayListBirthdaysItem => new BirthdayListBirthdaysItem($birthday->memberId, $birthday->name, $birthday->date, $birthday->age),
            $birthdays,
        )));
    }
}
