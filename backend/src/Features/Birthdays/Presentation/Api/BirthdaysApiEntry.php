<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdaysFacade;
use Kcms\Features\Birthdays\Presentation\Api\Controllers\BirthdaysListController;

/**
 * The API operations of the Birthdays feature
 * (Presentation/Api/openapi.yaml).
 */
final readonly class BirthdaysApiEntry implements ApiRoutes
{
    public function __construct(private BirthdaysFacade $birthdays) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/birthdays.list', fn (): OperationHandler => new BirthdaysListController($this->birthdays));
    }
}
