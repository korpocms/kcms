<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\PublicApi;

use Kcms\Core\Rendering\Internal\TemplatePath;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Latte\CompileException;
use Latte\ContentType;
use Latte\Engine;
use Latte\Feature;
use Latte\Loaders\FileLoader;
use Latte\RuntimeException;
use Latte\TemplateNotFoundException;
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
final class TextRenderer
{
    private readonly Engine $engine;

    /**
     * @param string $cacheDirectory where compiled templates are written;
     *                               disposable, never reachable from the web
     * @param string $templateRoot   absolute directory that every template
     *                               path must stay inside
     */
    public function __construct(
        private readonly string $cacheDirectory,
        private readonly string $templateRoot,
        private readonly LoggerInterface $logger,
    ) {
        if (!str_starts_with($templateRoot, '/')) {
            throw new Unrecoverable(sprintf('The template root is an absolute path, but "%s" is not.', $templateRoot));
        }
        $this->engine = new Engine()
            ->setContentType(ContentType::Text)
            ->setFeature(Feature::StrictTypes)
            ->setFeature(Feature::StrictParsing)
            ->setLoader(new FileLoader($templateRoot))
            ->setCacheDirectory($cacheDirectory)
            // The cache directory is not yet separated per code generation
            // (ADR 028), so compiled templates are checked against their
            // source to never serve those of an older release.
            ->setAutoRefresh(true)
        ;
    }

    /**
     * @param string $templatePath absolute, or relative to the template root
     * @param object $state        the template's state; its public
     *                             properties become the template's variables
     */
    #[\NoDiscard]
    public function render(string $templatePath, object $state): RenderFailure|string
    {
        $template = TemplatePath::inside($this->templateRoot, $templatePath);
        // Latte creates only the last directory of the cache path.
        if (!is_dir($this->cacheDirectory) && !@mkdir($this->cacheDirectory, 0o775, true) && !is_dir($this->cacheDirectory)) {
            return $this->failed($template, RenderFailure::FileAccessFailed, null);
        }

        try {
            return $this->engine->renderToString($template->name, $state);
        } catch (TemplateNotFoundException $error) {
            return $this->failed($template, RenderFailure::TemplateMissing, $error);
        } catch (RuntimeException $error) {
            return $this->failed($template, RenderFailure::FileAccessFailed, $error);
        } catch (CompileException $error) {
            return $this->failed($template, RenderFailure::TemplateInvalid, $error);
        }
    }

    /**
     * Logs the engine's explanation, which callers never see.
     */
    #[\NoDiscard]
    private function failed(TemplatePath $template, RenderFailure $failure, ?\Exception $error): RenderFailure
    {
        $this->logger->error('Template rendering failed', ['template' => $template->name, 'failure' => $failure, 'exception' => $error, 'cacheDirectory' => $this->cacheDirectory]);

        return $failure;
    }
}
