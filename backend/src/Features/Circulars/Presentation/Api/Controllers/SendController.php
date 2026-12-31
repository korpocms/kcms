<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\MultipartJsonFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\UploadedFileFailure;
use Kcms\Features\Circulars\Domain\PublicApi\CircularDraft;
use Kcms\Features\Circulars\Domain\PublicApi\CircularFile;
use Kcms\Features\Circulars\Domain\PublicApi\CircularsFacade;
use Kcms\Features\Circulars\Domain\PublicApi\SendCircularDenied;
use Kcms\Features\Circulars\Domain\PublicApi\SendCircularFailure;
use Kcms\Features\Circulars\Domain\PublicApi\SendCircularRefused;
use Kcms\Features\Circulars\Presentation\Api\Models\CircularInputHydrator;
use Kcms\Features\Circulars\Presentation\Api\Models\HydrateCircularInputFailure;

/**
 * v1/circulars.send: sends a circular, an upload with the circular as
 * JSON in the part "meta" and the attachments in "file0", "file1", and
 * so on (ADR 032).
 */
final readonly class SendController implements OperationHandler
{
    private const string META = 'meta';

    public function __construct(private CircularsFacade $circulars) {}

    public function handle(Request $request): Response
    {
        $meta = $request->multipartJson(self::META);
        if ($meta instanceof MultipartJsonFailure) {
            return Problem::fromMultipartJsonFailure($meta, self::META)->toResponse();
        }
        $input = CircularInputHydrator::hydrate($meta);
        if ($input instanceof HydrateCircularInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $files = [];
        // One file more than allowed is enough for the facade to refuse them.
        for ($index = 0; $index <= CircularsFacade::MAX_FILES; ++$index) {
            $field = 'file'.$index;
            $file = $request->uploadedFile($field);
            if (UploadedFileFailure::Missing === $file) {
                break;
            }
            if ($file instanceof UploadedFileFailure) {
                $problem = match ($file) {
                    UploadedFileFailure::TooLarge => Problem::payloadTooLarge(),
                    UploadedFileFailure::Partial => Problem::badRequest(sprintf('The upload of the form field "%s" broke off.', $field)),
                    UploadedFileFailure::NotMultipart => Problem::unsupportedMediaType('multipart/form-data'),
                    UploadedFileFailure::Failed => Problem::internalError(),
                };

                return $problem->toResponse();
            }
            $content = file_get_contents($file->temporaryPath);
            if (false === $content) {
                return Problem::internalError()->toResponse();
            }
            $files[] = new CircularFile($file->clientName, $content);
        }

        $sent = $this->circulars->send(new CircularDraft($input->subject, $input->body, $input->statusIds, $input->listId, $input->memberIds, $files));
        if ($sent instanceof SendCircularFailure) {
            $problem = match (true) {
                $sent instanceof SendCircularDenied => Problem::permissionDenied($sent->principalIsAnonymous),
                $sent instanceof SendCircularRefused => CircularsModel::refused($sent),
            };

            return $problem->toResponse();
        }

        return Response::model(CircularsModel::sent($sent));
    }
}
