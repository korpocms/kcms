<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture;

/**
 * A generated section of a Markdown document, between a start and an end
 * marker comment. Everything outside the markers is written by hand.
 */
final readonly class GeneratedBlock
{
    public function __construct(private string $name)
    {
        if (1 !== preg_match('/^[a-z0-9-]+$/D', $name)) {
            throw new \InvalidArgumentException(sprintf('Generated block name "%s" must be lowercase letters, digits, and hyphens.', $name));
        }
    }

    public function startMarker(): string
    {
        return sprintf('<!-- generated:%s:start -->', $this->name);
    }

    public function endMarker(): string
    {
        return sprintf('<!-- generated:%s:end -->', $this->name);
    }

    /**
     * The content between the markers without surrounding blank lines, or
     * null if the document does not contain the markers exactly once, in
     * order.
     */
    public function contentOf(string $markdown): ?string
    {
        $bounds = $this->bounds($markdown);
        if (null === $bounds) {
            return null;
        }

        return trim(substr($markdown, $bounds[0], $bounds[1] - $bounds[0]), "\n");
    }

    /**
     * Replaces the content between the markers.
     */
    public function replace(string $markdown, string $content): string
    {
        $bounds = $this->bounds($markdown);
        if (null === $bounds) {
            throw new \InvalidArgumentException(sprintf('The document must contain "%s" and "%s" exactly once, in this order.', $this->startMarker(), $this->endMarker()));
        }

        return substr($markdown, 0, $bounds[0])."\n\n".trim($content, "\n")."\n\n".substr($markdown, $bounds[1]);
    }

    /**
     * The offsets right after the start marker and right before the end
     * marker.
     *
     * @return null|array{int, int}
     */
    private function bounds(string $markdown): ?array
    {
        if (1 !== substr_count($markdown, $this->startMarker()) || 1 !== substr_count($markdown, $this->endMarker())) {
            return null;
        }
        $start = (int) strpos($markdown, $this->startMarker()) + strlen($this->startMarker());
        $end = (int) strpos($markdown, $this->endMarker());

        return $start <= $end ? [$start, $end] : null;
    }
}
