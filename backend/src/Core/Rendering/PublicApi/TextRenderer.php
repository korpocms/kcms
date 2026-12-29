<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\PublicApi;

use Kcms\Core\Rendering\Internal\RenderTemplateFailure;
use Kcms\Core\Rendering\Internal\TemplateEngine;
use Latte\ContentType;
use Psr\Log\LoggerInterface;

/**
 * Renders Latte templates into plain text, for example the bodies of
 * mails (ADR 028, ADR 031). Text output is not escaped: values appear
 * exactly as they are in the state.
 *
 * A template receives exactly one readonly state object, declared in the
 * template with {templateType}; its public properties are the template's
 * variables. Templates must lie inside the template root; template paths
 * are fixed by the code, so one outside it is a bug.
 */
final readonly class TextRenderer
{
    private TemplateEngine $engine;

    /**
     * @param string $cacheDirectory where compiled templates are written;
     *                               disposable, never reachable from the web
     * @param string $templateRoot   absolute directory that every template
     *                               path must stay inside
     */
    public function __construct(string $cacheDirectory, string $templateRoot, LoggerInterface $logger)
    {
        $this->engine = new TemplateEngine($cacheDirectory, $templateRoot, $logger, ContentType::Text);
    }

    /**
     * @param string $templatePath absolute, or relative to the template root
     * @param object $state        the template's state; its public
     *                             properties become the template's variables
     */
    #[\NoDiscard]
    public function render(string $templatePath, object $state): RenderFailure|string
    {
        $text = $this->engine->render($templatePath, $state);
        if ($text instanceof RenderTemplateFailure) {
            return match ($text) {
                RenderTemplateFailure::TemplateMissing => RenderFailure::TemplateMissing,
                RenderTemplateFailure::TemplateInvalid => RenderFailure::TemplateInvalid,
                RenderTemplateFailure::FileAccessFailed => RenderFailure::FileAccessFailed,
            };
        }

        return $text;
    }
}
