<?php
declare(strict_types=1);

const PROANI_LEGACY_BOOK_IDS = ['album','art','diary','voice'];
const PROANI_BOOK_IDS = [...PROANI_LEGACY_BOOK_IDS,'wishes'];

function supportedBookSet(array $ids): bool {
    sort($ids);
    return $ids===PROANI_LEGACY_BOOK_IDS || $ids===PROANI_BOOK_IDS;
}
