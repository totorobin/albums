<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

$photosDir = __DIR__ . '/photos';
$photosUrl = 'photos';
$extensions = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'];

function findFirstImageInSubdirs($dirPath, $dirUrl, $extensions) {
    $entries = scandir($dirPath);
    sort($entries);
    foreach ($entries as $name) {
        if ($name === '.' || $name === '..' || $name === 'thumbs') continue;
        $subPath = $dirPath . '/' . $name;
        if (!is_dir($subPath)) continue;
        $subUrl = $dirUrl . '/' . rawurlencode($name);
        $files = scandir($subPath);
        sort($files);
        foreach ($files as $file) {
            $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
            if (in_array($ext, $extensions)) {
                return $subUrl . '/' . rawurlencode($file);
            }
        }
        // Chercher récursivement dans les sous-sous-dossiers
        $found = findFirstImageInSubdirs($subPath, $subUrl, $extensions);
        if ($found !== null) return $found;
    }
    return null;
}

/**
 * Ramène une date saisie librement dans _info.md à un format :
 * YYYY-MM-DD (jour connu), YYYY-MM (mois), YYYY-MM-S (saison : S = H hiver,
 * P printemps, E été, A automne ; MM = mois de référence, utilisé pour le tri)
 * ou YYYY (année seule). Les anciennes saisons YYYY-21 à YYYY-24 (ISO 8601) sont converties.
 * Retourne null si le format n'est pas reconnu.
 */
function normalizeDate($raw) {
    $d = mb_strtolower(trim($raw), 'UTF-8');
    $months = [
        'janvier' => 1, 'février' => 2, 'fevrier' => 2, 'mars' => 3, 'avril' => 4, 'mai' => 5, 'juin' => 6,
        'juillet' => 7, 'août' => 8, 'aout' => 8, 'septembre' => 9, 'octobre' => 10,
        'novembre' => 11, 'décembre' => 12, 'decembre' => 12,
    ];
    // Saisons : lettre de saison (le mois de référence est celui de seasonDate)
    $seasons = ['hiver' => 'h', 'printemps' => 'p', 'été' => 'e', 'ete' => 'e', 'automne' => 'a'];
    // Anciennes saisons ISO 8601 (YYYY-21 à YYYY-24)
    $legacySeasons = [21 => 'p', 22 => 'e', 23 => 'a', 24 => 'h'];
    $monthRe = implode('|', array_keys($months));
    $seasonRe = implode('|', array_keys($seasons));

    // 2024-11-26
    if (preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})$/', $d, $m)) return isoDay($m[1], $m[2], $m[3]);
    // 2023-04-P (saison déjà au nouveau format)
    if (preg_match('/^(\d{4})-\d{1,2}-([hpea])$/', $d, $m)) return seasonDate($m[1], $m[2]);
    // 2024-11, ou ancienne saison 2023-21
    if (preg_match('/^(\d{4})-(\d{1,2})$/', $d, $m)) {
        $code = (int)$m[2];
        if ($code >= 1 && $code <= 12) return sprintf('%04d-%02d', $m[1], $code);
        if (isset($legacySeasons[$code])) return seasonDate($m[1], $legacySeasons[$code]);
        return null;
    }
    // 26/11/2024, 26.11.2024, 26-11-2024
    if (preg_match('/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/', $d, $m)) return isoDay($m[3], $m[2], $m[1]);
    // 26 novembre 2024
    if (preg_match('/^(\d{1,2})\s+(' . $monthRe . ')\s+(\d{4})$/u', $d, $m)) return isoDay($m[3], $months[$m[2]], $m[1]);
    // novembre 2024
    if (preg_match('/^(' . $monthRe . ')\s+(\d{4})$/u', $d, $m)) return sprintf('%04d-%02d', $m[2], $months[$m[1]]);
    // printemps 2023, hiver 2023-2024 (la première année est gardée)
    if (preg_match('/^(' . $seasonRe . ')\s+(\d{4})/u', $d, $m)) return seasonDate($m[2], $seasons[$m[1]]);
    // 2023
    if (preg_match('/^(\d{4})$/', $d, $m)) return $m[1];

    return null;
}

function isoDay($year, $month, $day) {
    if (!checkdate((int)$month, (int)$day, (int)$year)) return null;
    return sprintf('%04d-%02d-%02d', $year, $month, $day);
}

// Saison -> YYYY-MM-S : H hiver (01), P printemps (04), E été (07), A automne (10)
function seasonDate($year, $letter) {
    $referenceMonths = ['h' => 1, 'p' => 4, 'e' => 7, 'a' => 10];
    return sprintf('%04d-%02d-%s', $year, $referenceMonths[$letter], strtoupper($letter));
}

function scanAlbums($dirPath, $baseUrl, $prefix, $extensions) {
    $albums = [];
    if (!is_dir($dirPath)) return $albums;

    $dirs = array_filter(scandir($dirPath), function ($name) use ($dirPath) {
        return $name !== '.' && $name !== '..' && $name !== 'thumbs' && is_dir($dirPath . '/' . $name);
    });

    foreach ($dirs as $dir) {
        $subPath = $dirPath . '/' . $dir;
        $albumId = $prefix ? $prefix . '/' . $dir : $dir;
        $albumUrl = $baseUrl . '/' . rawurlencode($dir);

        // Priorité : _info.md (nouveau nom), fallback info.md (rétrocompatibilité)
        $infoPath = file_exists($subPath . '/_info.md') ? $subPath . '/_info.md' : $subPath . '/info.md';
        if (!file_exists($infoPath)) {
            $infoPath = $subPath . '/_info.md';
            $template = "# $dir\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n";
            file_put_contents($infoPath, $template);
        }
        $info = file_get_contents($infoPath);

        $images = [];
        $imageNames = [];
        $thumbs = [];
        $thumbsDir = $subPath . '/thumbs';
        $hasThumbs = is_dir($thumbsDir);
        $files = scandir($subPath);
        foreach ($files as $file) {
            $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
            if (in_array($ext, $extensions)) {
                $images[] = $albumUrl . '/' . rawurlencode($file);
                $imageNames[] = $file;
                if ($hasThumbs && file_exists($thumbsDir . '/' . $file)) {
                    $thumbs[] = $albumUrl . '/thumbs/' . rawurlencode($file);
                } else {
                    $thumbs[] = null;
                }
            }
        }

        $title = $dir;
        if (preg_match('/^#\s+(.+)$/m', $info, $matches)) {
            $title = $matches[1];
        }

        // Extraire date, auteur, lieu depuis info.md
        // ([ \t] et non \s : sinon une ligne vide capturerait la ligne suivante)
        $date = null;
        $author = null;
        $lieu = null;
        if (preg_match('/^-[ \t]*\*\*Date\*\*[ \t]*:[ \t]*(.*)$/im', $info, $m)) {
            $dateRaw = trim($m[1]);
            if ($dateRaw !== '') {
                $date = normalizeDate($dateRaw) ?? $dateRaw;
                // Date normalisée différente de la saisie : on réécrit la ligne dans _info.md
                // (une seule fois, ensuite la valeur est identique et rien n'est écrit)
                if ($date !== $dateRaw) {
                    $info = preg_replace('/^(-[ \t]*\*\*Date\*\*[ \t]*:)[^\r\n]*/im', '$1 ' . $date, $info, 1);
                    file_put_contents($infoPath, $info);
                }
            }
        }
        if (preg_match('/^-[ \t]*\*\*Auteur\*\*[ \t]*:[ \t]*(.+)$/im', $info, $m)) $author = trim($m[1]);
        if (preg_match('/^-[ \t]*\*\*Lieu\*\*[ \t]*:[ \t]*(.+)$/im', $info, $m)) $lieu = trim($m[1]);

        // Thumbnail : priorité info.md, sinon première photo du dossier, sinon première photo d'un sous-dossier
        $thumbnail = count($images) > 0 ? $images[0] : findFirstImageInSubdirs($subPath, $albumUrl, $extensions);
        if (preg_match('/^-[ \t]*\*\*thumbnail\*\*[ \t]*:[ \t]*(.+)$/im', $info, $thumbMatch)) {
            $thumbFile = trim($thumbMatch[1]);
            if ($thumbFile !== '') {
                $idx = array_search($thumbFile, $imageNames);
                if ($idx !== false) {
                    $thumbnail = $images[$idx];
                } else {
                    // Chercher dans un sous-dossier par chemin relatif
                    $thumbSubPath = $subPath . '/' . $thumbFile;
                    $thumbSubUrl = $albumUrl . '/' . implode('/', array_map('rawurlencode', explode('/', $thumbFile)));
                    if (file_exists($thumbSubPath)) {
                        $thumbnail = $thumbSubUrl;
                    }
                }
            }
        }

        $thumbnailThumb = null;
        $thumbIdx = array_search($thumbnail, $images);
        if ($thumbIdx !== false && isset($thumbs[$thumbIdx]) && $thumbs[$thumbIdx] !== null) {
            $thumbnailThumb = $thumbs[$thumbIdx];
        }

        $albums[] = [
            'id' => $albumId,
            'title' => $title,
            'info' => $info,
            'thumbnail' => $thumbnail,
            'thumbnailThumb' => $thumbnailThumb,
            'images' => $images,
            'imageNames' => $imageNames,
            'thumbs' => $thumbs,
            'hasThumbs' => $hasThumbs,
            'date' => $date,
            'author' => $author,
            'lieu' => $lieu,
        ];

        // Sous-dossiers récursifs
        $subAlbums = scanAlbums($subPath, $albumUrl, $albumId, $extensions);
        $albums = array_merge($albums, $subAlbums);
    }

    return $albums;
}

$albums = scanAlbums($photosDir, $photosUrl, '', $extensions);
echo json_encode($albums, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
