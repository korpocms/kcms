<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Features\Organizations\Domain\Internal\ColourPalette;
use Kcms\Features\Organizations\Domain\Internal\OrganizationRegister;
use Kcms\Features\Organizations\Domain\Model\FoundingDate;
use Kcms\Features\Organizations\Domain\Model\ImportFileFlaw;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;

/**
 * Reads a file to import by hand, field by field, for ImportFile::parse().
 * The readers of single fields note the first problem and return null;
 * whoever calls them checks for it before using what they read. A reader
 * reads one file.
 */
final class ImportFileReader
{
    /** The longest texts the register stores, by field of an entry. */
    private const array LENGTHS = [
        'key' => 100, 'name' => 150, 'city' => 100, 'abbreviation' => 30, 'type' => 40, 'umbrella' => 40, 'umbrellaNumber' => 20,
        'extra' => 150, 'street' => 150, 'postalCode' => 10, 'locality' => 100, 'phone' => 40, 'email' => 150, 'website' => 255,
        'motto' => 255, 'colourVerse' => 10000, 'anthem' => 10000, 'foxVerse' => 10000, 'mother' => 100, 'mergedInto' => 100,
    ];

    /** The longest source and colour name the register stores. */
    private const int SOURCE_LENGTH = 100;

    private const int COLOUR_LENGTH = 60;

    /** The first problem of the file read last, null while there is none. */
    public private(set) ?ParseImportFileFailure $failure = null;

    public function __construct(private readonly int $currentYear) {}

    /**
     * The file, or null with the first problem in failure.
     */
    public function read(string $bytes): ?ImportFile
    {
        // A byte order mark is no reason to refuse a file.
        $json = str_starts_with($bytes, "\u{FEFF}") ? substr($bytes, 3) : $bytes;

        try {
            $root = json_decode($json, false, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return $this->fail([], ImportFileFlaw::NotJson);
        }

        return $root instanceof \stdClass ? $this->file($root) : $this->fail([], ImportFileFlaw::WrongType);
    }

    private function file(\stdClass $root): ?ImportFile
    {
        $format = $this->required($root, 'format', ['format']);
        if (null === $format) {
            return null;
        }
        if (ImportFile::FORMAT !== $format) {
            return $this->fail(['format'], ImportFileFlaw::UnknownFormat);
        }
        if (!property_exists($root, 'version') || null === $root->version) {
            return $this->fail(['version'], ImportFileFlaw::MissingField);
        }
        if (!is_int($root->version)) {
            return $this->fail(['version'], ImportFileFlaw::WrongType);
        }
        if (ImportFile::VERSION !== $root->version) {
            return $this->fail(['version'], ImportFileFlaw::UnsupportedVersion);
        }
        $source = $this->required($root, 'source', ['source'], self::SOURCE_LENGTH);
        if (null === $source) {
            return null;
        }
        if (!property_exists($root, 'organizations') || null === $root->organizations) {
            return $this->fail(['organizations'], ImportFileFlaw::MissingField);
        }
        if (!is_array($root->organizations)) {
            return $this->fail(['organizations'], ImportFileFlaw::WrongType);
        }
        $entries = [];
        $indexes = [];
        foreach (array_values($root->organizations) as $index => $value) {
            $location = ['organizations', $index];
            if (!$value instanceof \stdClass) {
                return $this->fail($location, ImportFileFlaw::WrongType);
            }
            $entry = $this->entry($value, $location);
            if (null === $entry) {
                return null;
            }
            $folded = ColourPalette::fold($entry->key);
            if (isset($indexes[$folded])) {
                return $this->fail([...$location, 'key'], ImportFileFlaw::DuplicateKey);
            }
            $indexes[$folded] = $index;
            $entries[] = $entry;
        }

        return $this->referencesHold($entries, $indexes) ? new ImportFile($source, $entries) : null;
    }

    /**
     * @param list<int|string> $location
     */
    private function entry(\stdClass $object, array $location): ?ImportEntry
    {
        $key = $this->required($object, 'key', [...$location, 'key']);
        $name = $this->required($object, 'name', [...$location, 'name']);
        $city = $this->required($object, 'city', [...$location, 'city']);
        $abbreviation = $this->text($object, 'abbreviation', $location);
        $type = $this->text($object, 'type', $location);
        $umbrella = $this->text($object, 'umbrella', $location);
        $umbrellaNumber = $this->text($object, 'umbrellaNumber', $location);
        $address = $this->object($object, 'address', $location);
        $addressLocation = [...$location, 'address'];
        $extra = null === $address ? null : $this->text($address, 'extra', $addressLocation);
        $street = null === $address ? null : $this->text($address, 'street', $addressLocation);
        $postalCode = null === $address ? null : $this->text($address, 'postalCode', $addressLocation);
        $locality = null === $address ? null : $this->text($address, 'locality', $addressLocation);
        $phone = $this->text($object, 'phone', $location);
        $email = $this->text($object, 'email', $location);
        $website = $this->text($object, 'website', $location);
        $founded = $this->founded($object, $location);
        $motto = $this->text($object, 'motto', $location);
        $colourVerse = $this->lyrics($object, 'colourVerse', $location);
        $anthem = $this->lyrics($object, 'anthem', $location);
        $foxVerse = $this->lyrics($object, 'foxVerse', $location);
        $status = $this->status($object, $location);
        $mother = $this->text($object, 'mother', $location);
        $mergedInto = $this->text($object, 'mergedInto', $location);
        $colours = $this->colours($object, $location);
        if (null !== $this->failure || null === $key || null === $name || null === $city) {
            return null;
        }
        if (null !== $mergedInto && OrganizationStatus::Merged !== $status) {
            return $this->fail([...$location, 'mergedInto'], ImportFileFlaw::InvalidValue);
        }

        return new ImportEntry(
            $key,
            $name,
            $city,
            $abbreviation,
            $type,
            $umbrella,
            $umbrellaNumber,
            $extra,
            $street,
            $postalCode,
            $locality,
            $phone,
            $email,
            $website,
            $founded,
            $motto,
            $colourVerse,
            $anthem,
            $foxVerse,
            $status,
            $mother,
            $mergedInto,
            $colours,
        );
    }

    /**
     * Whether no entry is its own mother, along the mothers within the
     * file too, and none merged into itself.
     *
     * @param list<ImportEntry>  $entries
     * @param array<string, int> $indexes the entries' places by folded key
     */
    private function referencesHold(array $entries, array $indexes): bool
    {
        foreach ($entries as $index => $entry) {
            if (null !== $entry->mergedInto && ($indexes[ColourPalette::fold($entry->mergedInto)] ?? null) === $index) {
                $this->failure ??= new ParseImportFileFailure(['organizations', $index, 'mergedInto'], ImportFileFlaw::InvalidValue);

                return false;
            }
            $visited = [];
            $mother = $entry->mother;
            while (null !== $mother) {
                $next = $indexes[ColourPalette::fold($mother)] ?? null;
                if (null === $next || isset($visited[$next])) {
                    break;
                }
                if ($next === $index) {
                    $this->failure ??= new ParseImportFileFailure(['organizations', $index, 'mother'], ImportFileFlaw::InvalidValue);

                    return false;
                }
                $visited[$next] = true;
                $mother = $entries[$next]->mother;
            }
        }

        return true;
    }

    /**
     * @param list<int|string> $location
     */
    private function founded(\stdClass $object, array $location): ?FoundingDate
    {
        $text = $this->text($object, 'founded', $location);
        if (null === $text) {
            return null;
        }
        if (1 !== preg_match('/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/', $text, $parts)) {
            return $this->fail([...$location, 'founded'], ImportFileFlaw::InvalidValue);
        }
        $founded = new FoundingDate((int) $parts[1], isset($parts[2]) ? (int) $parts[2] : null, isset($parts[3]) ? (int) $parts[3] : null);

        return OrganizationRegister::isValidFoundingDate($founded, $this->currentYear) ? $founded : $this->fail([...$location, 'founded'], ImportFileFlaw::InvalidValue);
    }

    /**
     * @param list<int|string> $location
     */
    private function status(\stdClass $object, array $location): ?OrganizationStatus
    {
        $text = $this->text($object, 'status', $location);
        if (null === $text) {
            return null;
        }

        return OrganizationStatus::tryFrom($text) ?? $this->fail([...$location, 'status'], ImportFileFlaw::InvalidValue);
    }

    /**
     * The colours, with the Perkussion at the bottom like the one at the
     * top where the file leaves it out.
     *
     * @param list<int|string> $location
     */
    private function colours(\stdClass $object, array $location): ?ImportColours
    {
        $colours = $this->object($object, 'colours', $location);
        if (null === $colours) {
            return null;
        }
        $location = [...$location, 'colours'];
        if (!property_exists($colours, 'stripes') || null === $colours->stripes) {
            return $this->fail([...$location, 'stripes'], ImportFileFlaw::MissingField);
        }
        if (!is_array($colours->stripes)) {
            return $this->fail([...$location, 'stripes'], ImportFileFlaw::WrongType);
        }
        $stripes = [];
        foreach (array_values($colours->stripes) as $index => $stripe) {
            $name = $this->colourName($stripe, [...$location, 'stripes', $index]);
            if (null === $name) {
                return $this->failure instanceof ParseImportFileFailure ? null : $this->fail([...$location, 'stripes', $index], ImportFileFlaw::MissingField);
            }
            $stripes[] = $name;
        }
        $ground = property_exists($colours, 'ground') ? $this->colourName($colours->ground, [...$location, 'ground']) : null;
        $percussion = $this->object($colours, 'percussion', $location);
        $top = null;
        $bottom = null;
        if (null !== $percussion) {
            $top = property_exists($percussion, 'top') ? $this->colourName($percussion->top, [...$location, 'percussion', 'top']) : null;
            $bottom = property_exists($percussion, 'bottom') ? $this->colourName($percussion->bottom, [...$location, 'percussion', 'bottom']) : null;
            if (null === $this->failure && null === $top) {
                return $this->fail([...$location, 'percussion', 'top'], ImportFileFlaw::MissingField);
            }
            $bottom ??= $top;
        }
        if (null !== $this->failure) {
            return null;
        }
        if (!OrganizationRegister::isValidColourShape(count($stripes), null !== $top, null !== $bottom)) {
            return $this->fail([...$location, 'stripes'], ImportFileFlaw::InvalidValue);
        }

        return new ImportColours($stripes, $ground, $top, $bottom);
    }

    /**
     * A colour's name, or null for none.
     *
     * @param list<int|string> $location
     */
    private function colourName(mixed $value, array $location): ?string
    {
        if (null === $value) {
            return null;
        }
        if (!is_string($value)) {
            return $this->fail($location, ImportFileFlaw::WrongType);
        }
        $name = OrganizationRegister::text($value);
        if (null !== $name && mb_strlen($name) > self::COLOUR_LENGTH) {
            return $this->fail($location, ImportFileFlaw::InvalidValue);
        }

        return $name;
    }

    /**
     * A text field that must have content.
     *
     * @param list<int|string> $location the field's place
     */
    private function required(\stdClass $object, string $field, array $location, ?int $length = null): ?string
    {
        $value = property_exists($object, $field) ? $object->{$field} : null;
        if (null !== $value && !is_string($value)) {
            return $this->fail($location, ImportFileFlaw::WrongType);
        }
        $text = OrganizationRegister::text($value);
        if (null === $text) {
            return $this->fail($location, ImportFileFlaw::MissingField);
        }

        return mb_strlen($text) > ($length ?? self::LENGTHS[$field] ?? PHP_INT_MAX) ? $this->fail($location, ImportFileFlaw::InvalidValue) : $text;
    }

    /**
     * An optional text field, trimmed, null when it is missing or empty.
     *
     * @param list<int|string> $location the place of the object
     */
    private function text(\stdClass $object, string $field, array $location): ?string
    {
        $value = property_exists($object, $field) ? $object->{$field} : null;
        if (null !== $value && !is_string($value)) {
            return $this->fail([...$location, $field], ImportFileFlaw::WrongType);
        }
        $text = OrganizationRegister::text($value);

        return null !== $text && mb_strlen($text) > (self::LENGTHS[$field] ?? PHP_INT_MAX) ? $this->fail([...$location, $field], ImportFileFlaw::InvalidValue) : $text;
    }

    /**
     * An optional lyrics field, with the breaks between its lines.
     *
     * @param list<int|string> $location the place of the object
     */
    private function lyrics(\stdClass $object, string $field, array $location): ?string
    {
        $value = property_exists($object, $field) ? $object->{$field} : null;
        if (null !== $value && !is_string($value)) {
            return $this->fail([...$location, $field], ImportFileFlaw::WrongType);
        }
        $lyrics = OrganizationRegister::lyrics($value);

        return null !== $lyrics && mb_strlen($lyrics) > (self::LENGTHS[$field] ?? PHP_INT_MAX) ? $this->fail([...$location, $field], ImportFileFlaw::InvalidValue) : $lyrics;
    }

    /**
     * An optional object field, null when it is missing.
     *
     * @param list<int|string> $location the place of the object
     */
    private function object(\stdClass $object, string $field, array $location): ?\stdClass
    {
        $value = property_exists($object, $field) ? $object->{$field} : null;
        if (null === $value || $value instanceof \stdClass) {
            return $value;
        }

        return $this->fail([...$location, $field], ImportFileFlaw::WrongType);
    }

    /**
     * Notes the problem unless an earlier one is noted, and returns null.
     *
     * @param list<int|string> $location
     */
    private function fail(array $location, ImportFileFlaw $flaw): null
    {
        $this->failure ??= new ParseImportFileFailure($location, $flaw);

        return null;
    }
}
