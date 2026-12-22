<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontakteFacade;
use Kcms\Features\Notfallkontakte\Presentation\Api\Controllers\ContactsSaveController;
use Kcms\Features\Notfallkontakte\Presentation\Api\Controllers\ProfileGetController;

/**
 * The API operations of the Notfallkontakte feature
 * (Presentation/Api/openapi.yaml).
 */
final readonly class NotfallkontakteApiEntry implements ApiRoutes
{
    public function __construct(private NotfallkontakteFacade $notfallkontakte) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/notfallkontakte.profile.get', fn (): OperationHandler => new ProfileGetController($this->notfallkontakte));
        $operations->register('v1/notfallkontakte.contacts.save', fn (): OperationHandler => new ContactsSaveController($this->notfallkontakte));
    }
}
