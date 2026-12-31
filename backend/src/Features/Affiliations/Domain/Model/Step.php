<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Model;

/**
 * What happened in a membership in one semester, in the member's own
 * words, such as a Rezeption, with an optional note.
 */
final readonly class Step
{
    public const int MAX_TITLE_LENGTH = 100;

    public const int MAX_NOTE_LENGTH = 500;

    private function __construct(
        public Semester $semester,
        public string $title,
        public ?string $note,
    ) {}

    /**
     * Title and note are trimmed; a blank note is none.
     */
    #[\NoDiscard]
    public static function parse(string $semester, string $title, ?string $note): ParseStepFailure|self
    {
        $parsed = Semester::parse($semester);
        if ($parsed instanceof ParseSemesterFailure) {
            return ParseStepFailure::SemesterInvalid;
        }
        $title = trim($title);
        if ('' === $title) {
            return ParseStepFailure::TitleMissing;
        }
        if (mb_strlen($title, 'UTF-8') > self::MAX_TITLE_LENGTH) {
            return ParseStepFailure::TitleTooLong;
        }
        $note = trim($note ?? '');
        if (mb_strlen($note, 'UTF-8') > self::MAX_NOTE_LENGTH) {
            return ParseStepFailure::NoteTooLong;
        }

        return new self($parsed, $title, '' === $note ? null : $note);
    }
}
