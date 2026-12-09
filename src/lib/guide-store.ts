/**
 * How much of a guide's raw text goes into the model's context. At 80k the
 * later sections of a full program guide were cut off, so they were analysed
 * without their own reference text. This covers a typical 100-page guide whole
 * and still leaves the model's context window mostly free; longer instruments
 * are windowed onto the section under analysis (see prompt-builder).
 *
 * The guide itself is stored per audit in the database.
 */
export const MAX_GUIDE_TEXT_CHARS = 300_000;
