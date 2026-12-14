<?php
declare(strict_types=1);

const PROANI_LEGACY_BOOK_IDS = ['album','art','diary','voice'];
const PROANI_PAGE_BOOK_IDS = [...PROANI_LEGACY_BOOK_IDS,'wishes'];
const PROANI_BOOK_IDS = [...PROANI_PAGE_BOOK_IDS,'music'];

function supportedBookSet(array $ids): bool {
    return count($ids) === count(array_unique($ids))
        && !array_diff(PROANI_LEGACY_BOOK_IDS, $ids) && !array_diff($ids, PROANI_BOOK_IDS);
}
