/**
 * Citation Parser Utility
 * Educational Note: This utility parses citations from AI responses.
 * Claude uses the format [[cite:CITATION_ID]] to cite sources.
 *
 * Supports THREE citation formats:
 * 1. Document chunk citations: {source_id}_page_{page}_chunk_{n}
 * 2. Web citations: web_{index}_{hash}
 * 3. Source-level citations: {source_uuid} (bare source ID from summaries)
 */

/**
 * Parsed citation data
 */
export interface Citation {
  /** The full citation marker (e.g., [[cite:abc123_page_5_chunk_1]]) */
  marker: string;
  /** The full citation ID */
  citationId: string;
  /** Citation type: 'document', 'web', or 'source' */
  citationType: 'document' | 'web' | 'source';
  /** The source UUID (for document and source citations) */
  sourceId?: string;
  /** The page number (for document citations only) */
  pageNumber?: number;
  /** The chunk index within the page (for document citations only) */
  chunkIndex?: number;
  /** Assigned citation number for display (e.g., [1], [2]) */
  citationNumber: number;
}

/**
 * Unique citation entry for the sources footer
 */
export interface CitationEntry {
  /** Assigned citation number */
  citationNumber: number;
  /** The full citation ID */
  citationId: string;
  /** Citation type */
  citationType: 'document' | 'web' | 'source';
  /** The source UUID (for document and source citations) */
  sourceId?: string;
  /** The page number (for document citations) */
  pageNumber?: number;
  /** The chunk index (for document citations) */
  chunkIndex?: number;
  /** Source name (filled in after fetching) */
  sourceName?: string;
}

/**
 * Result of parsing citations from text
 */
export interface ParsedContent {
  /** Array of all citations found (in order of appearance) */
  citations: Citation[];
  /** Unique citation entries for footer (deduplicated by citation_id) */
  uniqueCitations: CitationEntry[];
  /** Map of marker -> citation number for quick lookup */
  markerToNumber: Map<string, number>;
}

// NEW: Universal regex that matches BOTH document and web citations
// Matches: [[cite:ANY_ID_HERE]]
const CITATION_REGEX = /\[\[cite:([a-zA-Z0-9_-]+)\]\]/g;

// Regex to parse document chunk_id into components
// Format: {source_id}_page_{page}_chunk_{n}
const DOCUMENT_CHUNK_ID_REGEX = /^(.+)_page_(\d+)_chunk_(\d+)$/;

// Regex to parse web citation_id into components
// Format: web_{index}_{hash}
const WEB_CITATION_ID_REGEX = /^web_(\d+)_([a-zA-Z0-9]+)$/;

/**
 * Parse a citation_id and determine its type
 * Supports: document chunks, web citations, and bare source UUIDs
 */
function parseCitationId(citationId: string): {
  citationType: 'document' | 'web' | 'source';
  sourceId?: string;
  pageNumber?: number;
  chunkIndex?: number;
} | null {
  // Try document chunk format first: {source_id}_page_{page}_chunk_{n}
  const docMatch = citationId.match(DOCUMENT_CHUNK_ID_REGEX);
  if (docMatch) {
    return {
      citationType: 'document',
      sourceId: docMatch[1],
      pageNumber: parseInt(docMatch[2], 10),
      chunkIndex: parseInt(docMatch[3], 10),
    };
  }

  // Try web format: web_{index}_{hash}
  const webMatch = citationId.match(WEB_CITATION_ID_REGEX);
  if (webMatch) {
    return {
      citationType: 'web',
    };
  }

  // Fallback: treat as a source-level citation (bare source UUID or any other ID)
  // This handles [[cite:SOURCE_UUID]] format used when citing from source summaries
  if (citationId.length > 0) {
    return {
      citationType: 'source',
      sourceId: citationId,
    };
  }

  return null;
}

/**
 * Parse citations from AI response text
 *
 * Educational Note: This function extracts all citations from the text,
 * assigns sequential numbers to unique citations, and prepares data for
 * both inline rendering and the sources footer.
 *
 * Now supports BOTH document citations and web citations!
 *
 * @param text - The AI response text containing [[cite:...]] markers
 * @returns ParsedContent with citations, unique entries, and marker mapping
 */
export function parseCitations(text: string): ParsedContent {
  const citations: Citation[] = [];
  const uniqueCitations: CitationEntry[] = [];
  const markerToNumber = new Map<string, number>();

  // Track unique citation_ids
  const seenCitationIds = new Map<string, number>();

  let match: RegExpExecArray | null;
  let citationCounter = 1;

  // Reset regex state
  CITATION_REGEX.lastIndex = 0;

  while ((match = CITATION_REGEX.exec(text)) !== null) {
    const marker = match[0];
    const citationId = match[1];

    // Parse citation_id to determine type and extract components
    const parsed = parseCitationId(citationId);
    if (!parsed) continue;

    let citationNumber: number;

    if (seenCitationIds.has(citationId)) {
      // Reuse existing citation number for same citation
      citationNumber = seenCitationIds.get(citationId)!;
    } else {
      // Assign new citation number
      citationNumber = citationCounter++;
      seenCitationIds.set(citationId, citationNumber);

      // Add to unique citations for footer
      uniqueCitations.push({
        citationNumber,
        citationId,
        citationType: parsed.citationType,
        sourceId: parsed.sourceId,
        pageNumber: parsed.pageNumber,
        chunkIndex: parsed.chunkIndex,
      });
    }

    // Store marker -> number mapping
    markerToNumber.set(marker, citationNumber);

    // Add to citations array
    citations.push({
      marker,
      citationId,
      citationType: parsed.citationType,
      sourceId: parsed.sourceId,
      pageNumber: parsed.pageNumber,
      chunkIndex: parsed.chunkIndex,
      citationNumber,
    });
  }

  return {
    citations,
    uniqueCitations,
    markerToNumber,
  };
}

/**
 * Check if text contains any citations
 *
 * @param text - The text to check
 * @returns true if text contains at least one citation
 */
export function hasCitations(text: string): boolean {
  CITATION_REGEX.lastIndex = 0;
  return CITATION_REGEX.test(text);
}

/**
 * Split text into segments (text and citation markers)
 *
 * Educational Note: This function splits the AI response into an array of
 * segments where each segment is either plain text or a citation marker.
 * This makes it easy to render the text with inline citation components.
 *
 * @param text - The AI response text
 * @returns Array of segments, each marked as 'text' or 'citation'
 */
export function splitTextWithCitations(
  text: string
): Array<{
  type: 'text' | 'citation';
  content: string;
  citationId?: string;
  citationType?: 'document' | 'web' | 'source';
  sourceId?: string;
  pageNumber?: number;
}> {
  const segments: Array<{
    type: 'text' | 'citation';
    content: string;
    citationId?: string;
    citationType?: 'document' | 'web' | 'source';
    sourceId?: string;
    pageNumber?: number;
  }> = [];

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  // Reset regex state
  CITATION_REGEX.lastIndex = 0;

  while ((match = CITATION_REGEX.exec(text)) !== null) {
    // Add text before this citation
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: text.slice(lastIndex, match.index),
      });
    }

    // Parse citation_id
    const citationId = match[1];
    const parsed = parseCitationId(citationId);

    // Add the citation
    segments.push({
      type: 'citation',
      content: match[0],
      citationId,
      citationType: parsed?.citationType,
      sourceId: parsed?.sourceId,
      pageNumber: parsed?.pageNumber,
    });

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text after last citation
  if (lastIndex < text.length) {
    segments.push({
      type: 'text',
      content: text.slice(lastIndex),
    });
  }

  return segments;
}

/**
 * Remove all citation markers from text
 *
 * @param text - The text with citation markers
 * @returns Clean text without citation markers
 */
export function stripCitations(text: string): string {
  return text.replace(CITATION_REGEX, '');
}