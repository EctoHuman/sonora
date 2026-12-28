export type ArtworkKind = 'video' | 'animated-image' | 'static-image';

export interface DiscoveredArtwork {
  motionPath?: string;
  motionKind?: Exclude<ArtworkKind, 'static-image'>;
  posterPath?: string;
}

const VIDEO_BASENAMES = ['cover', 'motion', 'folder', 'artwork', 'animated', 'loop'];
const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'm4v'];

const ANIMATED_BASENAMES = ['cover', 'motion', 'folder', 'artwork', 'animated'];
const ANIMATED_EXTS = ['webp', 'gif'];

const STATIC_BASENAMES = ['cover', 'folder', 'front', 'artwork', 'album'];
const STATIC_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif'];

function splitName(filename: string): { base: string; ext: string } {
  const leaf = filename.split(/[/\\]/).pop() ?? filename;
  const dot = leaf.lastIndexOf('.');
  if (dot === -1) return { base: leaf.toLowerCase(), ext: '' };
  return {
    base: leaf.slice(0, dot).toLowerCase(),
    ext: leaf.slice(dot + 1).toLowerCase(),
  };
}

function findBest(
  files: readonly string[],
  preferredBases: readonly string[],
  allowedExts: readonly string[],
): string | undefined {
  let bestFile: string | undefined;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const file of files) {
    const { base, ext } = splitName(file);
    const extRank = allowedExts.indexOf(ext);
    if (extRank === -1) continue;

    const baseRank = preferredBases.indexOf(base);
    const score = (baseRank === -1 ? 100 : baseRank * 10) + extRank;
    if (score < bestScore) {
      bestScore = score;
      bestFile = file;
    }
  }

  return bestFile;
}

/**
 * Discovers moving video album art, animated images, and static poster artwork
 * residing in the same folder as an album's audio tracks.
 */
export function discoverAlbumArtwork(
  folderFiles: readonly string[],
  albumName?: string,
): DiscoveredArtwork {
  const videoBases = albumName
    ? [...VIDEO_BASENAMES, albumName.toLowerCase().trim()]
    : VIDEO_BASENAMES;

  const videoMatch = findBest(folderFiles, videoBases, VIDEO_EXTS);
  const animatedMatch = !videoMatch
    ? findBest(folderFiles, ANIMATED_BASENAMES, ANIMATED_EXTS)
    : undefined;
  const posterMatch = findBest(folderFiles, STATIC_BASENAMES, STATIC_EXTS);

  if (videoMatch) {
    return {
      motionPath: videoMatch,
      motionKind: 'video',
      posterPath: posterMatch,
    };
  }

  if (animatedMatch) {
    return {
      motionPath: animatedMatch,
      motionKind: 'animated-image',
      posterPath: posterMatch ?? animatedMatch,
    };
  }

  return {
    posterPath: posterMatch,
  };
}
