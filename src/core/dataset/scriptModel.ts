import { CHAIN_SPLIT_REGEX, parseAuteurScript, splitExecutionSubStates } from '../script';
import type { SourceScript } from './types';
import type { PartId, ScriptMacroBlock, ScriptMacroState, ScriptPart, ScriptSubState } from './types';

interface TextSegment {
  text: string;
  start: number;
  end: number;
}

/**
 * Splits one Macro-State line into Sub-State segments while tracking character
 * offsets. Mirrors `splitExecutionSubStates` exactly; the caller asserts the two
 * agree so a grammar change in the parser cannot silently desync the offsets.
 */
function splitWithOffsets(line: string): TextSegment[] {
  const re = new RegExp(CHAIN_SPLIT_REGEX.source, 'g');
  const segments: TextSegment[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  const push = (rawSegment: string, from: number) => {
    const text = rawSegment.trim();
    if (text.length === 0) return;
    const start = from + (rawSegment.length - rawSegment.trimStart().length);
    segments.push({ text, start, end: start + text.length });
  };

  while ((match = re.exec(line)) !== null) {
    push(line.slice(cursor, match.index), cursor);
    cursor = match.index + match[0].length;
  }
  push(line.slice(cursor), cursor);
  return segments;
}

/**
 * Builds the canonical, offset-accurate model of one Auteur Script part.
 * Every Sub-State carries absolute character offsets into `rawText`, which is what
 * cue binding and script highlighting both index into.
 */
export function buildScriptPart(partId: PartId, source: SourceScript): ScriptPart {
  const doc = parseAuteurScript(source.rawText);
  if (!doc.execution) {
    throw new Error(`[${partId}] script "${source.title}" has no [EXECUTION] section`);
  }

  const lineStarts: number[] = [];
  let acc = 0;
  for (const line of doc.lines) {
    lineStarts.push(acc);
    acc += line.length + 1;
  }

  const macroBlocks: ScriptMacroBlock[] = doc.stagingBlocks.map((block, i) => ({
    id: `${partId}.B${i + 1}`,
    partId,
    name: block.name,
    kind: block.kind,
    headerLineIndex: block.headerLineIndex,
    contentStartLine: block.contentStartLine,
    contentEndLine: block.contentEndLine,
    rawBody: block.rawBody,
  }));

  const macroStates: ScriptMacroState[] = doc.execution.beats.map((beat) => {
    const line = doc.lines[beat.lineIndex];
    if (line === undefined) {
      throw new Error(`[${partId}] beat ${beat.index} points at missing line ${beat.lineIndex}`);
    }
    const lineStart = lineStarts[beat.lineIndex];
    const beatStart = lineStart + (line.length - line.trimStart().length);
    const macroStateId = `${partId}.S${beat.index}`;

    const segments = splitWithOffsets(beat.raw);
    const expected = splitExecutionSubStates(beat.raw);
    if (expected.length !== segments.length || expected.some((t, i) => t !== segments[i].text)) {
      throw new Error(
        `[${macroStateId}] sub-state split desync: parser produced ${expected.length} segments, offset splitter produced ${segments.length}`,
      );
    }
    if (segments.length !== beat.subStates.length) {
      throw new Error(`[${macroStateId}] parser sub-state count mismatch`);
    }

    const subStates: ScriptSubState[] = segments.map((segment, i) => {
      const parsed = beat.subStates[i];
      return {
        id: `${macroStateId}.${i + 1}`,
        partId,
        macroStateId,
        index: i + 1,
        kind: parsed.kind,
        ...(parsed.tag ? { tag: parsed.tag } : {}),
        raw: segment.text,
        start: beatStart + segment.start,
        end: beatStart + segment.end,
        cueIds: [],
        entityIds: [],
      };
    });

    return {
      id: macroStateId,
      partId,
      index: beat.index,
      lineIndex: beat.lineIndex,
      raw: beat.raw,
      start: beatStart,
      end: beatStart + beat.raw.length,
      subStates,
    };
  });

  return {
    partId,
    title: source.title,
    sourceScriptId: source.id,
    rawText: doc.raw,
    macroBlocks,
    macroStates,
    executionHeaderLineIndex: doc.execution.headerLineIndex,
  };
}
